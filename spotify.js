/*
  spotify.js: signs in to Spotify and reads two things, read-only:
    - your recently played tracks   (scope: user-read-recently-played)
    - your Liked Songs              (scope: user-library-read)
  It never creates playlists, never changes your library, never plays anything.

  How the sign-in works (OAuth "Authorization Code with PKCE"):
    1. We make a random secret (the "verifier") and keep it in this browser.
    2. We send you to Spotify with a scrambled copy of it (the "challenge").
    3. You approve, and Spotify sends you back here with a one-time code.
    4. We trade the code + the original verifier for an access token.
  PKCE is what lets a page with no server sign in safely: only the browser
  that started the sign-in knows the verifier, so a stolen code is useless.

  Needs https (GitHub Pages) or http://127.0.0.1, because the browser's
  crypto tools are switched off on file:// pages.
*/
const Spotify = (() => {
  const TOKEN_KEY = "two-days-a-week:spotify-token";
  const PKCE_KEY = "two-days-a-week:spotify-pkce";
  const SCOPES = "user-read-recently-played user-library-read";
  const AUTH_URL = "https://accounts.spotify.com/authorize";
  const TOKEN_URL = "https://accounts.spotify.com/api/token";
  const API = "https://api.spotify.com/v1";

  const clientId = () => ((typeof SPOTIFY_CONFIG !== "undefined" && SPOTIFY_CONFIG.clientId) || "").trim();
  // Must match a Redirect URI in your Spotify dashboard exactly, character for character.
  const redirectUri = () => location.origin + location.pathname;

  // Can this page use Spotify at all? Returns { ok, reason }.
  function status() {
    if (!clientId()) return { ok: false, reason: "not-set-up" };
    if (!window.isSecureContext || !window.crypto || !crypto.subtle) return { ok: false, reason: "needs-https" };
    return { ok: true, reason: isConnected() ? "connected" : "signed-out" };
  }

  /* ---------- small helpers ---------- */

  function randomString(length) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, b => chars[b % chars.length]).join("");
  }

  async function sha256Base64Url(text) {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return btoa(String.fromCharCode(...new Uint8Array(hash)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  const readToken = () => {
    try { return JSON.parse(localStorage.getItem(TOKEN_KEY)); } catch (err) { return null; }
  };

  function saveToken(json, previous) {
    const token = {
      access: json.access_token,
      // Spotify doesn't always send a new refresh token; keep the old one if not.
      refresh: json.refresh_token || (previous && previous.refresh),
      expiresAt: Date.now() + (json.expires_in - 60) * 1000
    };
    localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
    return token;
  }

  const isConnected = () => {
    const t = readToken();
    return Boolean(t && t.refresh);
  };

  function disconnect() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PKCE_KEY);
  }

  /* ---------- sign-in ---------- */

  async function connect() {
    const verifier = randomString(64);
    const state = randomString(16);
    localStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }));
    const params = new URLSearchParams({
      client_id: clientId(),
      response_type: "code",
      redirect_uri: redirectUri(),
      scope: SCOPES,
      state,
      code_challenge_method: "S256",
      code_challenge: await sha256Base64Url(verifier)
    });
    location.assign(AUTH_URL + "?" + params);
  }

  // Run on every page load. If Spotify just sent us back with a code, finish the
  // sign-in. Returns "connected", "denied", "error" or null (nothing to do).
  async function finishSignIn() {
    const params = new URLSearchParams(location.search);
    if (!params.has("code") && !params.has("error")) return null;
    history.replaceState(null, "", location.pathname); // tidy the address bar

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(PKCE_KEY)); } catch (err) { /* ignore */ }
    localStorage.removeItem(PKCE_KEY);
    if (params.has("error")) return "denied";
    if (!saved || saved.state !== params.get("state")) return "error"; // not a sign-in we started

    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId(),
        grant_type: "authorization_code",
        code: params.get("code"),
        redirect_uri: redirectUri(),
        code_verifier: saved.verifier
      })
    });
    if (!response.ok) return "error";
    saveToken(await response.json());
    return "connected";
  }

  // Access tokens last an hour; the refresh token gets a new one without signing in again.
  async function accessToken(forceRefresh = false) {
    const token = readToken();
    if (!token) throw new Error("signed-out");
    if (!forceRefresh && Date.now() < token.expiresAt) return token.access;
    const response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId(), grant_type: "refresh_token", refresh_token: token.refresh })
    });
    if (!response.ok) {
      disconnect();
      throw new Error("signed-out");
    }
    return saveToken(await response.json(), token).access;
  }

  async function get(path, retried = false) {
    const response = await fetch(API + path, { headers: { Authorization: "Bearer " + await accessToken(retried) } });
    if (response.status === 401 && !retried) return get(path, true);
    if (response.status === 403) throw new Error("not-allowed"); // usually: account not on the app's user list
    if (response.status === 429) throw new Error("busy");
    if (!response.ok) throw new Error("spotify-" + response.status);
    return response.json();
  }

  /* ---------- the two reads ---------- */

  async function recentlyPlayed() {
    const data = await get("/me/player/recently-played?limit=50");
    return data.items || [];
  }

  // The newest 50 likes, plus 50 from a random spot further back,
  // so older favourites come up too.
  async function likedSample() {
    const first = await get("/me/tracks?limit=50");
    const items = first.items || [];
    const total = first.total || 0;
    if (total > 100) {
      const offset = 50 + Math.floor(Math.random() * (total - 100));
      const older = await get("/me/tracks?limit=50&offset=" + offset);
      items.push(...(older.items || []));
    }
    return items;
  }

  // Fetch both, at most once every 10 minutes.
  let cache = null;
  async function songPool() {
    if (cache && Date.now() - cache.at < 10 * 60 * 1000) return cache.pool;
    const [recent, liked] = await Promise.all([recentlyPlayed(), likedSample()]);
    cache = { at: Date.now(), pool: Logic.buildSongPool(recent, liked) };
    return cache.pool;
  }

  return { status, connect, finishSignIn, disconnect, songPool, redirectUri };
})();
