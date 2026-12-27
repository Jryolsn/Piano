import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.jryolsn.piano',
  appName: 'PianoApp',
  webDir: 'dist',
  // Shown until the page has painted; same as --room in src/ui/app.css.
  backgroundColor: '#0f201d',
};

export default config;
