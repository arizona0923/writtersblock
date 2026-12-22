/*
  storage.js: the only file that reads or writes saved data.

  It uses the browser's localStorage, which works on GitHub Pages and when
  you open index.html straight from your computer. (The original used
  window.storage, which only exists inside Claude, so nothing saved once
  the app left Claude.)

  Three separate keys, so typing in the draft never rewrites your whole ledger:
    two-days-a-week:data   entries and prompt history
    two-days-a-week:draft  the sitting in progress
    (the key names start with the app name because every project on
    yourname.github.io shares one localStorage)

  Every write reports whether it worked, so the app can tell you when it didn't.
*/
const Store = (() => {
  const DATA_KEY = "two-days-a-week:data";
  const DRAFT_KEY = "two-days-a-week:draft";

  // Some browsers block storage (private modes, strict settings). Check once.
  function isAvailable() {
    try {
      const probe = "two-days-a-week:probe";
      localStorage.setItem(probe, "1");
      localStorage.removeItem(probe);
      return true;
    } catch (err) {
      return false;
    }
  }

  let damaged = false;

  // If saved data can't be read, keep a copy under a backup key before
  // anything can overwrite it, and remember so the app can warn you.
  function readJSON(key) {
    let raw = null;
    try {
      raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.warn("Couldn't read " + key, err);
      if (raw) {
        damaged = true;
        try { localStorage.setItem(key + "-damaged-copy", raw); } catch (e) { /* no room */ }
      }
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("Couldn't save " + key, err);
      return false;
    }
  }

  return {
    isAvailable,
    wasDamaged: () => damaged,
    DATA_KEY,
    loadData: () => Logic.migrate(readJSON(DATA_KEY)),
    saveData: data => writeJSON(DATA_KEY, data),
    loadDraft: () => readJSON(DRAFT_KEY),
    saveDraft: draft => writeJSON(DRAFT_KEY, draft),
    clearDraft: () => {
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { /* nothing to clear */ }
    }
  };
})();
