import { App } from '@capacitor/app';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? 'https://ndrcwqcqtymcjhkcscdp.supabase.co';
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_UJX6n58X-5qp29ld7JZJnw_GGvl_L7e';

if (!supabaseUrl.startsWith('https://ndrcwqcqtymcjhkcscdp.supabase.co')) {
  throw new Error('La aplicación móvil solo puede apuntar al proyecto SIPRO autorizado.');
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});

void App.addListener('appStateChange', ({ isActive }) => {
  if (isActive) supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
