/*
  Tests for logic.js. Run from the project folder with:
    TZ=America/Chicago node --test tests/logic.test.js

  They cover the parts that were broken in the original: the streak across
  daylight saving, prompt picking, constraint clashes and damaged data.
*/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Logic = require("../logic.js");

// prompts.js is a plain browser script, so read it as text and evaluate it.
const PROMPT_DATA = new Function(
  fs.readFileSync(path.join(__dirname, "..", "prompts.js"), "utf8") + "; return PROMPT_DATA;"
)();

// A predictable stand-in for Math.random, so tests give the same result every run.
function seeded(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const entryOn = (y, m, d) => ({ savedAt: new Date(y, m - 1, d, 19, 0).toISOString() });

test("week keys are the Monday's calendar date", () => {
  assert.equal(Logic.weekKey(new Date(2026, 11, 21, 9)), "2026-12-21"); // a Monday
  assert.equal(Logic.weekKey(new Date(2026, 11, 27, 23)), "2026-12-21"); // the Sunday after
  assert.equal(Logic.previousWeekKey("2026-03-09"), "2026-03-02");
});

test("streak survives the March and November daylight saving changes", () => {
  const march = [entryOn(2026, 2, 23), entryOn(2026, 3, 2), entryOn(2026, 3, 9), entryOn(2026, 3, 16)];
  assert.equal(Logic.weekStreak(march, new Date(2026, 2, 19)), 4);

  const november = [entryOn(2026, 10, 19), entryOn(2026, 10, 26), entryOn(2026, 11, 2), entryOn(2026, 11, 9)];
  assert.equal(Logic.weekStreak(november, new Date(2026, 10, 12)), 4);
});

test("a full year of weekly entries is a 52-week streak", () => {
  const year = [];
  for (let i = 0; i < 52; i++) year.push({ savedAt: new Date(2026, 0, 5 + i * 7, 19).toISOString() });
  assert.equal(Logic.weekStreak(year, new Date(2026, 11, 31)), 52);
});

test("an empty current week doesn't break the streak, a missed week does", () => {
  const entries = [entryOn(2026, 12, 7), entryOn(2026, 12, 14)];
  assert.equal(Logic.weekStreak(entries, new Date(2026, 11, 21)), 2); // Monday, nothing yet this week
  assert.equal(Logic.weekStreak(entries, new Date(2026, 11, 29)), 0); // a whole week missed
});

test("sittings this week counts only this week's entries", () => {
  const entries = [entryOn(2026, 12, 21), entryOn(2026, 12, 24), entryOn(2026, 12, 17)];
  assert.equal(Logic.sittingsThisWeek(entries, new Date(2026, 11, 25)), 2);
});

test("prompt bank: unique ids and every notWith points at a real constraint", () => {
  const ids = Logic.allPrompts(PROMPT_DATA).map(p => p.id);
  assert.equal(new Set(ids).size, ids.length);
  const constraintIds = new Set([...PROMPT_DATA.forms, ...PROMPT_DATA.lenses].map(c => c.id));
  [...PROMPT_DATA.forms, ...PROMPT_DATA.lenses].forEach(c => {
    (c.notWith || []).forEach(id => assert.ok(constraintIds.has(id), c.id + " -> " + id));
  });
});

test("drawn constraints never clash and always suit the prompt", () => {
  const rng = seeded(42);
  for (let i = 0; i < 2000; i++) {
    const prompt = Logic.pickPrompt(PROMPT_DATA, { used: [], skipped: [] }, rng);
    for (const sittingId of ["short", "standard", "long"]) {
      const { form, lens } = Logic.pickConstraints(PROMPT_DATA, prompt, sittingId, rng);
      if (form) assert.ok(Logic.suits(form, prompt.kind), form.id + " on " + prompt.kind);
      if (lens) assert.ok(Logic.suits(lens, prompt.kind), lens.id + " on " + prompt.kind);
      assert.ok(!Logic.clashes(form, lens), (form && form.id) + " + " + (lens && lens.id));
      if (sittingId === "short") assert.equal(form, null);
    }
  }
});

test("never the same deck twice in a row while others are available", () => {
  const rng = seeded(7);
  let last = null;
  for (let i = 0; i < 500; i++) {
    const p = Logic.pickPrompt(PROMPT_DATA, { used: [], skipped: [], lastDeckId: last }, rng);
    assert.notEqual(p.deckId, last);
    last = p.deckId;
  }
});

test("used prompts wait their turn; skipped ones come back once fresh ones run out", () => {
  const all = Logic.allPrompts(PROMPT_DATA).map(p => p.id);
  const used = all.slice(0, all.length - 2);
  const skipped = [all[all.length - 1]];
  const p = Logic.pickPrompt(PROMPT_DATA, { used, skipped }, seeded(3));
  assert.equal(p.id, all[all.length - 2]); // the only fresh one left

  const onlySkippedLeft = Logic.pickPrompt(PROMPT_DATA, { used: all.slice(0, -1), skipped }, seeded(3));
  assert.equal(onlySkippedLeft.id, all[all.length - 1]);
});

test("migrate turns damaged or missing data into a safe empty shape", () => {
  assert.deepEqual(Logic.migrate(null).entries, []);
  assert.deepEqual(Logic.migrate({ entries: "oops" }).entries, []);
  const cleaned = Logic.migrate({ entries: [{ text: "hello there", savedAt: "2026-12-21T19:00:00Z", words: "<img onerror>" }] });
  assert.equal(cleaned.entries.length, 1);
  assert.equal(cleaned.entries[0].words, 2); // recounted, not trusted
});

test("import merges without duplicating entries", () => {
  const a = Logic.migrate({ entries: [{ id: "x", text: "one", savedAt: "2026-12-01T00:00:00Z" }] });
  const b = Logic.migrate({ entries: [
    { id: "x", text: "one", savedAt: "2026-12-01T00:00:00Z" },
    { id: "y", text: "two", savedAt: "2026-12-04T00:00:00Z" }
  ] });
  const { data, added } = Logic.mergeImport(a, b);
  assert.equal(added, 1);
  assert.equal(data.entries.length, 2);
  assert.equal(data.entries[0].id, "y"); // newest first
});

test("markUsed starts a new round once every prompt is used, so none get stuck", () => {
  const all = ["a", "b", "c"];
  assert.deepEqual(Logic.markUsed(["a"], "b", all), ["a", "b"]);
  assert.deepEqual(Logic.markUsed(["a", "b"], "c", all), ["c"]); // round complete, start over
  assert.deepEqual(Logic.markUsed(["a", "b"], "a", all), ["b", "a"]); // repeat moves to the end
});

const recentItem = (id, name, artist, year, playedAt) => ({ played_at: playedAt, track: {
  id, name, artists: [{ name: artist }], album: { name: "LP", release_date: year + "-01-01" },
  external_urls: { spotify: "https://open.spotify.com/track/" + id } } });

test("song pool merges recent plays and likes, counting repeat plays", () => {
  const recent = [recentItem("a", "Rock Your Baby", "George McCrae", 1974, "2026-12-21T10:00:00Z"),
                  recentItem("a", "Rock Your Baby", "George McCrae", 1974, "2026-12-20T10:00:00Z"),
                  recentItem("b", "Home", "LCD Soundsystem", 2010, "2026-12-19T10:00:00Z")];
  const liked = [{ added_at: "2024-01-01T00:00:00Z", track: recentItem("a", "Rock Your Baby", "George McCrae", 1974).track }];
  const pool = Logic.buildSongPool(recent, liked);
  const a = pool.find(s => s.id === "a");
  assert.equal(pool.length, 2);
  assert.equal(a.plays, 2);
  assert.equal(a.liked, true);
  assert.equal(a.year, 1974);
  assert.equal(a.lastPlayedAt, "2026-12-21T10:00:00Z");
});

test("song questions fit the song and never ask 'what did you think'", () => {
  const now = new Date(2026, 11, 21).getTime();
  const song = { id: "a", title: "Rock Your Baby", artist: "George McCrae", year: 1974, url: "",
                 plays: 3, liked: true, addedAt: "2024-01-01T00:00:00Z" };
  const rng = seeded(11);
  const seen = new Set();
  for (let i = 0; i < 300; i++) {
    const p = Logic.songPrompt(song, now, rng);
    seen.add(p.id.split(":")[2]);
    assert.ok(p.text.includes("Rock Your Baby") || p.text.includes("George McCrae"));
    assert.ok(!/what did you think/i.test(p.text));
    assert.ok(p.deeper.length > 10);
    assert.equal(p.deckId, "music");
  }
  assert.ok(!seen.has("relisten"), "no Spotify link, so no 'play it once more' prompt");
  assert.ok(seen.has("era") && seen.has("repeat") && seen.has("old-save"));
  const fresh = Logic.songPrompt({ ...song, plays: 0, liked: false, year: 2025 }, now, seeded(2));
  assert.ok(!["repeat", "era", "kept", "old-save", "last-time"].includes(fresh.id.split(":")[2]));
});

test("chooseSong avoids recent songs and music never comes up twice in a row", () => {
  const pool = Logic.snapshotPool(PROMPT_DATA.musicSnapshot);
  const avoid = pool.slice(0, pool.length - 1).map(s => s.id);
  assert.equal(Logic.chooseSong(pool, avoid, seeded(5)).id, pool[pool.length - 1].id);
  for (let i = 0; i < 200; i++) assert.equal(Logic.shouldDrawMusic("music", 8, seeded(i + 1)), false);
});
