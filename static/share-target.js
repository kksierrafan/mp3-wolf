import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { CapacitorShareTarget } from '@capgo/capacitor-share-target';

window.mp3WolfNativeShare = Capacitor.getPlatform() === 'android';
window.mp3WolfPendingShares = window.mp3WolfPendingShares || [];

window.addEventListener('mp3wolf:open-external', async event => {
  const url = event.detail?.url;
  if (!url) return;

  try {
    await Browser.open({ url });
    window.dispatchEvent(new Event('mp3wolf:external-opened'));
  } catch (error) {
    console.error('Could not open external browser', error);
    window.dispatchEvent(new Event('mp3wolf:external-error'));
  }
});

if (window.mp3WolfNativeShare) {
  CapacitorShareTarget.addListener('shareReceived', event => {
    const text = [event.title, ...(event.texts || [])].filter(Boolean).join('\n');
    if (!text) return;

    if (window.mp3WolfShareAppReady) {
      window.dispatchEvent(new CustomEvent('mp3wolf:share-received', { detail: { text } }));
    } else {
      window.mp3WolfPendingShares.push(text);
    }
  }).catch(error => {
    console.warn('MP3 Wolf share target could not start', error);
  });
}
