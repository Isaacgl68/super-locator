import { makeAutoObservable } from 'mobx';

const readParam = (name) => new URLSearchParams(window.location.search).get(name) || null;

/**
 * End user app navigation, from the URL so reload and back/forward work (no router library):
 *   /                 store finder
 *   /?storeId=1000    that store's floor plan
 *   /?view=game       the mini game
 */
export default class UserNavigationStore {
  /** The store whose floor plan is shown; null = the store finder. */
  storeId = readParam('storeId');
  /** 'game' = the mini game (when there is no `storeId`). */
  view = readParam('view');

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  /** Follow back/forward; returns the function that stops it. */
  start() {
    window.addEventListener('popstate', this.sync);
    return () => window.removeEventListener('popstate', this.sync);
  }

  sync() {
    this.storeId = readParam('storeId');
    this.view = readParam('view');
  }

  go(params) {
    const search = new URLSearchParams(params).toString();
    window.history.pushState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
    this.sync();
  }

  openFloorPlan(storeId) { this.go({ storeId }); }
  openStoreFinder() { this.go({}); }
  openGame() { this.go({ view: 'game' }); }
}
