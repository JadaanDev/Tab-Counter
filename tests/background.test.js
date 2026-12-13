const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function harness() {
  const data = {}, badge = {}, listeners = {};
  let count = 0;
  const event = name => ({ addListener(fn) { listeners[name] = fn; } });
  const chrome = {
    runtime: { onInstalled: event('installed'), onStartup: event('startup'), onMessage: event('message') },
    tabs: { query: async () => Array(count).fill({}), onCreated: event('created'), onRemoved: event('removed'), onAttached: event('attached'), onDetached: event('detached') },
    action: { setBadgeText: async x => { badge.text = x.text; }, setBadgeBackgroundColor: async x => { badge.color = x.color; }, setTitle: async x => { badge.title = x.title; } },
    storage: { local: { get: async keys => Object.fromEntries(keys.filter(k => k in data).map(k => [k, structuredClone(data[k])])), set: async values => { Object.assign(data, structuredClone(values)); } } }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../background.js'), 'utf8'), { chrome, console, Promise, Date, Math, Number, Array });
  const flush = async () => { await new Promise(resolve => setTimeout(resolve, 10)); };
  const message = msg => new Promise(resolve => listeners.message(msg, {}, resolve));
  return { data, badge, listeners, setCount: n => { count = n; }, flush, message };
}
test('session, rapid updates and peak stay consistent', async () => {
  const h = harness(); h.setCount(3); h.listeners.installed({ reason: 'install' }); await h.flush();
  assert.equal(h.data.tabCounterHistory[0].peakCount, 3);
  h.setCount(8); h.listeners.created(); await h.flush();
  h.setCount(2); for (let i = 0; i < 15; i++) h.listeners.removed(); await h.flush();
  assert.equal(h.data.tabCounterHistory[0].peakCount, 8); assert.equal(h.data.tabCounterHistory[0].currentCount, 2); assert.equal(h.badge.text, '2');
  h.listeners.startup(); await h.flush(); assert.equal(h.data.tabCounterHistory.length, 2);
});
test('clearing and undo preserve the current session and peak', async () => {
  const h = harness(); h.setCount(4); h.listeners.installed({ reason: 'install' }); await h.flush(); h.listeners.startup(); await h.flush();
  assert.equal((await h.message({ type: 'clearHistory' })).canUndo, true);
  h.setCount(9); h.listeners.created(); await h.flush(); await h.message({ type: 'undoClear' });
  assert.equal(h.data.tabCounterHistory.length, 2); assert.equal(h.data.tabCounterHistory[0].peakCount, 9);
});
test('warning threshold changes badge and rejects invalid values', async () => {
  const h = harness(); h.setCount(5); h.listeners.installed({ reason: 'install' }); await h.flush();
  await h.message({ type: 'setThreshold', threshold: 5 }); assert.equal(h.badge.color, '#b4234b');
  assert.ok((await h.message({ type: 'setThreshold', threshold: -1 })).error);
  await h.message({ type: 'setThreshold', threshold: 0 }); assert.equal(h.badge.color, '#5145c7');
});
test('updates do not create an extra session and history is capped', async () => {
  const h = harness(); h.setCount(1); h.listeners.installed({ reason: 'install' }); await h.flush();
  h.listeners.installed({ reason: 'update' }); await h.flush(); assert.equal(h.data.tabCounterHistory.length, 1);
  for (let i = 0; i < 35; i++) h.listeners.startup(); await h.flush(); assert.equal(h.data.tabCounterHistory.length, 30);
});
