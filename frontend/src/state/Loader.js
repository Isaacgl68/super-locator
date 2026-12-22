import { makeObservable, observable, runInAction } from 'mobx';

/**
 * Observable result of an async fetch: `data` (null until the first success), `error` (message or null),
 * `loading`. `load()` runs the fetch again; the latest call wins (an older one still running is aborted),
 * and the old data stays shown while it runs. It never throws: a failure is kept in `error`.
 */
export default class Loader {
  data = null;
  error = null;
  loading = false;
  ctrl = null;

  /** @param {(signal: AbortSignal) => Promise<any>} fetch */
  constructor(fetch) {
    this.fetch = fetch;
    makeObservable(this, { data: observable.ref, error: observable, loading: observable });
  }

  /** Drop the data (and a fetch still running). */
  reset() {
    this.ctrl?.abort();
    this.ctrl = null;
    runInAction(() => { this.data = null; this.error = null; this.loading = false; });
  }

  async load() {
    this.ctrl?.abort();
    const ctrl = new AbortController();
    this.ctrl = ctrl;
    runInAction(() => { this.loading = true; });
    try {
      const data = await this.fetch(ctrl.signal);
      if (!ctrl.signal.aborted) runInAction(() => { this.data = data; this.error = null; });
    } catch (e) {
      if (!ctrl.signal.aborted) runInAction(() => { this.error = e.message; });
    } finally {
      if (this.ctrl === ctrl) {
        this.ctrl = null;
        runInAction(() => { this.loading = false; });
      }
    }
  }
}
