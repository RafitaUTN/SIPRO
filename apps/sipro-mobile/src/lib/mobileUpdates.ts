import { App } from '@capacitor/app';
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';

const Updates = registerPlugin<{
  prepare(options: { url: string; versionCode: number }): Promise<{ ready: boolean }>;
  install(options: { versionCode: number; requestPermission: boolean }): Promise<{ permissionRequired: boolean }>;
}>('UpdateLink');
const local = import.meta.env.MODE === 'localdebug';
const manifestUrl = local ? 'http://127.0.0.1:4179/mobile-version.json'
  : 'https://api.github.com/repos/RafitaUTN/SIPRO/releases/tags/mobile-latest';
const apkUrl = local ? 'http://127.0.0.1:4179/SIPRO-Android.apk'
  : 'https://github.com/RafitaUTN/SIPRO/releases/download/mobile-latest/SIPRO-Android.apk';

export type MobileUpdate = { version: string; versionCode: number };
let attemptedVersion = 0;

export async function checkMobileUpdate(): Promise<MobileUpdate | null> {
  if (!Capacitor.isNativePlatform()) return null;
  const info = await App.getInfo();
  const response = await CapacitorHttp.get({
    url: manifestUrl, connectTimeout: 12000, readTimeout: 12000,
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' }
  });
  if (response.status !== 200) return null;
  let manifest: { version?: unknown; versionCode?: unknown };
  if (local) {
    manifest = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
  } else {
    const release = (typeof response.data === 'string' ? JSON.parse(response.data) : response.data) as { body?: string; draft?: boolean; assets?: { name: string }[] };
    if (release.draft || !release.assets?.some(asset => asset.name === 'SIPRO-Android.apk')) return null;
    const match = release.body?.match(/<!-- sipro-mobile:version=([0-9]+\.[0-9]+\.[0-9]+);code=([0-9]+) -->/);
    if (!match) return null;
    manifest = { version: match[1], versionCode: Number(match[2]) };
  }
  if (typeof manifest.version !== 'string' || !Number.isSafeInteger(manifest.versionCode)
      || Number(manifest.versionCode) <= Number(info.build)) return null;
  const update = { version: manifest.version, versionCode: Number(manifest.versionCode) };
  await Updates.prepare({ url: apkUrl, versionCode: update.versionCode });
  return update;
}

export async function installMobileUpdate(update: MobileUpdate, requestPermission = true): Promise<void> {
  await Updates.install({ versionCode: update.versionCode, requestPermission });
}

export async function tryAutomaticInstall(update: MobileUpdate): Promise<void> {
  if (attemptedVersion === update.versionCode) return;
  const result = await Updates.install({ versionCode: update.versionCode, requestPermission: false });
  if (!result.permissionRequired) attemptedVersion = update.versionCode;
}
