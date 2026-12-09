# Scorekeeper

A lightweight OBS overlay that tracks your win/draw/loss record and current streak during live chess streams. Finish a game, click one button (or press one key), and the overlay updates instantly. There's no editing of text files, images or OBS sources.

```
🟩 12   ⬜ 4   🟥 8
      🔥 W4
```

## Features

- **One-click tracking** with Win, Draw and Loss buttons, plus Undo and Reset Session.
- **Live overlay** that updates the moment you record a result, with no refresh.
- **Optional streak display** (add `streak=1`): `🔥 W4`, `💀 L3`, `🤝 D2`, or nothing before the first game.
- **Transparent background** and a rounded dark pill that sits cleanly over a board or webcam.
- **Persistent:** the session survives browser refreshes, OBS restarts and reboots.
- **Keyboard shortcuts** on the control page.
- **Export/import** of the session as JSON.
- **Optional overlay extras:** recent-results strip, score %, W-D-L record and session timer.
- No runtime dependencies. It's just Node.js.

## Requirements

- [Node.js](https://nodejs.org/) 22 or newer (the LTS version is fine)
- [OBS Studio](https://obsproject.com/) (any version with Browser Source)

## Quick start

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Download or clone this repository.
3. Start it:
   - **Windows:** double-click `start.bat`.
   - **Mac:** double-click `start.command`.
4. The first time, it installs what it needs, which can take a minute.
5. Open `http://localhost:4510/` in your browser for the control page, and add `http://localhost:4510/overlay` to OBS as a Browser source (see [Setting up OBS](#setting-up-obs)).

Leave the window open while you stream. Close it to stop.

Notes:

- **Mac:** if macOS says it can't open `start.command`, right-click it, choose **Open**, then **Open** again. If it says it isn't executable (this can happen when you download a zip), run `chmod +x start.command` once in Terminal.
- **Windows:** if SmartScreen warns about `start.bat`, choose **More info**, then **Run anyway**. The script is plain text you can read.

### From the command line

```bash
git clone https://github.com/jefflward/scorekeeper.git
cd scorekeeper
npm install
npm start
```

`npm start` compiles the TypeScript and starts the server. You'll see:

```
Control page: http://localhost:4510/
OBS overlay:  http://localhost:4510/overlay
```

Open the control page in your normal browser and add the overlay URL to OBS (see below).

### Changing the port

The default port is `4510`. To use another one, start from the command line:

```bash
PORT=5000 npm start
```

Update the Browser Source URL in OBS to match. The launcher scripts always print the default port in their message, so ignore that line if you've changed it.

## Setting up OBS

### 1. Add the overlay

1. In your scene, click **+** under **Sources** and choose **Browser**.
2. Name it (for example, "Chess Record") and click **OK**.
3. Set the properties:
   - **URL:** `http://localhost:4510/overlay`
   - **Width / Height:** `650 × 200` for the default overlay, or `700 × 300` if you turn on all the optional extras. These are starting points. The page background is transparent, so a larger source doesn't show.
   - **Custom CSS:** leave the OBS default. It already keeps the background transparent.
   - **Control audio via OBS** and **Shutdown source when not visible:** leave unchecked. *Refresh browser when scene becomes active* is optional. The overlay reconnects on its own either way.
4. Click **OK**, then drag the source into place.

To resize the overlay on your canvas, drag a corner handle. Don't change the width and height in the properties, because the handle scales the whole card and keeps the text sharp.

### 2. Control it

Use either of these:

- **Normal browser tab:** open `http://localhost:4510/` in any browser on the same computer.
- **Inside OBS:** go to **Docks → Custom Browser Docks…**, add a dock named "Scorekeeper" with the URL `http://localhost:4510/`, and click **Apply**. The buttons then live in your OBS window.

Keyboard shortcuts only work while the control page has focus. They won't fire while you're in your game or in OBS itself.

### Why a server and not just localStorage?

OBS's browser source stores data separately from your normal browser, so two pages couldn't share a record through localStorage. A small local server keeps the session in one place and pushes updates to the overlay as they happen.

## Control page

| Control | Action |
|---|---|
| **+ Win** / **W** | Add a win |
| **+ Draw** / **D** | Add a draw |
| **+ Loss** / **L** | Add a loss |
| **Undo** / **Ctrl+Z** (**Cmd+Z** on Mac) | Remove the most recent result |
| **Reset Session** | Clear everything and start a new session (asks for confirmation) |
| **Export JSON** / **Import JSON** | Save or restore a session |

## Overlay options

Add query parameters to the overlay URL to turn on extras:

| Parameter | Adds | Example |
|---|---|---|
| `streak=1` | Current streak (hidden by default) | `🔥 W4` |
| `compact=1` | Shows the streak at the right end of the W/D/L counts line (implies `streak=1`) | `🟩 3 ⬜ 1 🟥 2 🔥 W3` |
| `strip=1` | The last 8 results as colored squares | `🟩🟩🟥🟩⬜🟩🟥🟥` |
| `score=1` | Score %, calculated as (wins + draws × 0.5) / games | `67%` |
| `record=1` | Compact W-D-L record | `12-4-8` |
| `timer=1` | Time since the session started | `2h 14m` |

Combine them with `&`, for example:

```
http://localhost:4510/overlay?streak=1&strip=1&score=1
```

### Streak rules

The streak is off by default on the overlay. Add `streak=1` to the overlay URL to show it.

The streak is based on the most recent result and counts back through consecutive matching results.

| History | Display |
|---|---|
| `W W W W` | `🔥 W4` |
| `L L L` | `💀 L3` |
| `D D` | `🤝 D2` |
| `W W L` | `💀 L1` |
| *(none)* | No streak shown |

### Colors

| Result | Color |
|---|---|
| Win | `#4CAF50` |
| Draw | `#BDBDBD` |
| Loss | `#F44336` |

The overlay card background is `rgba(0, 0, 0, .6)`. All styling lives in [`public/overlay.html`](public/overlay.html).

## Data and persistence

The session is saved to `data/session.json` and loaded again at startup, so it survives restarts. The file looks like this:

```json
{
  "history": ["W", "W", "L", "D", "W"],
  "startedAt": 1765200000000
}
```

`history` is the single source of truth. Win, draw and loss counts, the streak and the score are all calculated from it. Undo simply removes the last entry. The **Export JSON** button also includes the calculated counts for convenience.

## Triggering results from other tools

The control page talks to a small JSON API, so you can also drive it from a Stream Deck, a script or another tool running on the same machine:

```bash
# Add a result: W, D or L
curl -X POST http://localhost:4510/api/action \
  -H 'Content-Type: application/json' \
  -d '{"type":"add","result":"W"}'

# Undo the last result
curl -X POST http://localhost:4510/api/action \
  -H 'Content-Type: application/json' \
  -d '{"type":"undo"}'
```

| Endpoint | Description |
|---|---|
| `GET /api/state` | Current session as JSON |
| `GET /api/events` | Server-sent events stream of state changes |
| `POST /api/action` | Body is `{"type":"add","result":"W"\|"D"\|"L"}`, `{"type":"undo"}`, `{"type":"reset"}` or `{"type":"import","history":[...],"startedAt":<ms>}` |

## Security

- The server binds to `127.0.0.1` only. It isn't reachable from other devices on your network, which also means you can't use the control page from your phone. This is deliberate.
- `POST /api/action` requires `Content-Type: application/json` and rejects requests whose `Origin` doesn't match the host, so other websites can't change your record from your browser.
- Request bodies are size-limited and results are validated.

## Project layout

```
start.bat          Double-click launcher for Windows
start.command      Double-click launcher for macOS
public/            HTML for the overlay and control pages
src/
  client/          Browser code (overlay.ts, control.ts, api.ts)
  server/          Node server (server.ts)
  shared/          Types and stats logic used by both sides
dist/              Compiled output (generated, git-ignored)
data/              Saved session (generated, git-ignored)
```

### Development

```bash
npm run build       # compile server and client
npm run typecheck   # type-check without emitting files
npm start           # build and run
```

The project is strict TypeScript with ES modules. The server and browser code share `src/shared/` for the data model and stats, so the overlay and control page can't disagree about how a streak or score is calculated.

## Troubleshooting

**The overlay is blank or shows zeros after a restart.** Make sure `npm start` is running. The overlay reconnects on its own when the server comes back. If it still looks stale, right-click the source in OBS and choose **Refresh**.

**`EADDRINUSE` when starting.** Something else is using port 4510. Pick another with `PORT=<number> npm start` and update the OBS URL.

**The overlay has a solid background in OBS.** Check that **Custom CSS** hasn't been replaced with something that sets a background color. The default CSS is fine.

**Keyboard shortcuts don't work.** The control page must be the focused window. Click the page once, then try again.

**I want to start fresh.** Click **Reset Session**, or stop the server and delete `data/session.json`.
