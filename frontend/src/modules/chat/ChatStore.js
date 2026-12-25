import { makeAutoObservable } from 'mobx';
import i18n from '../../i18n';

// The backend rejects more than this (backend/src/routes/public/chat.js).
export const MAX_MESSAGE_LENGTH = 300;
const MAX_SENT_MESSAGES = 10;

/** What to tell the user about a failed request (see postChat in shared/api.js); the server's own message is in English. */
function errorText({ status, retryAfter }) {
  if (status === 503) return i18n.t('chat.error.unavailable');
  if (status !== 429 || !retryAfter) return i18n.t('chat.error.failed');
  const [wait, range] = retryAfter < 60 ? [retryAfter, 'second']
    : retryAfter < 3600 ? [Math.ceil(retryAfter / 60), 'minute'] : [Math.ceil(retryAfter / 3600), 'hour'];
  return i18n.t('chat.error.tooMany', { wait, formatParams: { wait: { range } } });
}

/**
 * An AI chat: one conversation, kept until the page is reloaded or it is cleared. The user app has two, each with its own agent on
 * the backend: `rootStore.chat` finds stores, `rootStore.itemChat` finds things in the store whose floor plan is shown.
 */
export default class ChatStore {
  isOpen = false;
  /** A reply also has what the UI can show of it: `filter` (see askChat) or `findings` (see askItemChat).
   * @type {{ id: number, role: 'user'|'assistant', content: string, filter?: object|null, findings?: object[] }[]} */
  messages = [];
  draft = '';
  sending = false;
  error = null;
  nextId = 1;
  ctrl = null;

  /**
   * @param {(messages: object[], signal: AbortSignal) => Promise<{ message: string }>} ask gets the next reply
   * @param {import('./SpeechStore.js').default} speech reads the replies aloud
   * @param {'bar'|'shimi'} character who answers, for the voice
   */
  constructor(ask, speech, character) {
    this.ask = ask;
    this.speech = speech;
    this.character = character;
    makeAutoObservable(this, { ask: false, speech: false, character: false, ctrl: false, nextId: false }, { autoBind: true });
  }

  get canSend() {
    return !this.sending && this.draft.trim() !== '';
  }

  open() { this.isOpen = true; }

  close() { this.isOpen = false; }

  setDraft(text) { this.draft = text.slice(0, MAX_MESSAGE_LENGTH); }

  send() {
    if (!this.canSend) return;
    this.messages.push({ id: this.nextId++, role: 'user', content: this.draft.trim() });
    this.draft = '';
    this.reply();
  }

  /** Ask again after a failure. */
  retry() {
    if (!this.sending) this.reply();
  }

  /** Stop waiting for the reply. */
  stop() {
    this.ctrl?.abort();
    this.ctrl = null;
    this.sending = false;
  }

  /** Start a new conversation. */
  clear() {
    this.stop();
    this.messages = [];
    this.error = null;
  }

  /** Forget everything, as on a new page. */
  reset() {
    this.clear();
    this.draft = '';
    this.close();
  }

  *reply() {
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    this.sending = true;
    this.error = null;
    this.speech.onAsk();
    const sent = this.messages.slice(-MAX_SENT_MESSAGES).map(({ role, content }) => ({ role, content }));
    if (sent[0].role === 'assistant') sent.shift(); // some models want the user first
    try {
      const { message, ...found } = yield this.ask(sent, ctrl.signal);
      if (ctrl.signal.aborted) return;
      this.messages.push({ id: this.nextId++, role: 'assistant', content: message, ...found });
      if (this.isOpen) this.speech.onReply(this.messages.at(-1), this.character);
    } catch (e) {
      if (ctrl.signal.aborted) return;
      console.error('AI chat error:', e);
      this.error = errorText(e);
    }
    if (this.ctrl === ctrl) this.stop();
  }
}
