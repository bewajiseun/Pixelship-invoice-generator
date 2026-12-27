const { contextBridge } = require('electron');

// Minimal marker so the UI knows it is running as a standalone desktop app.
contextBridge.exposeInMainWorld('pixelshipDesktop', {
  isDesktop: true,
});
