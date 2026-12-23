import { customIndex, selectedTrack, uploadedSong } from '@/lib/houseMusic';
import { asset } from '@/lib/cabinAssets';
import { carols, glassChime } from '@/lib/recordings';

// Reuse the element unlocked by the play gesture, including after a track change.
export class CozySoundscape {
  private readonly player = new Audio();
  private chime?: HTMLAudioElement;
  private current?: string;
  private enabled = true;
  private readonly events = new AbortController();
  private requested = false;
  private sequence = 0;

  constructor(private readonly playing: (state: boolean) => void) {
    this.player.preload = 'none';
    this.player.loop = true;
    this.player.volume = .64;
    this.player.onplaying = () => this.playing(!this.player.paused);
    this.player.onpause = () => {
      if (this.player.paused && !this.requested) this.playing(false);
    };
    const options = { capture: true, signal: this.events.signal };
    for (const event of ['pointerdown', 'touchend', 'keydown', 'click']) {
      document.addEventListener(event, this.resume, options);
    }
    document.addEventListener('visibilitychange', this.resume, options);
    window.addEventListener('pageshow', this.resume, options);
  }

  // A blocked first play is retried inside the next user activation. Manual pause
  // disarms every automatic retry, including focus and page restoration.
  resume = () => {
    if (this.enabled && this.player.paused && !this.requested && !document.hidden) {
      void this.play(selectedTrack(), false).catch(() => {});
    }
  };

  async play(index: number, toggle: boolean) {
    const source = index === customIndex ? uploadedSong()?.data : asset(carols[index].file);
    if (!source) throw new Error('请选择音乐');
    if (toggle && source === this.current && (this.requested || !this.player.paused)) {
      this.pause();
      return;
    }
    const request = ++this.sequence;
    this.enabled = true;
    this.requested = true;
    if (source !== this.current || this.player.error) {
      this.playing(false);
      this.player.src = source;
      this.current = source;
    }
    try {
      await this.player.play();
    } catch (error) {
      if (request === this.sequence) {
        this.playing(false);
        throw error;
      }
    } finally {
      if (request === this.sequence) this.requested = false;
    }
  }

  touchGlass() {
    if (this.player.paused || document.hidden) return;
    const chime = this.chime ??= new Audio(asset(glassChime));
    chime.volume = .16;
    chime.currentTime = 0;
    void chime.play().catch(() => {});
  }

  pause() {
    this.enabled = false;
    this.sequence++;
    this.requested = false;
    this.player.pause();
    this.chime?.pause();
    this.playing(false);
  }

  stop() {
    this.events.abort();
    this.player.onplaying = this.player.onpause = null;
    this.pause();
    this.player.removeAttribute('src');
    this.player.load();
  }
}
