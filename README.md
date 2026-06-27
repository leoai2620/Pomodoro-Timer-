# 🍅 番茄时钟 - Pomodoro Timer

A minimalist desktop Pomodoro timer with a dark-themed UI. Available as a standalone EXE or via browser.

## Features

- ⏱ **25 min** focus sessions, **5 min** short breaks, **15 min** long breaks
- 🔔 Desktop notifications + chime sound when sessions end
- 💾 Daily session persistence (auto-saves, resets each day)
- 🎯 4-session cycle with dots indicator (4th = long break)
- ⌨️ Keyboard shortcuts: `Space` (start/pause), `R` (reset), `S` (skip)
- 🎨 Dark themed UI with color transitions (red=work, green=break, blue=long break)
- 📱 Responsive — fits any window size
- 🖥️ Standalone EXE — no Python required

## Quick Start

### Option 1: Standalone EXE (Recommended)

Double-click **`番茄时钟.exe`** — no installation, Python, or browser needed. A native desktop window opens immediately.

### Option 2: Browser (Python launcher)

Requires **Python 3.7+**.

```bash
python launcher.py
```

### Option 3: Dev mode (native window)

```bash
pip install pywebview
python app.py
```

## Build EXE from source

```bash
pip install pywebview pyinstaller
pyinstaller --name "番茄时钟" --onefile --windowed --noconsole --add-data "renderer\index.html;renderer" --add-data "renderer\style.css;renderer" --add-data "renderer\timer.js;renderer" --add-data "renderer\renderer.js;renderer" --clean app.py
```

Or just run `build.bat`.

## Keyboard Shortcuts

| Key | Action |
|------|--------|
| `Space` | Start / Pause |
| `R` | Reset |
| `S` | Skip to next mode |

## How It Works

1. Click the **Play** button (or press `Space`) to start a 25-minute focus session
2. When the session ends, a chime plays and a 5-minute break starts automatically
3. When the break ends, press Start to begin your next focus session
4. After every 4 completed focus sessions, you get a longer 15-minute break

## Project Structure

```
├── 番茄时钟.exe           # Standalone EXE (built with PyInstaller + pywebview)
├── app.py                 # Desktop app entry point (pywebview native window)
├── launcher.py            # Browser-based launcher (HTTP server + open browser)
├── build.bat              # Build script to produce the EXE
├── renderer/
│   ├── index.html         # UI structure
│   ├── style.css          # Dark theme + animations
│   ├── timer.js           # PomodoroTimer state machine (drift-proof)
│   └── renderer.js        # UI controller
├── main.js / preload.js   # Electron shell (optional, for native tray/pin)
└── README.md
```
