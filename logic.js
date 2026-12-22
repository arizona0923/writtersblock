/*
  logic.js: the app's rules, as plain functions.

  Nothing in this file touches the page or storage. Each function takes
  values in and hands values back. That makes them easy to read, and it
  means tests/logic.test.js can check them in Node without a browser.

  The tricky parts of the original app (the streak, picking prompts,
  matching constraints) all live here for that reason.
*/
const Logic = (() => {

  /* ---------- small helpers ---------- */

  // Pick one item from a list. `rng` is Math.random unless a test passes its own.
  function pickOne(list, rng = Math.random) {
    return list[Math.floor(rng() * list.length)];
  }

  function countWords(text) {
    const matches = String(text || "").trim().match(/\S+/g);
    return matches ? matches.length : 0;
  }

  // A short unique id for each saved entry.
  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- weeks and the streak ----------
     The original stepped back 7 days by subtracting milliseconds. On a
     daylight saving change a week is 167 or 169 hours long, so the steps
     stopped lining up and the streak reset. Here a week is named by the
     calendar date of its Monday ("2026-03-09"), and we step with setDate,
     which always moves by whole calendar days. */

  function dateKey(d) {
    const pad = n => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  // The Monday of the week that `when` falls in, as "YYYY-MM-DD".
  function weekKey(when) {
    const d = new Date(when);
    const daysSinceMonday = (d.getDay() + 6) % 7;   // Monday 0 ... Sunday 6
    d.setHours(12, 0, 0, 0);                        // noon dodges any DST edge
    d.setDate(d.getDate() - daysSinceMonday);
    return dateKey(d);
  }

  function previousWeekKey(key) {
    const [y, m, day] = key.split("-").map(Number);
    const d = new Date(y, m - 1, day, 12);
    d.setDate(d.getDate() - 7);
    return dateKey(d);
  }

  // Weeks in a row with at least one entry. The current week doesn't break
  // the streak until it's over, so Monday morning still shows last week's run.
  function weekStreak(entries, now = new Date()) {
    const weeks = new Set(entries.map(e => weekKey(e.savedAt)));
    let key = weekKey(now);
    if (!weeks.has(key)) key = previousWeekKey(key);
    let count = 0;
    while (weeks.has(key)) {
      count++;
      key = previousWeekKey(key);
    }
    return count;
  }

  function sittingsThisWeek(entries, now = new Date()) {
    const key = weekKey(now);
    return entries.filter(e => weekKey(e.savedAt) === key).length;
  }

  // Monday and Thursday are practice days.
  function practiceLine(now = new Date()) {
    const day = now.getDay(); // Sunday 0 ... Saturday 6
    if (day === 1) return { today: true, text: "Monday, practice day" };
    if (day === 4) return { today: true, text: "Thursday, practice day" };
    const next = (day === 2 || day === 3) ? "Thursday" : "Monday";
    return { today: false, text: "Next sitting: " + next };
  }

  /* ---------- prompts ---------- */

  // Flatten the decks into one list, each prompt carrying its deck.
  function allPrompts(data) {
    const list = [];
    data.decks.forEach(deck => {
      deck.prompts.forEach(p => list.push({ ...p, deckId: deck.id, deckName: deck.name, deckBlurb: deck.blurb }));
    });
    return list;
  }

  /*
    Choose the next prompt.
    - "used" prompts (ones you saved an entry for) wait until every prompt is used.
    - "skipped" prompts go to the back of the queue: they only come back once
      the fresh ones run out.
    - We choose a deck first, then a prompt in it, so every deck gets a fair
      turn, and we avoid the deck you just had.
  */
  function pickPrompt(data, history, rng = Math.random) {
    const prompts = allPrompts(data);
    const used = new Set(history.used || []);
    const skipped = new Set(history.skipped || []);

    let pool = prompts.filter(p => !used.has(p.id) && !skipped.has(p.id));
    if (!pool.length) pool = prompts.filter(p => !used.has(p.id));
    if (!pool.length) {
      // Everything has been written. Start over, but not with the last few.
      const recent = new Set((history.used || []).slice(-10));
      pool = prompts.filter(p => !recent.has(p.id));
    }
    if (!pool.length) pool = prompts;

    if (history.currentId) {
      const others = pool.filter(p => p.id !== history.currentId);
      if (others.length) pool = others;
    }

    const deckIds = [...new Set(pool.map(p => p.deckId))];
    const otherDecks = deckIds.filter(id => id !== history.lastDeckId);
    const deckId = pickOne(otherDecks.length ? otherDecks : deckIds, rng);
    return pickOne(pool.filter(p => p.deckId === deckId), rng);
  }

  /*
    Record that a prompt was written. Once every prompt has been used, a new
    round starts, so no prompt gets stuck out of the rotation for good.
  */
  function markUsed(used, id, allIds) {
    const next = used.filter(x => x !== id).concat(id);
    const remaining = allIds.filter(x => !next.includes(x));
    return remaining.length ? next : [id];
  }

  /* ---------- music: questions about your own songs ----------
     The app reads your Spotify (recently played + Liked Songs) and turns one
     song into a question. These functions only shape that data; spotify.js
     does the fetching. */

  // Turn a Spotify track object into the small shape we use.
  function toSong(track) {
    if (!track || !track.id || !track.name) return null;
    const url = track.external_urls && track.external_urls.spotify;
    const released = track.album && track.album.release_date;
    return {
      id: track.id,
      title: track.name,
      artist: (track.artists || []).map(a => a.name).filter(Boolean).join(", ") || "Unknown artist",
      album: (track.album && track.album.name) || "",
      year: released ? parseInt(released, 10) || null : null,
      url: typeof url === "string" && url.startsWith("https://open.spotify.com/") ? url : ""
    };
  }

  /*
    Merge recently played and liked songs into one list, one row per song.
    recent: [{ track, played_at }]   liked: [{ track, added_at }]
  */
  function buildSongPool(recent, liked) {
    const byId = new Map();
    const add = (track, fields) => {
      const song = toSong(track);
      if (!song) return;
      const row = byId.get(song.id) || { ...song, plays: 0, lastPlayedAt: null, addedAt: null, liked: false };
      Object.entries(fields).forEach(([key, value]) => {
        if (key === "plays") row.plays += value;
        else if (key === "lastPlayedAt") row.lastPlayedAt = row.lastPlayedAt && row.lastPlayedAt > value ? row.lastPlayedAt : value;
        else row[key] = value;
      });
      byId.set(song.id, row);
    };
    (recent || []).forEach(item => add(item.track, { plays: 1, lastPlayedAt: item.played_at || null }));
    (liked || []).forEach(item => add(item.track, { liked: true, addedAt: item.added_at || null }));
    return [...byId.values()];
  }

  // The saved list in prompts.js, in the same shape as buildSongPool's rows.
  function snapshotPool(list) {
    return (list || []).map(s => ({
      id: s.id, title: s.title, artist: s.artist, album: "", year: s.year || null, url: "",
      plays: s.plays || 0, liked: Boolean(s.liked), lastPlayedAt: null, addedAt: null
    }));
  }

  // Half the time a recent play, half the time something from Liked Songs,
  // skipping songs you've written about lately.
  function chooseSong(pool, avoidIds = [], rng = Math.random) {
    const avoid = new Set(avoidIds);
    let fresh = pool.filter(s => !avoid.has(s.id));
    if (!fresh.length) fresh = pool;
    if (!fresh.length) return null;
    const recent = fresh.filter(s => s.plays > 0);
    const liked = fresh.filter(s => s.liked);
    const side = rng() < 0.5 ? recent : liked;
    return pickOne(side.length ? side : fresh, rng);
  }

  const YEAR_MS = 365 * 24 * 3600 * 1000;
  const q = s => "\u201C" + s.title + "\u201D";

  // Each template can say when it fits (`when`) and writes the question.
  // They aim past "what did you think of it": what the song does, keeps, refuses or proves.
  const SONG_TEMPLATES = [
    { id: "kept", kind: "question", when: s => s.liked,
      text: s => "You saved " + q(s) + " by " + s.artist + ". What were you trying to keep when you did?",
      deeper: s => "If you heard " + q(s) + " for the first time today, would you save it again? What changed, the song or you?" },
    { id: "old-save", kind: "question", when: (s, now) => s.liked && s.addedAt && now - new Date(s.addedAt) > YEAR_MS,
      text: s => "You liked " + q(s) + " more than a year ago. What did that version of you need from it?",
      deeper: () => "Does a song you've outgrown still belong to you, or to who you were?" },
    { id: "repeat", kind: "question", when: s => s.plays >= 2,
      text: s => "You've played " + q(s) + " " + s.plays + " times lately. What does it do for you that nothing else does right now?",
      deeper: () => "What would you have to feel instead if the song didn't exist?" },
    { id: "era", kind: "question", when: (s, now) => s.year && new Date(now).getFullYear() - s.year >= 20,
      text: (s, now) => q(s) + " came out in " + s.year + ", " + (new Date(now).getFullYear() - s.year) + " years ago. What does it know that music made this year doesn't?",
      deeper: () => "Is it the song that sounds old, or the world around it that moved?" },
    { id: "no-words", kind: "question", when: () => true,
      text: s => "What is " + q(s) + " about if you ignore the words completely?",
      deeper: () => "Describe it only by what it does to your body, your pace and your posture." },
    { id: "defend", kind: "position", when: () => true,
      text: s => "Defend " + q(s) + " by " + s.artist + " to someone who decided to hate it before pressing play.",
      deeper: () => "What would they have to hear first, and what would you lose by explaining it?" },
    { id: "last-time", kind: "observation", when: s => s.plays > 0,
      text: s => "Who were you the last time you played " + q(s) + "? What were you avoiding or chasing?",
      deeper: () => "Does the song belong to that moment now, or does the moment belong to the song?" },
    { id: "not-for-you", kind: "question", when: () => true,
      text: s => s.artist + " didn't make " + q(s) + " for you. What did you take from it that they never meant to give?",
      deeper: () => "Can you misunderstand a song and still be right about it?" },
    { id: "place", kind: "scenario", when: () => true,
      text: s => "If " + q(s) + " were a place, what would the rules be there?",
      deeper: () => "Who wouldn't be let in, and what would they have to change to get through the door?" },
    { id: "refusing", kind: "question", when: () => true,
      text: s => "What does " + q(s) + " sound like it's refusing to say?",
      deeper: () => "Is the silence in a song part of the song?" },
    { id: "signature", kind: "question", when: () => true,
      text: s => "What makes " + s.artist + " sound like " + s.artist + "? Name the one choice in " + q(s) + " that makes it theirs.",
      deeper: () => "If they dropped that one choice, would you still follow them?" },
    { id: "neighbors", kind: "question", when: s => s.liked,
      text: s => q(s) + " sits in your Liked Songs next to songs that sound nothing like it. What thread ties them together?",
      deeper: () => "Is your taste a style, or one mood you keep chasing in different clothes?" },
    { id: "relisten", kind: "observation", when: s => Boolean(s.url),
      text: s => "Play " + q(s) + " once before you write. What do you hear this time that you never noticed?",
      deeper: () => "Why did it take this many listens to hear it, and what else are you hearing on autopilot?" }
  ];

  // Build a prompt object (same shape as a deck prompt) from one song.
  function songPrompt(song, now = Date.now(), rng = Math.random, source = "spotify") {
    const fits = SONG_TEMPLATES.filter(t => t.when(song, now));
    const t = pickOne(fits, rng);
    return {
      id: "song:" + song.id + ":" + t.id,
      kind: t.kind,
      text: t.text(song, now),
      deeper: t.deeper(song, now),
      deckId: "music",
      deckName: "Music",
      deckBlurb: source === "spotify" ? "from your Spotify" : "from your saved list of songs",
      song: { id: song.id, title: song.title, artist: song.artist, url: song.url || "" }
    };
  }

  // Music turns up about as often as any one deck, never twice in a row.
  function shouldDrawMusic(lastDeckId, deckCount, rng = Math.random) {
    if (lastDeckId === "music") return false;
    return rng() < 1 / (deckCount + 1);
  }

  /* ---------- constraints ----------
     Each form and lens can say which prompt kinds it suits (onlyFor) and
     which other constraints it clashes with (notWith). We only ever draw
     combinations that pass both checks. */

  function suits(constraint, kind) {
    return !constraint.onlyFor || constraint.onlyFor.includes(kind);
  }

  function clashes(a, b) {
    if (!a || !b) return false;
    return (a.notWith || []).includes(b.id) || (b.notWith || []).includes(a.id);
  }

  // Forms or lenses that suit this prompt and don't clash with `partner`.
  function legalOptions(list, kind, partner) {
    return list.filter(c => suits(c, kind) && !clashes(c, partner));
  }

  /*
    How many constraints a sitting gets. A 15-minute sitting has no room
    for three rules, so it gets just a lens (the angle of thinking).
    The long sitting also shows the "go deeper" question from the start.
  */
  function rulesFor(sittingId) {
    if (sittingId === "short") return { form: false, lens: true, deeperUpfront: false };
    if (sittingId === "long") return { form: true, lens: true, deeperUpfront: true };
    return { form: true, lens: true, deeperUpfront: false };
  }

  function pickConstraints(data, prompt, sittingId, rng = Math.random) {
    const rules = rulesFor(sittingId);
    const lens = rules.lens ? pickOne(legalOptions(data.lenses, prompt.kind, null), rng) : null;
    const form = rules.form ? pickOne(legalOptions(data.forms, prompt.kind, lens), rng) || null : null;
    return { form, lens };
  }

  // Swap just one of the two, keeping the other. Returns a different option when one exists.
  function swapOne(data, prompt, current, which, rng = Math.random) {
    const list = which === "form" ? data.forms : data.lenses;
    const partner = which === "form" ? current.lens : current.form;
    const now = current[which];
    let options = legalOptions(list, prompt.kind, partner);
    if (now) {
      const others = options.filter(c => c.id !== now.id);
      if (others.length) options = others;
    }
    return { ...current, [which]: pickOne(options, rng) || null };
  }

  /* ---------- saved data ----------
     Everything stored carries a version number. migrate() turns whatever
     is in storage (nothing, old data, damaged data) into the current shape,
     so the rest of the app can trust it. */

  const DATA_VERSION = 1;

  function emptyData() {
    return { version: DATA_VERSION, entries: [], used: [], skipped: [], recentSongIds: [], lastDeckId: null, sittingId: "short" };
  }

  function cleanEntry(e) {
    if (!e || typeof e !== "object") return null;
    const text = typeof e.text === "string" ? e.text : "";
    const savedAt = new Date(e.savedAt);
    if (!text.trim() || isNaN(savedAt)) return null;
    const str = v => (typeof v === "string" ? v : "");
    return {
      id: str(e.id) || makeId(),
      savedAt: savedAt.toISOString(),
      promptId: str(e.promptId),
      promptText: str(e.promptText),
      deckName: str(e.deckName),
      deeper: str(e.deeper),
      form: str(e.form),
      lens: str(e.lens),
      sittingId: str(e.sittingId),
      goal: Number(e.goal) || 0,
      seconds: Math.max(0, Math.round(Number(e.seconds) || 0)),
      words: countWords(text),
      song: str(e.song),
      songUrl: str(e.songUrl).startsWith("https://open.spotify.com/") ? e.songUrl : "",
      text
    };
  }

  function migrate(raw) {
    const data = emptyData();
    if (!raw || typeof raw !== "object") return data;
    // Version 1 is the first version, so there is nothing older to upgrade yet.
    // When the shape changes, add a step here: if (raw.version === 1) { ...turn it into 2... }
    const ids = list => (Array.isArray(list) ? list.filter(x => typeof x === "string") : []);
    data.entries = (Array.isArray(raw.entries) ? raw.entries : []).map(cleanEntry).filter(Boolean);
    data.entries.sort((a, b) => b.savedAt.localeCompare(a.savedAt)); // newest first
    data.used = ids(raw.used);
    data.skipped = ids(raw.skipped);
    data.recentSongIds = ids(raw.recentSongIds).slice(-30);
    data.lastDeckId = typeof raw.lastDeckId === "string" ? raw.lastDeckId : null;
    data.sittingId = ["short", "standard", "long"].includes(raw.sittingId) ? raw.sittingId : "short";
    return data;
  }

  // Merge an imported backup into what's already here, skipping duplicates.
  function mergeImport(current, incoming) {
    const have = new Set(current.entries.map(e => e.id));
    const added = incoming.entries.filter(e => !have.has(e.id));
    const merged = migrate({
      ...current,
      entries: current.entries.concat(added),
      used: [...new Set(current.used.concat(incoming.used))]
    });
    return { data: merged, added: added.length };
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const pad = n => String(n).padStart(2, "0");
    return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
  }

  return {
    pickOne, countWords, makeId,
    weekKey, previousWeekKey, weekStreak, sittingsThisWeek, practiceLine,
    allPrompts, pickPrompt, markUsed,
    toSong, buildSongPool, snapshotPool, chooseSong, songPrompt, shouldDrawMusic, SONG_TEMPLATES,
    suits, clashes, legalOptions, rulesFor, pickConstraints, swapOne,
    DATA_VERSION, emptyData, migrate, mergeImport, formatClock
  };
})();

// Lets Node's test runner load this file. Browsers ignore this line.
if (typeof module !== "undefined") module.exports = Logic;
