const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function harness() {
  const data = {}, badge = {}, listeners = {}, createdTabs = [];
  let tabs = [];
  const event = name => ({ addListener(fn) { listeners[name] = fn; } });
  const chrome = {
    runtime: {
      onInstalled: event('installed'),
      onStartup: event('startup'),
      onMessage: event('message'),
      getURL: file => `chrome-extension://test/${file}`
    },
    tabs: {
      query: async () => tabs,
      create: async opts => { createdTabs.push(opts); return opts; },
      onCreated: event('created'),
      onRemoved: event('removed'),
      onAttached: event('attached'),
      onDetached: event('detached')
    },
    action: {
      setBadgeText: async x => { badge.text = x.text; },
      setBadgeBackgroundColor: async x => { badge.color = x.color; },
      setTitle: async x => { badge.title = x.title; }
    },
    storage: {
      local: {
        get: async keys => Object.fromEntries(keys.filter(k => k in data).map(k => [k, structuredClone(data[k])])),
        set: async values => { Object.assign(data, structuredClone(values)); }
      }
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/background/index.js'), 'utf8'), {
    chrome,
    console,
    Promise,
    Date,
    Math,
    Number,
    Array,
    Set
  });
  const flush = async () => { await new Promise(resolve => setTimeout(resolve, 15)); };
  const message = msg => new Promise(resolve => listeners.message(msg, {}, resolve));
  const setCount = (n, windows = 1) => {
    tabs = Array.from({ length: n }, (_, i) => ({ windowId: (i % windows) + 1 }));
  };
  return { data, badge, listeners, createdTabs, setCount, flush, message };
}

test('session, rapid updates, windowCount and peak stay consistent', async () => {
  const h = harness();
  h.setCount(3, 1);
  h.listeners.installed({ reason: 'install' });
  await h.flush();
  assert.equal(h.data.tabCounterHistory[0].peakCount, 3);
  assert.equal(h.data.tabCounterHistory[0].windowCount, 1);
  assert.ok(h.data.tabCounterHistory[0].lastUpdated >= h.data.tabCounterHistory[0].sessionStart);

  h.setCount(8, 2);
  h.listeners.created();
  await h.flush();
  assert.equal(h.data.tabCounterHistory[0].windowCount, 2);

  h.setCount(2, 1);
  for (let i = 0; i < 15; i++) h.listeners.removed();
  await h.flush();
  assert.equal(h.data.tabCounterHistory[0].peakCount, 8);
  assert.equal(h.data.tabCounterHistory[0].currentCount, 2);
  assert.equal(h.badge.text, '2');

  h.listeners.startup();
  await h.flush();
  assert.equal(h.data.tabCounterHistory.length, 2);
});

test('clearing and persistent undo preserve the current session and peak', async () => {
  const h = harness();
  h.setCount(4);
  h.listeners.installed({ reason: 'install' });
  await h.flush();
  h.listeners.startup();
  await h.flush();

  const cleared = await h.message({ type: 'clearHistory' });
  assert.equal(cleared.canUndo, true);
  assert.equal(h.data.tabCounterUndo.length, 1);

  h.setCount(9);
  h.listeners.created();
  await h.flush();

  const undone = await h.message({ type: 'undoClear' });
  assert.equal(undone.restored, true);
  assert.equal(h.data.tabCounterHistory.length, 2);
  assert.equal(h.data.tabCounterHistory[0].peakCount, 9);
  assert.equal(h.data.tabCounterUndo, null);
});

test('warning threshold changes badge and rejects invalid values', async () => {
  const h = harness();
  h.setCount(5);
  h.listeners.installed({ reason: 'install' });
  await h.flush();
  await h.message({ type: 'setThreshold', threshold: 5 });
  assert.equal(h.badge.color, '#b4234b');
  assert.ok((await h.message({ type: 'setThreshold', threshold: -1 })).error);
  await h.message({ type: 'setThreshold', threshold: 0 });
  assert.equal(h.badge.color, '#5145c7');
});

test('theme toggle and page openers work properly', async () => {
  const h = harness();
  assert.equal((await h.message({ type: 'setTheme', theme: 'light' })).theme, 'light');
  assert.equal(h.data.tabCounterSettings.theme, 'light');
  assert.ok((await h.message({ type: 'setTheme', theme: 'neon' })).error);

  const secs = await h.message({
    type: 'setPopupSections',
    popupSections: { trend: true, sessions: false, threshold: true }
  });
  assert.deepEqual({ ...secs.popupSections }, { trend: true, sessions: false, threshold: true });
  assert.deepEqual({ ...h.data.tabCounterSettings.popupSections }, { trend: true, sessions: false, threshold: true });
  assert.ok((await h.message({ type: 'setPopupSections', popupSections: null })).error);

  await h.message({ type: 'openAnalytics' });
  await h.message({ type: 'openNewTab' });
  assert.equal(h.createdTabs[0].url, 'chrome-extension://test/src/pages/analytics/analytics.html');
  assert.equal(h.createdTabs[1].url, 'chrome-extension://test/src/pages/newtab/newtab.html');
});

test('updates do not create an extra session and history is capped', async () => {
  const h = harness();
  h.setCount(1);
  h.listeners.installed({ reason: 'install' });
  await h.flush();
  h.listeners.installed({ reason: 'update' });
  await h.flush();
  assert.equal(h.data.tabCounterHistory.length, 1);
  for (let i = 0; i < 35; i++) h.listeners.startup();
  await h.flush();
  assert.equal(h.data.tabCounterHistory.length, 30);
});
