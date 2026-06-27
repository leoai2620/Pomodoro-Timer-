const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// ── Keep a global reference to prevent GC ─────────────────
let win = null;
let tray = null;
let forceQuit = false;
let isPinned = false;

// ── Session data path ────────────────────────────────────
const sessionFilePath = path.join(app.getPath('userData'), 'pomodoro-session.json');

// ── Create tray icon (programmatic 16x16 tomato circle) ──
function createTrayIcon() {
  // A simple filled circle SVG as data URI
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">
    <circle cx="8" cy="8" r="7" fill="#ff6347" stroke="#cc4a35" stroke-width="1"/>
  </svg>`;
  const dataUrl = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 16, height: 16 });
}

// ── Build tray menu ──────────────────────────────────────
function buildTrayMenu(timerState, remainingText) {
  const isRunning = timerState === 'running';
  return Menu.buildFromTemplate([
    {
      label: isRunning ? '暂停' : '开始',
      click: () => win?.webContents.send('tray-command', isRunning ? 'pause' : 'start'),
    },
    {
      label: '重置',
      click: () => win?.webContents.send('tray-command', 'reset'),
    },
    { type: 'separator' },
    {
      label: '显示窗口',
      click: () => {
        win?.show();
        win?.focus();
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        forceQuit = true;
        app.quit();
      },
    },
  ]);
}

function updateTray(timerState, remainingText) {
  if (!tray) return;
  tray.setContextMenu(buildTrayMenu(timerState, remainingText));
  tray.setToolTip(`番茄时钟${remainingText ? ' - ' + remainingText : ''}`);
}

// ── Create main window ───────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width: 380,
    height: 540,
    minWidth: 320,
    minHeight: 460,
    resizable: true,
    title: '番茄时钟 - Pomodoro Timer',
    icon: createTrayIcon(),
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // needed for preload to require() electron modules
    },
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Close → hide to tray instead of quitting
  win.on('close', (e) => {
    if (!forceQuit) {
      e.preventDefault();
      win.hide();
    }
  });

  win.on('closed', () => {
    win = null;
  });
}

// ── IPC Handlers ─────────────────────────────────────────
function setupIPC() {
  // Always-on-top
  ipcMain.handle('set-always-on-top', (_event, flag) => {
    isPinned = flag;
    if (win) win.setAlwaysOnTop(flag, 'floating');
    return isPinned;
  });

  ipcMain.handle('get-always-on-top', () => {
    return isPinned;
  });

  // Minimize to tray
  ipcMain.on('minimize-to-tray', () => {
    if (win) win.hide();
  });

  // Notifications
  ipcMain.handle('show-notification', (_event, title, body) => {
    if (Notification.isSupported()) {
      const n = new Notification({ title, body, icon: createTrayIcon() });
      n.show();
    }
  });

  // Session data persistence
  ipcMain.handle('get-session-data', () => {
    try {
      if (fs.existsSync(sessionFilePath)) {
        const raw = fs.readFileSync(sessionFilePath, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (e) {
      // Corrupted file — start fresh
    }
    return { date: '', completedSessions: 0 };
  });

  ipcMain.handle('save-session-data', (_event, data) => {
    try {
      fs.writeFileSync(sessionFilePath, JSON.stringify(data, null, 2), 'utf-8');
      return true;
    } catch (e) {
      return false;
    }
  });

  // Update tray context from renderer
  ipcMain.on('update-tray-context', (_event, state, remainingText) => {
    updateTray(state, remainingText);
  });
}

// ── App lifecycle ────────────────────────────────────────

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    setupIPC();
    createWindow();

    // Create tray
    tray = new Tray(createTrayIcon());
    tray.setToolTip('番茄时钟 - Pomodoro Timer');
    tray.setContextMenu(buildTrayMenu('idle', ''));

    // Double-click tray icon → show window
    tray.on('double-click', () => {
      if (win) {
        win.show();
        win.focus();
      }
    });
  });

  app.on('window-all-closed', () => {
    // Don't quit — app stays in tray
  });

  app.on('activate', () => {
    if (win) {
      win.show();
      win.focus();
    }
  });

  app.on('before-quit', () => {
    forceQuit = true;
  });
}
