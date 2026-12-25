import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/** Lets Android's back button or gesture go back in the web history, and close the app at the first screen. */
export function connectBackButton(): void {
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.exitApp();
  });
}
