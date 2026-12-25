import { makeAutoObservable, runInAction } from 'mobx';
import i18n from '../../i18n';
import Loader from '../../state/Loader.js';

const DELAY = 250; // ms after the last key before searching

/**
 * One select of the store finder: the selected option, the text being typed and the options the server
 * found for it. Options are { id, name }.
 */
export default class FilterStore {
  selected = null;
  text = null; // what is being typed; null = not typing, show the selected option
  timer = null;

  /** @param {(q: string, signal?: AbortSignal) => Promise<{ id: string, name: string }[]>} fetchOptions */
  constructor(fetchOptions) {
    this.fetchOptions = fetchOptions;
    this.loader = new Loader((signal) => fetchOptions(this.text?.trim() ?? '', signal));
    makeAutoObservable(this, { fetchOptions: false, loader: false, timer: false }, { autoBind: true });
  }

  get value() { return this.text ?? this.selected?.name ?? ''; }
  get filled() { return Boolean(this.value.trim()); }
  get options() { return this.loader.data ?? []; }

  /** Shown in the list instead of options; null when there are some. */
  get note() {
    if (this.loader.error) return i18n.t('common.couldNotLoad', { error: this.loader.error });
    if (this.options.length) return null;
    return i18n.t(this.loader.loading || !this.loader.data ? 'common.loading' : 'storeFinder.noMatch');
  }

  matchesText(option) {
    return option.name.toLocaleLowerCase().includes(this.text?.trim().toLocaleLowerCase() ?? '');
  }

  /** Load the options for the current text now (the list opens). */
  load() {
    clearTimeout(this.timer);
    return this.loader.load();
  }

  type(text) {
    this.text = text;
    clearTimeout(this.timer);
    this.timer = setTimeout(this.load, DELAY);
  }

  select(option) {
    clearTimeout(this.timer);
    this.selected = option;
    this.text = null;
  }

  /** Select an option from outside the field, together with the other filters: the options loaded for the old ones are dropped. */
  set(option) {
    this.select(option);
    this.loader.reset();
  }

  /**
   * The user left the field with typed text: select the option with exactly that name (any case); if there
   * is none, clear the field.
   */
  async commitText() {
    const { text } = this;
    if (text === null) return;
    const name = text.trim().toLocaleLowerCase();
    let match = null;
    if (name) {
      const options = await this.fetchOptions(text.trim()).catch(() => []);
      match = options.find((o) => o.name.toLocaleLowerCase() === name) ?? null;
    }
    // unless the user picked an option or typed on meanwhile
    if (this.text === text) this.select(match);
  }

  /** Another filter changed: drop its old options, and the selected one if it is no longer among them. */
  async refresh() {
    this.loader.reset();
    const { selected } = this;
    if (!selected) return;
    const options = await this.fetchOptions(selected.name).catch(() => null);
    if (!options || options.some((o) => o.id === selected.id)) return;
    runInAction(() => { if (this.selected === selected) this.selected = null; });
  }
}
