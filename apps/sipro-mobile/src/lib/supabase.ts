import { App } from '@capacitor/app';
import { createClient } from '@supabase/supabase-js';
import { secureStorage } from './secureSession';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? 'https://ndrcwqcqtymcjhkcscdp.supabase.co';
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_UJX6n58X-5qp29ld7JZJnw_GGvl_L7e';

const localDebug = import.meta.env.MODE === 'localdebug' && supabaseUrl === 'http://127.0.0.1:54321';
if (import.meta.env.MODE === 'localdebug' && (!localDebug || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('La depuración local requiere la URL y la clave pública de Supabase local.');
}
if (!localDebug && supabaseUrl !== 'https://ndrcwqcqtymcjhkcscdp.supabase.co') {
  throw new Error('La aplicación móvil solo puede apuntar al proyecto SIPRO autorizado.');
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storage: secureStorage
  }
});

void App.addListener('appStateChange', ({ isActive }) => {
  if (isActive) supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
