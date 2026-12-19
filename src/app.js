import { RadioPlayer, prepareStation, readPreferences, savePreferences, hideVolumeControl } from './radio.js';
import { installScrollbar } from './scrollbar.js';
import { installLandscape } from './landscape.js';

const element = id => document.getElementById(id);
const audio = element('radio-audio');
let storage;
try { storage = window.localStorage; } catch { /* Storage can be blocked by browser settings. */ }
const preferences = readPreferences(storage);
const adjustableVolume = !hideVolumeControl(navigator);
if (adjustableVolume) audio.volume = preferences.volume;
audio.muted = preferences.muted;
const cards = new Map();
// The document stays at the site root. Resolve local data and images alongside
// this module, including when a build is hosted in a subdirectory.
const appRoot = new URL('../', import.meta.url);
const fallbackArt = new URL('./assets/favicon.svg', appRoot).href;

function setArtwork(image, url) {
  const source = url ? new URL(url, appRoot).href : fallbackArt;
  // A failed cover should stay on the neutral mark across volume/state changes.
  if (image.dataset.cover === source) return;
  image.dataset.cover = source;
  image.onerror = () => {
    image.onerror = null;
    image.src = fallbackArt;
  };
  image.src = source;
}

let lastMetadata = '';
let lastSaved = '';
const player = new RadioPlayer(audio, { onChange: render, onProgress: renderProgress });

const compactPlayer = window.matchMedia('(max-width: 1000px)');
const volumeControl = element('volume-control');
const volumeToggle = element('volume-toggle');
const volumePanel = element('volume-panel');
volumeControl.hidden = !adjustableVolume;
element('volume').disabled = !adjustableVolume;

function setVolumePanelOpen(open, restoreFocus = false) {
  const expanded = adjustableVolume && compactPlayer.matches && open;
  volumePanel.hidden = !adjustableVolume || (compactPlayer.matches && !expanded);
  volumeToggle.setAttribute('aria-expanded', String(expanded));
  if (expanded) element('volume').focus();
  else if (adjustableVolume && restoreFocus) (compactPlayer.matches ? volumeToggle : element('volume')).focus();
}

volumeToggle.addEventListener('click', () => {
  setVolumePanelOpen(volumeToggle.getAttribute('aria-expanded') !== 'true');
});
volumeControl.addEventListener('keydown', event => {
  if (event.key === 'Escape' && volumeToggle.getAttribute('aria-expanded') === 'true') {
    event.preventDefault();
    setVolumePanelOpen(false, true);
  }
});
volumeControl.addEventListener('focusout', event => {
  if (!volumeControl.contains(event.relatedTarget)) setVolumePanelOpen(false);
});
document.addEventListener('pointerdown', event => {
  if (!volumeControl.contains(event.target)) setVolumePanelOpen(false, volumePanel.contains(document.activeElement));
});
compactPlayer.addEventListener('change', () => {
  setVolumePanelOpen(false, volumeControl.contains(document.activeElement));
});
setVolumePanelOpen(false);

function formatTrackTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = String(total % 60).padStart(2, '0');
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${remainder}`
    : `${minutes}:${remainder}`;
}

function currentTrack() {
  return player.state === 'playing' || player.state === 'paused'
    ? player.station?.tracks[player.trackIndex] : null;
}

function renderProgress() {
  const track = currentTrack();
  if (!track) return;
  const audio = player.audio;
  // Use the playlist duration until metadata for the active source is available.
  const duration = player.pendingOffset === null && audio.readyState >= 1 && Number.isFinite(audio.duration) && audio.duration > 0
    ? audio.duration : track.durationSec;
  const position = player.pendingOffset ?? audio.currentTime;
  const elapsed = Number.isFinite(position) ? Math.min(duration, Math.max(0, position)) : 0;
  const time = `${formatTrackTime(elapsed)} / ${formatTrackTime(duration)}`;
  const progress = element('track-progress');
  progress.max = duration || 1;
  progress.value = elapsed;
  progress.setAttribute('aria-valuetext', time);
  element('track-time').textContent = time;
}

function render() {
  const audio = player.audio;
  const station = player.station;
  const muted = audio.muted || audio.volume === 0;
  const playing = player.state === 'playing';
  const state = playing && muted ? 'muted' : player.state;
  const unsupported = player.state === 'unsupported';
  element('player').dataset.state = state;
  element('browser-message').hidden = !unsupported;
  element('chooser-frame').hidden = unsupported;
  const status = {
    idle: 'Choose a station to begin.', ready: 'Ready to play',
    loading: 'Loading…', playing: 'Playing', muted: 'Playing · Muted',
    paused: 'Paused', error: player.error, unsupported: 'Browser not supported',
  }[state];
  // Avoid repeating the live announcement on every step of a volume drag.
  const name = station?.name ?? 'Nothing playing';
  const stationLabel = element('player-station');
  const statusLabel = element('playback-status');
  if (stationLabel.textContent !== name) stationLabel.textContent = name;
  if (statusLabel.textContent !== status) statusLabel.textContent = status;
  const artwork = element('player-art');
  artwork.title = `${name} · ${status}`;
  artwork.hidden = !station;
  if (station) setArtwork(artwork, station.artwork);
  element('play-toggle').disabled = !station || unsupported;
  const action = player.wantsPlayback ? 'Pause' : 'Play';
  element('play-toggle').setAttribute('aria-label', `${action}${station ? ` ${station.name}` : ''}`);
  element('play-toggle').title = action;
  element('play-label').textContent = action;
  element('play-icon').toggleAttribute('hidden', player.wantsPlayback);
  element('pause-icon').toggleAttribute('hidden', !player.wantsPlayback);
  element('mute-toggle').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  element('mute-toggle').title = muted ? 'Unmute' : 'Mute';
  element('mute-toggle').setAttribute('aria-pressed', String(muted));
  element('mute-label').textContent = muted ? 'Unmute' : 'Mute';
  element('sound-waves').toggleAttribute('hidden', muted);
  element('sound-cross').toggleAttribute('hidden', !muted);
  if (adjustableVolume) {
    const level = Math.round(audio.volume * 100);
    element('volume').value = String(level);
    element('volume-value').value = `${level}%`;
    element('volume').style.setProperty('--volume', `${level}%`);
  }

  const track = currentTrack();
  const metadata = [track?.artist, track?.title].filter(Boolean).join(' – ');
  element('track-playback').hidden = !track;
  element('track-info').hidden = !metadata;
  element('track-info').textContent = metadata;
  element('track-info').title = metadata;
  renderProgress();
  const cardStatus = {
    playing: 'On air', muted: 'Muted', loading: 'Loading…', paused: 'Paused', ready: 'Selected', error: 'Unavailable',
  }[state];
  for (const [id, card] of cards) {
    const current = station?.id === id;
    card.dataset.state = current ? state : 'available';
    card.setAttribute('aria-disabled', String(current && (playing || state === 'loading')));
    const stationState = card.querySelector('.station-state');
    stationState.textContent = current ? cardStatus ?? '' : '';
    stationState.hidden = !stationState.textContent;
  }
  document.title = station && playing ? `${station.name} — Codeflow FM` : 'Codeflow FM — Background radio';
  const saved = { stationId: station?.id ?? preferences.stationId, volume: adjustableVolume ? audio.volume : preferences.volume, muted: audio.muted };
  const serialized = JSON.stringify(saved);
  if (serialized !== lastSaved) { savePreferences(storage, saved); lastSaved = serialized; }

  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = playing ? 'playing' : station ? 'paused' : 'none';
    const metadataKey = `${station?.id}:${metadata}`;
    if (station && metadataKey !== lastMetadata && 'MediaMetadata' in window) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: track?.title || station.name, artist: track?.artist || 'Codeflow FM', album: station.name });
      lastMetadata = metadataKey;
    }
  }
}

element('play-toggle').addEventListener('click', () => player.toggle());
element('volume').addEventListener('input', event => {
  if (!adjustableVolume) return;
  const audio = player.audio;
  audio.volume = Number(event.target.value) / 100;
  if (audio.volume > 0) audio.muted = false;
  render();
});
element('mute-toggle').addEventListener('click', () => {
  const audio = player.audio;
  if (audio.muted || audio.volume === 0) {
    audio.muted = false;
    if (adjustableVolume && audio.volume === 0) audio.volume = preferences.volume || 0.7;
  } else audio.muted = true;
  render();
});

if ('mediaSession' in navigator) {
  for (const [action, handler] of Object.entries({ play: () => player.tune(), pause: () => player.pause(), stop: () => player.pause() })) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Optional browser support. */ }
  }
}
window.addEventListener('offline', () => {
  if (player.wantsPlayback) player.fail('You are offline. Reconnect, then press Play.');
});

async function readJSON(path) {
  const response = await fetch(new URL(path, appRoot), { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

async function loadStations() {
  try {
    const catalog = await readJSON('./assets/stations.json');
    if (!Array.isArray(catalog.stations) || !catalog.stations.length) throw new Error('Empty catalog');
    const results = await Promise.allSettled(catalog.stations.map(async entry => prepareStation(entry, await readJSON(entry.playlist))));
    const stations = results.filter(result => result.status === 'fulfilled').map(result => result.value);
    if (!stations.length) throw new Error('No playable stations');
    for (const station of stations) {
      if (cards.has(station.id)) continue;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'station-card';
      card.setAttribute('aria-label', `Tune in to ${station.name}`);
      const cover = document.createElement('span');
      cover.className = 'station-cover';
      const artwork = document.createElement('img');
      artwork.className = 'station-art';
      artwork.alt = '';
      artwork.width = 108;
      artwork.height = 108;
      setArtwork(artwork, station.artwork);
      cover.append(artwork);
      const copy = document.createElement('span');
      for (const [className, text] of [
        ['station-name', station.name], ['station-description', station.description ?? 'Continuous music for your work session.'],
        ['station-state', ''],
      ]) {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        span.hidden = className === 'station-state';
        if (span.hidden) {
          span.id = `station-state-${cards.size}`;
          card.setAttribute('aria-describedby', span.id);
        }
        copy.append(span);
      }
      card.append(cover, copy);
      card.addEventListener('click', () => player.tune(station));
      cards.set(station.id, card);
      element('station-grid').append(card);
    }
    const selected = stations.find(station => station.id === preferences.stationId);
    if (selected) player.select(selected);
    element('catalog-message').hidden = results.every(result => result.status === 'fulfilled');
    element('catalog-message').textContent = 'Some stations could not load. Refresh the page to try again.';
    render();
    installLandscape(element('main'), element('station-chooser'), element('station-grid'));
  } catch {
    element('catalog-message').textContent = 'Stations could not load. Refresh the page.';
  }
}

installScrollbar(element('station-chooser'), element('station-grid'), element('chooser-scrollbar'));
render();
if (player.state !== 'unsupported') loadStations();
