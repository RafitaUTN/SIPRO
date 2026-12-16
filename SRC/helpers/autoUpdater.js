const { app, autoUpdater } = require('electron');
const { updateElectronApp, UpdateSourceType } = require('update-electron-app');

let checkStarted = false;
let readyUpdate = null;
let installStarted = false;

function normalizarVersion(info = {}) {
  const source = [info.releaseName, info.updateURL].filter(Boolean).join(' ');
  return source.match(/v?(\d+\.\d+\.\d+)/i)?.[1] || 'nueva';
}

function getUpdateStatus() {
  return readyUpdate ? { ready: true, ...readyUpdate } : { ready: false };
}

function installUpdate() {
  if (!readyUpdate || readyUpdate.simulation || installStarted) return false;
  installStarted = true;
  setImmediate(() => autoUpdater.quitAndInstall());
  return true;
}

function checkForUpdates({ onUpdateReady } = {}) {
  if (!app.isPackaged && process.env.SIPRO_LOCAL_AUTO_LOGIN === '1'
      && process.env.SIPRO_LOCAL_UPDATE_DEMO === '1'
      && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(process.env.SUPABASE_URL || '')) {
    if (checkStarted) return;
    checkStarted = true;
    fetch('http://127.0.0.1:4179/desktop-version.json', { signal: AbortSignal.timeout(5000) })
      .then(response => response.ok ? response.json() : null)
      .then(manifest => {
        if (!manifest || typeof manifest.version !== 'string') return;
        readyUpdate = { version: manifest.version, simulation: true };
        onUpdateReady?.(getUpdateStatus());
      }).catch(() => {});
    return;
  }
  if (checkStarted || !app.isPackaged) return;
  checkStarted = true;

  updateElectronApp({
    updateSource: {
      type: UpdateSourceType.ElectronPublicUpdateService,
      repo: 'RafitaUTN/SIPRO'
    },
    notifyUser: true,
    onNotifyUser: info => {
      readyUpdate = { version: normalizarVersion(info) };
      onUpdateReady?.(getUpdateStatus());
    }
  });
}

module.exports = { checkForUpdates, getUpdateStatus, installUpdate };
