import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dotadefensetd.app',
  appName: 'Dota Defense TD',
  webDir: 'dist',
  backgroundColor: '#0b0e14',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0b0e14',
  },
};

export default config;
