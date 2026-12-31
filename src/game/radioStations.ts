export interface RadioStation {
  id: string;
  name: string;
  genre: string;
  streamUrl: string;
  accent: string;
}

/**
 * Verified 200 OK 24/7 HTTPS online radio streams across diverse street-racing genres.
 */
export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'nightride-synthwave',
    name: 'Nightride FM',
    genre: 'Synthwave',
    streamUrl: 'https://stream.nightride.fm/nightride.mp3',
    accent: '#f472b6',
  },
  {
    id: 'chillsynth-fm',
    name: 'Chillsynth FM',
    genre: 'Retrowave',
    streamUrl: 'https://stream.nightride.fm/chillsynth.mp3',
    accent: '#38bdf8',
  },
  {
    id: 'ebsm-electro',
    name: 'EBSM Club',
    genre: 'Eletrônica / Bass',
    streamUrl: 'https://stream.nightride.fm/ebsm.mp3',
    accent: '#a855f7',
  },
  {
    id: 'fip-rock',
    name: 'FIP Rock',
    genre: 'Rock',
    streamUrl: 'https://icecast.radiofrance.fr/fiprock-midfi.mp3',
    accent: '#ff7a18',
  },
  {
    id: 'fip-electro',
    name: 'FIP Electro',
    genre: 'House / Electro',
    streamUrl: 'https://icecast.radiofrance.fr/fipelectro-midfi.mp3',
    accent: '#eab308',
  },
  {
    id: 'fip-groove',
    name: 'FIP Groove',
    genre: 'Groove / Hip-Hop',
    streamUrl: 'https://icecast.radiofrance.fr/fipgroove-midfi.mp3',
    accent: '#2dd4bf',
  },
];

type RadioListener = (state: {
  isPlaying: boolean;
  isLoading: boolean;
  stationIndex: number;
  volume: number;
  error: string | null;
}) => void;

const RADIO_AUDIO_ID = 'veloster-online-radio-audio';

class OnlineRadioController {
  private audio: HTMLAudioElement | null = null;
  private isPlaying = false;
  private isLoading = false;
  private stationIndex = 0;
  private volume = 0.5;
  private error: string | null = null;
  private listeners = new Set<RadioListener>();
  private unlockCleanup: (() => void) | null = null;
  private requestSeq = 0;

  private clearUnlock(): void {
    if (this.unlockCleanup) {
      this.unlockCleanup();
      this.unlockCleanup = null;
    }
  }

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;

    // Stop and remove any previous radio audio elements left over by HMR or fast reloads
    const stale = document.querySelectorAll<HTMLAudioElement>(`#${RADIO_AUDIO_ID}`);
    stale.forEach((node) => {
      node.pause();
      node.removeAttribute('src');
      node.load();
      node.remove();
    });

    const el = document.createElement('audio');
    el.id = RADIO_AUDIO_ID;
    el.preload = 'none';
    el.setAttribute('playsinline', 'true');
    el.style.display = 'none';
    el.volume = this.volume;
    document.body.appendChild(el);

    el.addEventListener('playing', () => {
      this.isLoading = false;
      this.isPlaying = true;
      this.error = null;
      this.emit();
    });

    el.addEventListener('pause', () => {
      // Only mark paused if we aren't actively loading a newly selected station
      if (!this.isLoading) {
        this.isPlaying = false;
        this.emit();
      }
    });

    el.addEventListener('error', () => {
      // Ignore intentional empty-src resets when stopping/switching stations
      if (!el.getAttribute('src')) return;
      this.isLoading = false;
      this.isPlaying = false;
      this.error = 'Toque p/ tentar';
      this.emit();
    });

    this.audio = el;
    return el;
  }

  private stopCurrentStream(audio: HTMLAudioElement): void {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  private emit(): void {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      stationIndex: this.stationIndex,
      volume: this.volume,
      error: this.error,
    };
  }

  subscribe(fn: RadioListener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  playStation(index: number, autoRetryOnGesture = false): void {
    this.clearUnlock();
    const seq = ++this.requestSeq;
    const safeIdx =
      ((index % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
    this.stationIndex = safeIdx;
    this.error = null;
    this.isLoading = true;
    this.isPlaying = false;

    const audio = this.ensureAudio();
    // Force-close the previous station's HTTP audio stream before tuning the new one
    this.stopCurrentStream(audio);

    audio.src = RADIO_STATIONS[safeIdx].streamUrl;
    audio.volume = this.volume;
    audio.load();
    this.emit();

    const playPromise = audio.play();
    if (playPromise) {
      playPromise
        .then(() => {
          if (seq !== this.requestSeq) return;
          this.isPlaying = true;
          this.isLoading = false;
          this.emit();
        })
        .catch(() => {
          if (seq !== this.requestSeq) return;
          this.isLoading = false;
          this.isPlaying = false;
          this.emit();

          if (autoRetryOnGesture) {
            const onUnlock = (e: Event) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('[data-radio-widget]')) {
                this.clearUnlock();
                return;
              }
              this.clearUnlock();
              if (!this.isPlaying && !this.isLoading) {
                this.playStation(this.stationIndex, false);
              }
            };
            window.addEventListener('click', onUnlock, true);
            window.addEventListener('keydown', onUnlock, true);
            this.unlockCleanup = () => {
              window.removeEventListener('click', onUnlock, true);
              window.removeEventListener('keydown', onUnlock, true);
            };
          }
        });
    }
  }

  toggle(): void {
    this.clearUnlock();
    this.requestSeq++;
    if (this.isPlaying || this.isLoading) {
      this.isPlaying = false;
      this.isLoading = false;
      if (this.audio) this.stopCurrentStream(this.audio);
      this.emit();
    } else {
      this.playStation(this.stationIndex, false);
    }
  }

  next(): void {
    this.playStation(this.stationIndex + 1, false);
  }

  prev(): void {
    this.playStation(this.stationIndex - 1, false);
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audio) this.audio.volume = this.volume;
    this.emit();
  }
}

export const radioPlayer = new OnlineRadioController();
