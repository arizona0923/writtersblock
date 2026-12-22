/*
  app.js: connects the page to logic.js and storage.js.

  The pattern, which is worth copying into your other builds:
    1. One `state` object holds everything the app knows.
    2. Actions (pull, start, save...) change `state`.
    3. render() redraws the page from `state`.
  The page never holds information that `state` doesn't. The original kept
  the form and lens only as text on the page, which is why they were never saved.
*/
(() => {
  const DATA = PROMPT_DATA;
  const $ = id => document.getElementById(id);
  const SITTINGS = Object.fromEntries(DATA.sittings.map(s => [s.id, s]));
  const WEEKLY_GOAL = 2;

  const state = {
    saved: Store.loadData(),        // entries + which prompts you've used or skipped
    storageOk: Store.isAvailable(),
    card: null,                     // the prompt on the card before you start: { prompt, form, lens, deeperShown }
    session: null,                  // a frozen copy of the card, taken when you press Start
    saving: false,
    pulling: false,                 // true while a music prompt is fetching from Spotify
    drawnSongIds: [],               // songs shown this visit, so they don't repeat right away
    draftStored: true,              // false when the last draft autosave failed
    noticeTimer: null,
    draftTimer: null,
    clockTimer: null
  };

  /* ================= notices ================= */

  // Short messages fade after a few seconds. Warnings that matter (storage
  // blocked, a failed save) go in their own box and stay until things are fixed,
  // so a later "Copied" can't push them away.
  function notify(message, { warning = false, sticky = false } = {}) {
    if (sticky) {
      $("warning").textContent = message;
      return;
    }
    const box = $("notice");
    box.textContent = message;
    box.classList.toggle("is-warning", warning);
    clearTimeout(state.noticeTimer);
    state.noticeTimer = setTimeout(() => { box.textContent = ""; }, 6000);
  }

  /* ================= saving ================= */

  // Save entries and history. Returns true only if the browser accepted it.
  function persist() {
    return state.storageOk && Store.saveData(state.saved);
  }

  // Re-read saved data right before changing it, in case another tab saved
  // something since this one loaded. (Skipped if the saved data was damaged,
  // so we never build on top of a bad read.)
  function refreshSaved() {
    if (state.storageOk && !Store.wasDamaged()) {
      const lastDeckId = state.saved.lastDeckId;
      state.saved = Store.loadData();
      state.saved.lastDeckId = lastDeckId;
    }
  }

  // Save the draft about a second after you stop typing, not on every key.
  function queueDraftSave() {
    clearTimeout(state.draftTimer);
    state.draftTimer = setTimeout(storeDraft, 800);
  }

  // The draft also records how long you've been writing, so a draft you
  // come back to tomorrow picks up the clock where you left it.
  function storeDraft() {
    clearTimeout(state.draftTimer);
    if (!state.session) return;
    const elapsed = (Date.now() - state.session.startedAt) / 1000;
    state.draftStored = state.storageOk && Store.saveDraft({ session: state.session, text: $("pad").value, elapsed });
  }

  /* ================= card actions ================= */

  // `musicOnly` is true when you press "Music prompt". Otherwise music turns up
  // now and then, about as often as any one deck.
  async function pull(musicOnly = false) {
    if (state.session || state.pulling) return; // locked while writing or fetching
    const music = musicOnly === true || Logic.shouldDrawMusic(state.saved.lastDeckId, DATA.decks.length);
    let prompt;
    if (music) {
      state.pulling = true;
      renderPulling();
      try {
        prompt = await musicPrompt();
      } finally {
        state.pulling = false;
      }
    } else {
      prompt = Logic.pickPrompt(DATA, {
        used: state.saved.used,
        skipped: state.saved.skipped,
        lastDeckId: state.saved.lastDeckId,
        currentId: state.card ? state.card.prompt.id : null
      });
    }
    const { form, lens } = Logic.pickConstraints(DATA, prompt, state.saved.sittingId);
    state.card = { prompt, form, lens, deeperShown: Logic.rulesFor(state.saved.sittingId).deeperUpfront };
    state.saved.lastDeckId = prompt.deckId;
    if (prompt.song) state.drawnSongIds.push(prompt.song.id);

    render();
    replayArrival();
    $("announcer").textContent = "New prompt from " + prompt.deckName + ": " + prompt.text;
  }

  /*
    A question about one of your own songs. With Spotify connected it reads your
    recent plays and Liked Songs; otherwise, or if Spotify fails, it uses the
    saved list in prompts.js and tells you why.
  */
  async function musicPrompt() {
    let pool = null;
    let source = "saved";
    if (Spotify.status().reason === "connected") {
      try {
        pool = await Spotify.songPool();
        source = "spotify";
      } catch (err) {
        const reasons = {
          "signed-out": "Spotify signed you out, so this one is from your saved list. Reconnect at the bottom of the page.",
          "not-allowed": "Spotify turned the app away. Add your Spotify email under User Management in your Spotify app's dashboard (README step 5). This one is from your saved list.",
          "busy": "Spotify is busy right now, so this one is from your saved list."
        };
        notify(reasons[err.message] || "Couldn't reach Spotify, so this one is from your saved list.", { warning: true });
        renderSpotify();
      }
    }
    if (!pool || !pool.length) {
      pool = Logic.snapshotPool(DATA.musicSnapshot);
      source = "saved";
    }
    const song = Logic.chooseSong(pool, state.saved.recentSongIds.concat(state.drawnSongIds));
    return Logic.songPrompt(song, Date.now(), Math.random, source);
  }

  // Skipping doesn't use a prompt up. It goes to the back of the queue.
  function skip() {
    if (!state.card || state.session) return;
    const id = state.card.prompt.id;
    const wasMusic = state.card.prompt.deckId === "music";
    refreshSaved();
    state.saved.lastDeckId = state.card.prompt.deckId;
    // Song questions are made fresh each time, so there's nothing to queue.
    if (!wasMusic && !state.saved.skipped.includes(id)) state.saved.skipped.push(id);
    persist();
    pull(wasMusic);
  }

  function swap(which) {
    if (!state.card || state.session) return;
    const next = Logic.swapOne(DATA, state.card.prompt, state.card, which);
    state.card.form = next.form;
    state.card.lens = next.lens;
    render();
  }

  function chooseSitting(sittingId) {
    refreshSaved();
    state.saved.sittingId = sittingId;
    persist();
    if (state.card) {
      // Keep the rules you already have where the new sitting still uses them.
      const rules = Logic.rulesFor(sittingId);
      const fresh = Logic.pickConstraints(DATA, state.card.prompt, sittingId);
      const keepLens = rules.lens && state.card.lens;
      const lens = keepLens ? state.card.lens : fresh.lens;
      let form = null;
      if (rules.form) {
        const stillLegal = state.card.form && !Logic.clashes(state.card.form, lens);
        form = stillLegal ? state.card.form : Logic.pickOne(Logic.legalOptions(DATA.forms, state.card.prompt.kind, lens)) || null;
      }
      state.card.form = form;
      state.card.lens = lens;
      if (rules.deeperUpfront) state.card.deeperShown = true;
    }
    render();
  }

  function showDeeper() {
    if (!state.card) return;
    state.card.deeperShown = true;
    render();
    $("deeperText").focus();
  }

  /* ================= writing session ================= */

  function start() {
    if (!state.card || state.session) return;
    const { prompt, form, lens, deeperShown } = state.card;
    const sitting = SITTINGS[state.saved.sittingId];
    // From here on the entry is saved from this snapshot, whatever happens to the card.
    state.session = {
      promptId: prompt.id,
      deckId: prompt.deckId,
      deckName: prompt.deckName,
      deckBlurb: prompt.deckBlurb,
      promptText: prompt.text,
      deeper: prompt.deeper,
      deeperShown,
      song: prompt.song || null,
      form: form ? form.text : "",
      lens: lens ? lens.text : "",
      sittingId: sitting.id,
      minutes: sitting.minutes,
      goal: sitting.words,
      startedAt: Date.now(),
      timeUpShown: false
    };
    storeDraft();
    render();
    startClock();
    $("pad").focus();
    $("desk").scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function save() {
    if (!state.session || state.saving) return;
    const text = $("pad").value.trim();
    if (!text) {
      notify("Write something first. Even one sentence counts.");
      return;
    }
    state.saving = true;
    const s = state.session;
    const entry = Logic.migrate({ entries: [{
      id: Logic.makeId(),
      savedAt: new Date().toISOString(),
      promptId: s.promptId,
      promptText: s.promptText,
      deckName: s.deckName,
      deeper: s.deeperShown ? s.deeper : "",
      form: s.form,
      lens: s.lens,
      sittingId: s.sittingId,
      goal: s.goal,
      seconds: (Date.now() - s.startedAt) / 1000,
      song: s.song ? s.song.title + " by " + s.song.artist : "",
      songUrl: s.song ? s.song.url : "",
      text
    }] }).entries[0];

    // Change a copy, and only keep it if the browser accepts it.
    refreshSaved();
    const before = state.saved;
    const allIds = Logic.allPrompts(DATA).map(p => p.id);
    state.saved = {
      ...before,
      entries: [entry, ...before.entries],
      // Only deck prompts count as used; song questions are made fresh each time.
      used: allIds.includes(s.promptId) ? Logic.markUsed(before.used, s.promptId, allIds) : before.used,
      recentSongIds: s.song ? before.recentSongIds.concat(s.song.id).slice(-30) : before.recentSongIds,
      skipped: before.skipped.filter(id => id !== s.promptId),
      lastDeckId: s.deckId
    };

    if (!persist()) {
      state.saved = before;
      state.saving = false;
      notify("Couldn't save this entry. Your text is still here, so copy it somewhere safe.", { warning: true, sticky: true });
      return;
    }

    Store.clearDraft();
    $("pad").value = "";
    state.session = null;
    state.card = null;
    state.saving = false;
    stopClock();
    render();
    notify("Saved. " + entry.words + " words on " + s.promptText);
    $("pull").focus();
  }

  function closeDesk() {
    if (!state.session) return;
    const hasText = $("pad").value.trim().length > 0;
    if (hasText && !confirm("Close without saving? This draft will be deleted.")) return;
    Store.clearDraft();
    $("pad").value = "";
    state.session = null;
    stopClock();
    render();
    ($("start").disabled ? $("pull") : $("start")).focus();
  }

  async function copyForSubstack() {
    const source = state.session || (state.card && { promptText: state.card.prompt.text });
    const text = (source ? source.promptText + "\n\n" : "") + $("pad").value;
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied the prompt and your draft.");
    } catch (err) {
      $("pad").select();
      notify("Copying is blocked here. Your draft is selected, so press Cmd+C or Ctrl+C.", { warning: true });
    }
  }

  /* ================= the clock =================
     The original added 1 every second, which undercounts when the phone
     sleeps or the tab is in the background. Here we store when you started
     and work out the time from the real clock. */

  function startClock() {
    stopClock();
    renderClock();
    state.clockTimer = setInterval(renderClock, 1000);
  }

  function stopClock() {
    clearInterval(state.clockTimer);
    state.clockTimer = null;
  }

  function renderClock() {
    const s = state.session;
    if (!s) return;
    const elapsed = (Date.now() - s.startedAt) / 1000;
    $("clock").textContent = Logic.formatClock(elapsed) + " / " + Logic.formatClock(s.minutes * 60);
    const over = elapsed >= s.minutes * 60;
    $("clock").classList.toggle("is-over", over);
    if (over && !s.timeUpShown) {
      s.timeUpShown = true;
      storeDraft();
      notify("That's " + s.minutes + " minutes. Finish the sentence you're on, then save.");
    }
  }

  /* ================= ledger actions ================= */

  function deleteEntry(id) {
    if (!confirm("Delete this entry for good? Export a backup first if you might want it.")) return;
    refreshSaved();
    const before = state.saved;
    state.saved = { ...before, entries: before.entries.filter(e => e.id !== id) };
    if (!persist()) {
      state.saved = before;
      notify("Couldn't delete that entry.", { warning: true });
    }
    render();
    $("ledgerTitle").focus();
  }

  function exportBackup() {
    const json = JSON.stringify(state.saved, null, 2);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    link.download = "two-days-a-week-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function importBackup(file) {
    if (!file) return;
    try {
      const incoming = Logic.migrate(JSON.parse(await file.text()));
      refreshSaved();
      const { data, added } = Logic.mergeImport(state.saved, incoming);
      const before = state.saved;
      state.saved = data;
      if (!persist()) {
        state.saved = before;
        notify("Couldn't save the imported entries.", { warning: true });
        return;
      }
      render();
      notify("Imported " + added + (added === 1 ? " entry." : " entries."));
    } catch (err) {
      notify("That file isn't a Two Days a Week backup.", { warning: true });
    } finally {
      $("importFile").value = "";
    }
  }

  /* ================= render ================= */

  function render() {
    const writing = Boolean(state.session);
    document.body.classList.toggle("is-writing", writing);
    renderToday();
    renderSpotify();
    renderCard();
    renderDesk();
    renderLedger();
  }

  function renderPulling() {
    $("deck").textContent = "Checking your music\u2026";
    $("pull").disabled = true;
    $("pullMusic").disabled = true;
  }

  // The Spotify line near the bottom of the page.
  function renderSpotify() {
    const { reason } = Spotify.status();
    const button = $("spotifyButton");
    const lines = {
      "not-set-up": "Spotify: not set up yet. Music prompts use your saved song list. (README: Connect Spotify)",
      "needs-https": "Spotify: works on the hosted site, not from a file on your computer.",
      "signed-out": "Spotify: not connected. Music prompts use your saved song list.",
      "connected": "Spotify: connected. Music prompts use your recent plays and Liked Songs."
    };
    $("spotifyStatus").textContent = lines[reason];
    button.hidden = reason !== "signed-out" && reason !== "connected";
    button.textContent = reason === "connected" ? "Disconnect Spotify" : "Connect Spotify";
  }

  function renderToday() {
    const line = Logic.practiceLine(new Date());
    $("today").textContent = line.text;
    $("today").classList.toggle("is-today", line.today);
  }

  // What the card shows comes from the session while writing, otherwise from the card.
  function cardView() {
    if (state.session) {
      const s = state.session;
      return { deckName: s.deckName, deckBlurb: s.deckBlurb, promptText: s.promptText,
               deeper: s.deeper, deeperShown: s.deeperShown, form: s.form, lens: s.lens, sittingId: s.sittingId,
               songUrl: s.song ? s.song.url : "" };
    }
    if (state.card) {
      const c = state.card;
      return { deckName: c.prompt.deckName, deckBlurb: c.prompt.deckBlurb, promptText: c.prompt.text,
               deeper: c.prompt.deeper, deeperShown: c.deeperShown,
               form: c.form ? c.form.text : "", lens: c.lens ? c.lens.text : "", sittingId: state.saved.sittingId,
               songUrl: c.prompt.song ? c.prompt.song.url : "" };
    }
    return null;
  }

  function renderCard() {
    const view = cardView();
    const deck = $("deck");
    deck.textContent = "";
    if (view) {
      deck.append(view.deckName + " ");
      const blurb = document.createElement("span");
      blurb.textContent = "· " + view.deckBlurb;
      deck.append(blurb);
    } else {
      deck.textContent = "Ready when you are";
    }

    const text = view ? view.promptText : "Pull a prompt.";
    $("promptText").textContent = text;
    $("promptOff").textContent = text;

    $("songLinkRow").hidden = !(view && view.songUrl);
    $("songLink").href = view && view.songUrl ? view.songUrl : "#";

    $("deeperBox").hidden = !(view && view.deeperShown);
    $("deeperText").textContent = view ? view.deeper : "";
    $("deeperText").tabIndex = -1;

    $("rules").hidden = !view;
    $("formRow").hidden = !(view && view.form);
    $("lensRow").hidden = !(view && view.lens);
    $("formText").textContent = view ? view.form : "";
    $("lensText").textContent = view ? view.lens : "";
    $("sittingText").textContent = view ? SITTINGS[view.sittingId].label : "";

    document.querySelectorAll('input[name="sitting"]').forEach(radio => {
      radio.checked = radio.value === state.saved.sittingId;
    });

    const hasCard = Boolean(state.card);
    $("pull").disabled = state.pulling;
    $("pullMusic").disabled = state.pulling;
    $("start").disabled = !hasCard;
    $("skip").disabled = !hasCard;
    $("showDeeper").disabled = !hasCard || state.card.deeperShown;
  }

  function renderDesk() {
    $("desk").hidden = !state.session;
    if (state.session) renderWordCount();
  }

  function renderWordCount() {
    const goal = state.session ? state.session.goal : 300;
    const words = Logic.countWords($("pad").value);
    // Say it in words too, not only with color.
    $("wordCount").textContent = words + " / " + goal + " words" + (words >= goal ? ", goal reached" : "");
    $("progress").max = goal;
    $("progress").value = Math.min(words, goal);
    $("wordCount").classList.toggle("is-over", words >= goal);
  }

  function renderLedger() {
    const entries = state.saved.entries;
    const now = new Date();
    $("statEntries").textContent = entries.length.toLocaleString();
    $("statWords").textContent = entries.reduce((sum, e) => sum + e.words, 0).toLocaleString();
    $("statStreak").textContent = Logic.weekStreak(entries, now);
    $("statWeek").textContent = Logic.sittingsThisWeek(entries, now) + " of " + WEEKLY_GOAL;

    $("empty").hidden = entries.length > 0;
    const list = $("entries");
    list.textContent = "";
    entries.forEach(entry => list.append(entryItem(entry)));
  }

  // Each entry is a real button, so it works with a keyboard and screen readers.
  // Everything goes in with textContent, never innerHTML, so saved text can't inject code.
  function entryItem(entry) {
    const li = document.createElement("li");
    const panelId = "entry-" + entry.id;

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "entry-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", panelId);

    const title = document.createElement("span");
    title.textContent = entry.promptText || "Untitled";
    const meta = document.createElement("span");
    meta.className = "meta";
    const date = new Date(entry.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    meta.textContent = date + " · " + entry.words + " words";
    toggle.append(title, meta);

    const panel = document.createElement("div");
    panel.className = "entry-body";
    panel.id = panelId;
    panel.hidden = true;

    if (entry.song) {
      const p = document.createElement("p");
      p.className = "constraints";
      if (entry.songUrl) {
        const a = document.createElement("a");
        a.href = entry.songUrl;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = entry.song;
        p.append("Song: ", a);
      } else {
        p.textContent = "Song: " + entry.song;
      }
      panel.append(p);
    }
    const rules = [entry.form && "Form: " + entry.form, entry.lens && "Lens: " + entry.lens,
                   entry.seconds && "Time: " + Logic.formatClock(entry.seconds)].filter(Boolean);
    if (rules.length) {
      const p = document.createElement("p");
      p.className = "constraints";
      p.textContent = rules.join(" · ");
      panel.append(p);
    }
    const body = document.createElement("p");
    body.className = "text";
    body.textContent = entry.text;
    panel.append(body);

    const actions = document.createElement("div");
    actions.className = "row";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "small";
    del.textContent = "Delete";
    del.addEventListener("click", () => deleteEntry(entry.id));
    actions.append(del);
    panel.append(actions);

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      panel.hidden = open;
    });

    li.append(toggle, panel);
    return li;
  }

  // Restart the short "arrive" animation on the prompt. CSS turns it off for reduced motion.
  function replayArrival() {
    const heading = $("prompt");
    heading.classList.remove("is-new");
    void heading.offsetWidth; // forces the browser to notice the class was removed
    heading.classList.add("is-new");
  }

  /* ================= wiring ================= */

  $("pull").addEventListener("click", () => pull(false));
  $("pullMusic").addEventListener("click", () => pull(true));
  $("spotifyButton").addEventListener("click", () => {
    if (Spotify.status().reason === "connected") {
      Spotify.disconnect();
      notify("Spotify disconnected. Music prompts will use your saved song list.");
      renderSpotify();
    } else {
      Spotify.connect(); // leaves the page for Spotify's sign-in, then comes back
    }
  });
  $("skip").addEventListener("click", skip);
  $("start").addEventListener("click", start);
  $("showDeeper").addEventListener("click", showDeeper);
  $("swapForm").addEventListener("click", () => swap("form"));
  $("swapLens").addEventListener("click", () => swap("lens"));
  document.querySelectorAll('input[name="sitting"]').forEach(radio => {
    radio.addEventListener("change", () => chooseSitting(radio.value));
  });

  $("save").addEventListener("click", save);
  $("close").addEventListener("click", closeDesk);
  $("copy").addEventListener("click", copyForSubstack);
  $("pad").addEventListener("input", () => { renderWordCount(); queueDraftSave(); });

  // Cmd+Enter or Ctrl+Enter saves, but only while you're in the writing box.
  $("pad").addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      save();
    }
  });

  $("export").addEventListener("click", exportBackup);
  $("importBtn").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", event => importBackup(event.target.files[0]));

  // Leaving the tab: save the draft now, not in 800 ms.
  // Coming back: refresh the clock and the "practice day" line.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") storeDraft();
    else { renderToday(); renderClock(); }
  });
  window.addEventListener("pagehide", storeDraft);

  // Another tab saved something: pick it up so the two tabs don't overwrite each other.
  window.addEventListener("storage", event => {
    if (event.key === Store.DATA_KEY) {
      refreshSaved();
      render();
    }
  });

  // Phones: the on-screen keyboard covers the bottom of the page. visualViewport
  // tells us how much, and the CSS lifts the writing toolbar by that amount.
  if (window.visualViewport) {
    const liftToolbar = () => {
      const vv = window.visualViewport;
      const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty("--keyboard", covered + "px");
    };
    window.visualViewport.addEventListener("resize", liftToolbar);
    window.visualViewport.addEventListener("scroll", liftToolbar);
  }

  // Only warn before leaving if the draft couldn't be stored.
  window.addEventListener("beforeunload", event => {
    if (state.session && !state.draftStored && $("pad").value.trim()) {
      event.preventDefault();
      event.returnValue = "";
    }
  });

  /* ================= start up ================= */

  if (Store.wasDamaged()) {
    notify("Your saved entries couldn't be read. A copy was kept in this browser, so don't clear its data; ask for help recovering it.",
           { warning: true, sticky: true });
  }
  if (!state.storageOk) {
    notify("This browser is blocking storage, so nothing will be kept after you close the tab. Use Copy to keep your writing.",
           { warning: true, sticky: true });
  }

  // Coming back from Spotify's sign-in page? Finish connecting.
  if (Spotify.status().ok) {
    Spotify.finishSignIn().then(result => {
      const messages = {
        connected: "Spotify connected. Music prompts now come from your recent plays and Liked Songs.",
        denied: "Spotify wasn't connected. You can try again at the bottom of the page.",
        error: "Spotify sign-in didn't finish. Check the Redirect URI in your Spotify dashboard matches this page's address exactly."
      };
      if (result) notify(messages[result], { warning: result !== "connected" });
      renderSpotify();
    }).catch(() => {
      notify("Spotify sign-in didn't finish. Try again at the bottom of the page.", { warning: true });
    });
  }

  // Bring back an unsaved draft from last time.
  const draft = Store.loadDraft();
  if (draft && draft.session && typeof draft.text === "string" && SITTINGS[draft.session.sittingId]) {
    state.session = draft.session;
    // Carry on the clock from where you left off, not from when you first started.
    if (typeof draft.elapsed === "number") state.session.startedAt = Date.now() - draft.elapsed * 1000;
    $("pad").value = draft.text;
    render();
    startClock();
    notify("Your unsaved draft is back.");
  } else {
    render();
  }
})();
