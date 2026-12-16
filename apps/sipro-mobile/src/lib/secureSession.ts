import { Capacitor, registerPlugin } from '@capacitor/core';

type SecureSessionPlugin = {
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
};

const nativeStore = registerPlugin<SecureSessionPlugin>('SecureSession');
const lastActivityKey = 'sipro:last-activity';
const idleLimitMs = 20 * 60 * 1000;

export const secureStorage = {
  async getItem(key: string) { return Capacitor.isNativePlatform() ? (await nativeStore.get({ key })).value : null; },
  async setItem(key: string, value: string) { if (Capacitor.isNativePlatform()) await nativeStore.set({ key, value }); },
  async removeItem(key: string) { if (Capacitor.isNativePlatform()) await nativeStore.remove({ key }); }
};

export async function markActivity() { await secureStorage.setItem(lastActivityKey, String(Date.now())); }
export async function isSessionExpired() { const value = await secureStorage.getItem(lastActivityKey); return !value || Date.now() - Number(value) > idleLimitMs; }
export async function clearActivity() { await secureStorage.removeItem(lastActivityKey); }
