import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hotelsilenciodelcampo.sipro',
  appName: 'SIPRO',
  webDir: 'dist',
  server: {
    androidScheme: process.env.SIPRO_LOCAL_DEBUG === '1' ? 'http' : 'https'
  }
};

export default config;
