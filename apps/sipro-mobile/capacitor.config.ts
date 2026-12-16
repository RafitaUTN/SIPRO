import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hotelsilenciodelcampo.sipro',
  appName: 'SIPRO',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
