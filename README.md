# writtersblock: Two Days a Week

A Monday and Thursday writing practice. Pull one deep question, get one or two constraints that fit it, write for 15, 25 or 40 minutes, and keep a ledger of what you wrote.

## Run it

- **On your computer:** double-click `index.html`. No build step, no server.
- **On GitHub Pages:** put these files in a repo, then Settings > Pages > Deploy from branch > `main` / root.

## Files

| File | Job |
| --- | --- |
| `index.html` | Page structure only |
| `styles.css` | The look, light and dark |
| `prompts.js` | Every prompt and constraint. Edit this to add prompts |
| `logic.js` | The rules as plain functions: picking, streak, data upgrade |
| `storage.js` | The only file that reads or writes saved data |
| `config.js` | Your Spotify Client ID (the only setting) |
| `spotify.js` | Spotify sign-in and the two read-only requests |
| `app.js` | Wires the page to the logic: state, actions, render |
| `tests/logic.test.js` | Checks the logic in Node |

## Test it

```
TZ=America/Chicago node --test tests/logic.test.js
npm install jsdom && node tests/page-check.js .
```

## Adding prompts

Add to the end of a deck in `prompts.js`, with a new `id` you've never used. Never change or reuse an id: your history points at them.

## Your data

Entries live in this browser's localStorage. Use Export backup now and then. Every project on `yourname.github.io` shares one localStorage, so any other page on that site could read it.

## Music prompts

Music prompts show up now and then on their own, or any time with the **Music prompt** button. Each one picks a song from your Spotify recently played or Liked Songs and asks a question about it, with a link to play it first.

Without Spotify connected, they use the `musicSnapshot` list in `prompts.js` (your songs as of Dec 21, 2026). That list is public if this repo is public, so trim it if you'd rather not share it.

The app only reads. It never creates playlists, saves songs or plays anything. Scopes: `user-read-recently-played`, `user-library-read`.

## Connect Spotify (one-time setup)

Spotify only lets an app read your account once you've registered it as a developer app. As of December 2026 that's free, needs Spotify Premium on the account that registers it, and allows up to 5 users (you).

1. **Host the app first.** Put it on GitHub Pages and note the exact address, e.g. `https://arizona0923.github.io/writtersblock/` (with the trailing slash). Spotify sign-in doesn't work from a file on your computer.
2. Go to `developer.spotify.com/dashboard` and log in with your Spotify account.
3. **Create app.** Any name and description. Under **Redirect URIs**, add your page address exactly as in step 1. For testing on your computer, also add `http://127.0.0.1:8000/` (Spotify no longer accepts `localhost`). Under APIs, tick **Web API**. Spotify will ask you to accept its developer terms; that's your call.
4. Open the app's **Settings**, copy the **Client ID**, and paste it into `config.js` between the quotes. Commit and push.
5. If Spotify says your account isn't allowed, open **User Management** in the same dashboard and add the email on your Spotify account.
6. Open your site, scroll to the bottom, tap **Connect Spotify** and approve.

To test on your computer: in this folder run `python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`.
