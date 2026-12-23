// Desktop shell for the Windows download: shows the built game (dist/) in its own window.
const { app, BrowserWindow, protocol, Menu, ipcMain, shell } = require('electron'), fs = require('node:fs/promises'), { readFileSync, writeFileSync } = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, 'dist'), home = 'app://game/';
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.woff': 'font/woff' };

// A fixed address of its own, so saves (kept in the page's storage) always belong to the same place.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    protocol.handle('app', async q => {
      const u = decodeURIComponent(new URL(q.url).pathname), f = path.join(root, u === '/' ? 'index.html' : u);
      if (!f.startsWith(root + path.sep)) return new Response('Forbidden', { status: 403 });
      try { return new Response(await fs.readFile(f), { headers: { 'Content-Type': types[path.extname(f)] ?? 'application/octet-stream' } }); }
      catch { return new Response('Not found', { status: 404 }); }
    });
    // Full screen is remembered between starts.
    const file = path.join(app.getPath('userData'), 'window.json'); let full = false; try { full = JSON.parse(readFileSync(file, 'utf8')).full === true; } catch { }
    const changed = on => { try { writeFileSync(file, JSON.stringify({ full: on })); } catch { } win.webContents.send('full', on); };
    ipcMain.handle('full', () => win.isFullScreen()); ipcMain.on('set-full', (_, on) => win.setFullScreen(on)); ipcMain.on('quit', () => win.close());
    Menu.setApplicationMenu(null); // no menu, so its shortcuts (reload, close, zoom) can't interrupt the game
    win = new BrowserWindow({ width: 1600, height: 900, minWidth: 960, minHeight: 600, show: false, backgroundColor: '#120b08', title: 'Ember Wastes 2', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
    win.once('ready-to-show', () => { win.maximize(); if (full) win.setFullScreen(true); win.show(); });
    win.on('enter-full-screen', () => changed(true)); win.on('leave-full-screen', () => changed(false));
    win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(home)) e.preventDefault(); });
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    win.loadURL(home);
  });
}
