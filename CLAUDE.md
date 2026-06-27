# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

番茄时钟 — a minimalist desktop Pomodoro timer with a dark-themed UI. The same timer logic and UI render in three different shells: Electron (full-featured), pywebview (standalone EXE), and browser (Python HTTP server).

## Run & build commands

| Purpose | Command |
|---------|---------|
| Electron dev | `npm start` (requires `npx electron .`) |
| Browser dev | `python launcher.py` — starts HTTP server on port 8765 and opens browser |
| pywebview dev | `python app.py` (requires `pip install pywebview`) |
| Build standalone EXE | Run `build.bat`, or manually: `pyinstaller --name "番茄时钟" --onefile --windowed --noconsole --add-data "renderer\index.html;renderer" --add-data "renderer\style.css;renderer" --add-data "renderer\timer.js;renderer" --add-data "renderer\renderer.js;renderer" --clean app.py` |

## Architecture

### Core timer (`renderer/timer.js`)

`PomodoroTimer` extends `EventTarget` — a **drift-proof countdown state machine** that polls wall-clock `Date.now()` at 250ms intervals rather than using `setInterval` decrementing. This makes it immune to tab throttling and system sleep.

- **States**: `idle` → `running` → `paused` (resumable) / `idle` (reset)
- **Modes**: `work` (25min), `short_break` (5min), `long_break` (15min)
- **Auto-transition**: work completes → auto-increments session counter → auto-starts break. Break completes → switches to work mode but **does NOT auto-start** (user must explicitly start next focus session).
- **Events dispatched**: `tick`, `modechange`, `statechange`, `complete`, `sessionupdate`
- Exported as both a global (for browser/pywebview) and a CommonJS module (for Electron)

### UI controller (`renderer/renderer.js`)

IIFE that instantiates `PomodoroTimer`, wires events to the DOM, and handles persistence. It abstracts over two environments via duck-typing:

- **Electron**: uses `window.pomodoroAPI` (contextBridge from `preload.js`) for notifications and session persistence (JSON file in `app.getPath('userData')`)
- **Browser/pywebview**: falls back to `localStorage` and the browser `Notification` API
- **Audio**: lazy-initialized `AudioContext` with sine-wave chimes (C5-E5-G5 for work completion, E5-G5 for break)
- **Session dots**: 4-dot cycle indicator, resets daily (keyed by `YYYY-MM-DD`)

### Electron shell (`main.js` + `preload.js`)

- **main.js**: Creates a 380×540 `BrowserWindow` with `contextIsolation: true`. Implements a system **tray** with a programmatic 16×16 tomato SVG icon and context menu (start/pause, reset, show, quit). Close button hides to tray instead of quitting; `forceQuit` flag controls actual exit. Single-instance lock redirects second launch to existing window. IPC channels: `set-always-on-top`, `get-always-on-top`, `minimize-to-tray`, `show-notification`, `get-session-data`, `save-session-data`, `update-tray-context`.
- **preload.js**: Uses `contextBridge.exposeInMainWorld` to expose `pomodoroAPI` — the only bridge between renderer and main process. Also exposes `onTrayCommand` which returns an unsubscribe function.

### Python wrappers

- **app.py**: Uses `pywebview.create_window()` with inlined HTML. The `build_html()` function reads `renderer/*.html`, `*.css`, `*.js` and replaces `<!-- INLINE_* -->` comment placeholders in `index.html` with the actual file contents. Supports PyInstaller via `get_resource_path()`.
- **launcher.py**: Starts `http.server` on `127.0.0.1:8765` (auto-finds next free port if occupied) serving the `renderer/` directory, then opens the default browser. Gracefully shuts down on SIGINT/SIGTERM.

### HTML template marker system (`renderer/index.html`)

The HTML uses comment placeholders (`<!-- INLINE_CSS -->`, `<!-- INLINE_TIMER_JS -->`, `<!-- INLINE_RENDERER_JS -->`) that `app.py` replaces at build time. When loaded by Electron or the HTTP launcher, these stay as comments and the files are loaded via `<link>` — but this project has no `<link>` or `<script src>`; it relies entirely on the Python build step for pywebview. For Electron, the scripts are **not** loaded because the placeholders are just comments — the Electron renderer needs `timer.js` and `renderer.js` loaded explicitly. Check `index.html` carefully: currently no `<script src="...">` tags exist, so the Electron shell will break unless scripts are added or the HTML is rebuilt.

## Key design decisions

- **Drift-proof wall-clock timer** instead of interval-based decrement — survives sleep/hibernate
- **Environment abstraction via duck-typing** rather than build-time conditionals — same renderer code runs in Electron, pywebview, and browser
- **Tray-first UX**: closing the window minimizes to tray; app stays alive until explicit quit
- **Daily session reset**: session counter is keyed by date string — crossing midnight resets to 0
- **Modes auto-switch but only work→break auto-starts** — breaks require explicit user action to start the next focus session
