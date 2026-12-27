const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('path');

app.setName('PixelShip');

function createMainWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.png');
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 880,
    minWidth: 360,
    minHeight: 600,
    title: 'PixelShip — Invoice & Quote Generator',
    backgroundColor: '#F4F6F8',
    icon: iconPath,
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Load the bundled local web app (zero browser or internet dependency)
  const appEntry = path.join(__dirname, 'app', 'index.html');
  mainWindow.loadFile(appEntry);

  // Prevent arbitrary in-app navigation away from local bundled files
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith('file://')) {
      event.preventDefault();
      if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
        shell.openExternal(targetUrl);
      }
    }
  });

  // Give PDF downloads a clean native Save As dialog defaulting to Downloads
  session.defaultSession.on('will-download', (_event, item) => {
    const suggestedName = item.getFilename() || 'PixelShip-Document.pdf';
    const defaultPath = path.join(app.getPath('downloads'), suggestedName);
    item.setSaveDialogOptions({
      title: 'Save PDF',
      defaultPath,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
  });

  return mainWindow;
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [isMac ? { role: 'close' } : { role: 'quit' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  buildAppMenu();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Friendly surface if startup fails unexpectedly
process.on('uncaughtException', (err) => {
  try {
    dialog.showErrorBox('PixelShip Error', err.message || 'An unexpected error occurred.');
  } catch {
    // ignore dialog failure during shutdown
  }
});
