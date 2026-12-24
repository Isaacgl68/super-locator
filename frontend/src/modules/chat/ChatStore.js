import { makeAutoObservable } from 'mobx';
import { askChat } from '../../shared/api.js';

// The backend rejects more than this (backend/src/routes/public/chat.js).
export const MAX_MESSAGE_LENGTH = 300;
const MAX_SENT_MESSAGES = 10;

/** The AI chat: one conversation, kept until the page is reloaded or it is cleared. */
export default class ChatStore {
  isOpen = false;
  /** `filter`: the store search a reply is about (see askChat), or null.
   * @type {{ id: number, role: 'user'|'assistant', content: string, filter?: object|null }[]} */
  messages = [];
  draft = '';
  sending = false;
  error = null;
  nextId = 1;
  ctrl = null;

  constructor(root) {
    this.root = root;
    makeAutoObservable(this, { root: false, ctrl: false, nextId: false }, { autoBind: true });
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

  *reply() {
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    this.sending = true;
    this.error = null;
    const sent = this.messages.slice(-MAX_SENT_MESSAGES).map(({ role, content }) => ({ role, content }));
    if (sent[0].role === 'assistant') sent.shift(); // some models want the user first
    try {
      const { message, filter } = yield askChat(sent, ctrl.signal);
      if (ctrl.signal.aborted) return;
      this.messages.push({ id: this.nextId++, role: 'assistant', content: message, filter });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      this.error = e.message;
    }
    if (this.ctrl === ctrl) this.stop();
  }

  /** List the stores of a reply's filter in the store finder; the panel closes, as it covers part of the page. */
  showStores(filter) {
    this.root.storeFinder.apply(filter);
    this.close();
  }
}
