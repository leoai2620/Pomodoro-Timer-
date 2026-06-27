const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  // Always-on-top
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('set-always-on-top', flag),
  getAlwaysOnTop: () => ipcRenderer.invoke('get-always-on-top'),

  // Minimize to tray
  minimizeToTray: () => ipcRenderer.send('minimize-to-tray'),

  // Notifications
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body),

  // Session data persistence
  getSessionData: () => ipcRenderer.invoke('get-session-data'),
  saveSessionData: (data) => ipcRenderer.invoke('save-session-data', data),

  // Tray commands from main -> renderer
  onTrayCommand: (callback) => {
    const handler = (_event, cmd) => callback(cmd);
    ipcRenderer.on('tray-command', handler);
    return () => ipcRenderer.removeListener('tray-command', handler);
  },

  // Update tray menu text (e.g., show "Pause" vs "Resume")
  updateTrayContext: (state, remaining) => ipcRenderer.send('update-tray-context', state, remaining),
});
