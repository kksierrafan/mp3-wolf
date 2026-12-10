import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { CapacitorShareTarget } from '@capgo/capacitor-share-target';

const form = document.querySelector('#convert-form');
const button = document.querySelector('#submit');
const buttonLabel = button.querySelector('span');
const status = document.querySelector('#status');
const download = document.querySelector('#download');
const serverInput = document.querySelector('#server');
const serverOptions = document.querySelector('#server-options');
const urlInput = document.querySelector('#url');
const quality = document.querySelector('.quality');

serverInput.value = localStorage.getItem('mp3wolf-server') || '';
serverInput.addEventListener('change', () => {
  const value = serverInput.value.trim().replace(/\/+$/, '');
  serverInput.value = value;
  localStorage.setItem('mp3wolf-server', value);
});

function parseUrl(value) {
  try {
    const url = new URL(value.trim());
    if (url.protocol === 'https:' || url.protocol === 'http:') return url;
  } catch {}
  return null;
}

function isYouTubeHost(hostname) {
  return [
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
  ].includes(hostname.toLowerCase());
}

function getNoTubeUrl(value) {
  const source = parseUrl(value);
  if (!source || source.username || source.password || !isYouTubeHost(source.hostname)) return null;

  if (source.hostname.toLowerCase() === 'youtu.be') {
    const videoId = source.pathname.split('/').filter(Boolean)[0];
    if (!videoId) return null;
    const target = new URL('https://notube.cc/watch');
    target.searchParams.set('v', videoId);
    return target.toString();
  }

  source.protocol = 'https:';
  source.hostname = 'notube.cc';
  source.port = '';
  source.hash = '';
  return source.toString();
}

function extractUrls(text) {
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  return matches
    .map(value => value.trim().replace(/[),.;!?]+$/, ''))
    .filter(value => parseUrl(value));
}

function handleSharedText(text) {
  const urls = extractUrls(text);
  const sharedUrl = urls.find(value => getNoTubeUrl(value)) || urls[0];
  if (!sharedUrl) {
    status.textContent = 'Nie znaleziono linku. Wklej adres w polu powyżej.';
    return;
  }

  urlInput.value = sharedUrl;
  updateRoute();
  status.textContent = getNoTubeUrl(sharedUrl)
    ? 'Link z YouTube przejęty. Naciśnij „Pobierz MP3 przez NoTube”, aby kontynuować.'
    : 'Link przejęty. Sprawdź go i naciśnij przycisk, aby kontynuować.';
  urlInput.focus();
}

function updateRoute() {
  const useNoTube = Boolean(getNoTubeUrl(urlInput.value));
  buttonLabel.textContent = useNoTube ? 'Pobierz MP3 przez NoTube' : 'Konwertuj plik';
  serverOptions.hidden = useNoTube;
  quality.hidden = useNoTube;
}

async function openNoTube(targetUrl) {
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url: targetUrl });
  } else {
    window.location.assign(targetUrl);
  }
}

urlInput.addEventListener('input', updateRoute);
updateRoute();

form.addEventListener('submit', async event => {
  event.preventDefault();

  const targetUrl = getNoTubeUrl(urlInput.value);
  if (targetUrl) {
    button.disabled = true;
    status.textContent = 'Otwieram NoTube w przeglądarce…';
    try {
      await openNoTube(targetUrl);
      status.textContent = 'Link przekazany do NoTube. Dokończ pobieranie w otwartej przeglądarce.';
    } catch {
      status.textContent = 'Nie udało się otworzyć NoTube. Spróbuj ponownie.';
    } finally {
      button.disabled = false;
    }
    return;
  }

  const base = serverInput.value.trim().replace(/\/+$/, '');
  if (!base) {
    status.textContent = 'Wklej bezpośredni link HTTPS do pliku lub ustaw adres serwera MP3 Wolf.';
    serverInput.focus();
    return;
  }
  if (!/^https:\/\//i.test(base)) {
    status.textContent = 'Adres serwera musi zaczynać się od https://';
    return;
  }

  download.hidden = true;
  button.disabled = true;
  buttonLabel.textContent = 'Pracuję…';
  status.textContent = 'Pobieranie pliku i konwersja do MP3. To może chwilę potrwać.';

  try {
    const response = await fetch(base + '/api/convert', {
      method: 'POST',
      body: new FormData(form),
    });
    if (!response.ok) {
      let message = 'Konwersja nie powiodła się.';
      try {
        const data = await response.json();
        message = data.detail || message;
      } catch {}
      throw new Error(message);
    }

    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    download.href = href;
    download.download = 'mp3-wolf.mp3';
    download.hidden = false;
    status.textContent = 'Gotowe. Twój plik MP3 jest przygotowany.';
  } catch (error) {
    status.textContent = error.message || 'Błąd połączenia z serwerem. Sprawdź adres i spróbuj ponownie.';
  } finally {
    button.disabled = false;
    updateRoute();
  }
});

const sharedParams = new URLSearchParams(window.location.search);
const sharedFromWeb = [sharedParams.get('url'), sharedParams.get('text')].filter(Boolean).join('\n');
if (sharedFromWeb) handleSharedText(sharedFromWeb);

if (Capacitor.getPlatform() === 'android') {
  CapacitorShareTarget.addListener('shareReceived', event => {
    const text = [event.title, ...(event.texts || [])].filter(Boolean).join('\n');
    handleSharedText(text);
  }).catch(error => {
    console.warn('MP3 Wolf share target could not start', error);
  });
}
