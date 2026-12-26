import { makeAutoObservable, observable } from 'mobx';
import i18n from '../../i18n';
import { getSpeechMode, speak } from '../../shared/api.js';
import PcmPlayer from './PcmPlayer.js';

const SAMPLE_RATE = 44100; // of the main voice, so it is played as it is

/** Each character's own voice; the backend's agents speak of themselves in the same gender. */
const VOICES = { bar: 'female', shimi: 'male' };

const MUTED_KEY = 'super.chatMuted';

function readMuted() {
  try {
    return window.localStorage.getItem(MUTED_KEY) === 'true';
  } catch {
    return false; // storage is blocked
  }
}

/** Reads replies of the AI chats aloud, one at a time. `rootStore.speech`, shared by both chats. */
export default class SpeechStore {
  /** What the server offers (see getSpeechMode); 'off' until it answers: no buttons. @type {'off'|'on'|'full'} */
  mode = 'off';
  /** The user silenced both chats: no speech is requested from the server. Kept in localStorage. */
  muted = readMuted();
  /** The message being read or prepared, or null. */
  message = null;
  loading = false;
  /** @type {{ message: object, text: string }|null} */
  error = null;
  ctrl = null;
  context = null;
  player = null;
  /** message -> { rate, chunks }: hearing a reply again costs nothing. */
  recordings = new WeakMap();

  constructor() {
    makeAutoObservable(this, {
      message: observable.ref, error: observable.ref, ctrl: false, context: false, player: false, recordings: false,
    }, { autoBind: true });
  }

  get canPlay() {
    return this.mode !== 'off' && !this.muted;
  }

  toggleMuted() {
    this.muted = !this.muted;
    if (this.muted) this.stop();
    else if (this.mode === 'full') this.unlock(); // a reply may be on its way
    try {
      window.localStorage.setItem(MUTED_KEY, this.muted);
    } catch {
      // storage is blocked: kept until the page is reloaded
    }
  }

  *load() {
    try {
      this.mode = yield getSpeechMode();
    } catch (e) {
      console.error('Text to speech is off:', e);
    }
  }

  /** A reply was asked for: silence the one before it. Called during the user's click, as unlock() needs. */
  onAsk() {
    if (this.mode !== 'full' || this.muted) return;
    this.stop();
    this.unlock();
  }

  /** A reply arrived. */
  onReply(message, character) {
    if (this.mode === 'full') this.play(message, character);
  }

  /** Browsers let a page make sound only if it was started during a click or a key press. */
  unlock() {
    this.context ??= new AudioContext({ sampleRate: SAMPLE_RATE });
    this.context.resume();
  }

  stop() {
    this.ctrl?.abort();
    this.ctrl = null;
    this.player?.stop();
    this.player = null;
    this.message = null;
    this.loading = false;
    this.error = null;
  }

  /** Read a message aloud in the character's voice, instead of the one being read. It is heard from its first chunk on. */
  *play(message, character) {
    if (!this.canPlay) return;
    this.stop();
    this.unlock();
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    this.message = message;
    this.loading = true;
    try {
      const recording = this.recordings.get(message);
      if (recording) {
        this.player = new PcmPlayer(this.context, recording.rate);
        recording.chunks.forEach((chunk) => this.player.push(chunk));
      } else {
        const chunks = [];
        const { rate, reader } = yield speak(message.content, VOICES[character], ctrl.signal);
        if (ctrl.signal.aborted) return;
        this.player = new PcmPlayer(this.context, rate);
        for (;;) {
          const { done, value } = yield reader.read();
          if (ctrl.signal.aborted) return;
          if (done) break;
          chunks.push(value);
          this.player.push(value);
          this.loading = false;
        }
        this.recordings.set(message, { rate, chunks });
      }
      this.loading = false;
      this.player.finish(this.stop);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      console.error('Text to speech error:', e);
      this.stop();
      if (e.status === 503) this.mode = 'off'; // the key stopped working
      this.error = { message, text: i18n.t(e.status === 429 ? 'chat.speech.tooMany' : 'chat.speech.failed') };
    }
  }
}
