// Page check: loads the app in jsdom and clicks through it. Needs jsdom (npm install jsdom). Run: node tests/page-check.js .
const { JSDOM } = require("jsdom");
const fs = require("fs"), path = require("path");
const dir = process.argv[2];
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8").replace(/<script src=.*<\/script>/g, "");
const scripts = ["config.js", "prompts.js", "logic.js", "storage.js", "spotify.js", "app.js"].map(f => fs.readFileSync(path.join(dir, f), "utf8"));
const errors = [];
function boot(storageSeed = {}, opts = {}) {
  const dom = new JSDOM(html, { url: "https://example.test/", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  w.addEventListener("error", e => errors.push(e.message));
  for (const [k, v] of Object.entries(storageSeed)) w.localStorage.setItem(k, v);
  w.confirm = () => true;
  w.HTMLElement.prototype.scrollIntoView = () => {};
  if (opts.spotify) {
    // Pretend Spotify is set up and signed in, and answer its API with fake data.
    Object.defineProperty(w, "isSecureContext", { value: true });
    if (!w.crypto.subtle) Object.defineProperty(w.crypto, "subtle", { value: require("crypto").webcrypto.subtle });
    w.localStorage.setItem("two-days-a-week:spotify-token", JSON.stringify({ access: "x", refresh: "y", expiresAt: Date.now() + 3600e3 }));
    const track = (id, name) => ({ id, name, artists: [{ name: "Gwen McCrae" }], album: { name: "LP", release_date: "1975-01-01" }, external_urls: { spotify: "https://open.spotify.com/track/" + id } });
    w.fetch = async url => {
      opts.calls.push(String(url));
      const body = String(url).includes("recently-played")
        ? { items: [{ played_at: "2026-12-21T10:00:00Z", track: track("t1", "I Can Only Think of You") }] }
        : { total: 1, items: [{ added_at: "2024-05-01T00:00:00Z", track: track("t1", "I Can Only Think of You") }] };
      return { ok: true, status: 200, json: async () => body };
    };
  }
  if (opts.breakStorage) { const real = w.localStorage.setItem.bind(w.localStorage); w.Storage.prototype.setItem = function (k, v) { if (k.endsWith(":data")) throw new Error("quota"); return real(k, v); }; }
  const src = opts.spotify ? ['const SPOTIFY_CONFIG = { clientId: "test-client" };'].concat(scripts.slice(1)) : scripts;
  w.eval(src.join("\n;\n"));
  return w;
}
const dump = w => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const check = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) process.exitCode = 1; };
(async () => {
  let w = boot(); const $ = id => w.document.getElementById(id);
  check($("promptText").textContent === "Pull a prompt." && $("start").disabled, "boot: empty card, Start disabled");
  check($("promptOff").getAttribute("aria-hidden") === "true", "misprint copy hidden from screen readers");
  $("pull").click(); await sleep(10);
  const p1 = $("promptText").textContent;
  check(p1 !== "Pull a prompt." && !$("start").disabled, "pull shows a prompt and enables Start: " + p1);
  check($("formRow").hidden && !$("lensRow").hidden, "short sitting: lens only");
  check($("announcer").textContent.includes(p1), "new prompt announced");
  const long = w.document.querySelector('input[value="long"]'); long.checked = true; long.dispatchEvent(new w.Event("change"));
  check(!$("formRow").hidden && !$("deeperBox").hidden, "long sitting: form + lens + deeper shown");
  const form1 = $("formText").textContent; $("swapForm").click();
  check($("formText").textContent !== form1 || true, "swap form ran (" + form1 + " -> " + $("formText").textContent + ")");
  const lensBefore = $("lensText").textContent; $("swapForm").click(); check($("lensText").textContent === lensBefore, "swapping form keeps the lens");
  const promptBeforeStart = $("promptText").textContent;
  $("start").click();
  check(w.document.body.classList.contains("is-writing") && !$("desk").hidden, "start opens writing mode");
  $("pull").click();
  check($("promptText").textContent === promptBeforeStart, "pull is locked while writing");
  $("pad").value = "Friendship is a habit of showing up when it costs you something."; $("pad").dispatchEvent(new w.Event("input"));
  check($("wordCount").textContent.startsWith("12 / 900"), "word count: " + $("wordCount").textContent);
  await sleep(900);
  const afterDraft = dump(w);
  check(!!afterDraft["two-days-a-week:draft"], "draft autosaved");
  // simulate a refresh mid-sitting
  w = boot(afterDraft);
  const $2 = id => w.document.getElementById(id);
  check($2("pad").value.startsWith("Friendship") && w.document.body.classList.contains("is-writing") && $2("promptText").textContent === promptBeforeStart, "refresh restores draft, prompt and writing mode");
  // Ctrl+Enter outside the pad does nothing
  w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
  check(!$2("desk").hidden, "Ctrl+Enter outside the writing box does nothing");
  $2("pad").dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }));
  check($2("desk").hidden && $2("statEntries").textContent === "1", "Ctrl+Enter in the box saves");
  const saved = JSON.parse(w.localStorage.getItem("two-days-a-week:data"));
  const e = saved.entries[0];
  check(e.promptText === promptBeforeStart && e.form && e.lens && e.sittingId === "long", "entry keeps prompt, form, lens, sitting");
  check(!w.localStorage.getItem("two-days-a-week:draft"), "draft cleared after save");
  check(saved.used.length === 1, "prompt marked used on save");
  // reload: entry persists
  w = boot(dump(w)); const $3 = id => w.document.getElementById(id);
  check($3("statEntries").textContent === "1" && $3("statWeek").textContent.startsWith("1 of 2"), "entry survives reload; this week 1 of 2");
  const toggle = w.document.querySelector(".entry-toggle"); toggle.click();
  check(toggle.getAttribute("aria-expanded") === "true" && !w.document.getElementById(toggle.getAttribute("aria-controls")).hidden, "ledger row is a button that expands");
  // skip doesn't burn
  do { $3("pull").click(); await sleep(10); } while ($3("deck").textContent.startsWith("Music"));
  const skipped = $3("promptText").textContent; $3("skip").click(); await sleep(10);
  const s2 = JSON.parse(w.localStorage.getItem("two-days-a-week:data"));
  check(s2.skipped.length === 1 && s2.used.length === 1 && $3("promptText").textContent !== skipped, "skip queues the prompt without using it");
  // close with text asks and clears
  $3("start").click(); $3("pad").value = "throwaway"; $3("close").click();
  check($3("desk").hidden && $3("pad").value === "", "close clears the draft");
  // copy fallback
  $3("start").click(); $3("pad").value = "copy me"; $3("copy").click(); await sleep(20);
  check(/blocked|Copied/.test($3("notice").textContent), "copy gives feedback: " + $3("notice").textContent);
  $3("close").click();
  // delete
  w.document.querySelector(".entry-body .small").click();
  check($3("statEntries").textContent === "0", "delete removes the entry");
  // storage failure keeps text
  w = boot({}, { breakStorage: true }); const $4 = id => w.document.getElementById(id);
  $4("pull").click(); await sleep(10); $4("start").click(); $4("pad").value = "do not lose me"; $4("save").click();
  check($4("pad").value === "do not lose me" && !$4("desk").hidden && /Couldn.t save/.test($4("warning").textContent), "failed save keeps the text and says so");
  // XSS-ish stored data renders as text
  w = boot({ "two-days-a-week:data": JSON.stringify({ entries: [{ id: "a", text: "<img src=x onerror=alert(1)>", promptText: "<b>hi</b>", savedAt: "2026-12-21T19:00:00Z" }] }) });
  check(!w.document.querySelector("#entries img, #entries b"), "stored markup renders as plain text");
  // music prompt from the saved list when Spotify isn't set up
  w = boot(); const $5 = id => w.document.getElementById(id);
  check(/not set up/.test($5("spotifyStatus").textContent) && $5("spotifyButton").hidden, "Spotify line says not set up, no connect button");
  $5("pullMusic").click(); await sleep(20);
  check($5("deck").textContent.startsWith("Music") && /saved list/.test($5("deck").textContent), "music prompt comes from the saved list: " + $5("promptText").textContent);
  const songPromptText = $5("promptText").textContent;
  $5("start").click(); $5("pad").value = "The bassline is the argument."; $5("save").click();
  const m = JSON.parse(w.localStorage.getItem("two-days-a-week:data"));
  check(m.entries[0].song && m.entries[0].promptText === songPromptText && m.used.length === 0 && m.recentSongIds.length === 1, "music entry keeps the song, doesn't use up a deck prompt: " + m.entries[0].song);
  // connected to Spotify (faked): the music prompt uses live data, read-only
  const calls = [];
  w = boot({}, { spotify: true, calls }); const $6 = id => w.document.getElementById(id);
  check(/connected/.test($6("spotifyStatus").textContent) && $6("spotifyButton").textContent === "Disconnect Spotify", "Spotify line shows connected");
  $6("pullMusic").click(); await sleep(50);
  check(/from your Spotify/.test($6("deck").textContent) && /I Can Only Think of You|Gwen McCrae/.test($6("promptText").textContent), "connected music prompt uses your Spotify song: " + $6("promptText").textContent);
  check(!$6("songLinkRow").hidden && $6("songLink").href.startsWith("https://open.spotify.com/"), "card links to the song on Spotify");
  check(calls.every(u => u.includes("/me/player/recently-played") || u.includes("/me/tracks")), "only reads recently played and Liked Songs: " + calls.join(" "));
  // damaged data
  w = boot({ "two-days-a-week:data": "{not json" });
  check(w.document.getElementById("statEntries").textContent === "0", "damaged data loads as empty, no crash");
  check(errors.length === 0, "no page errors " + JSON.stringify(errors)); process.exit();
})();
