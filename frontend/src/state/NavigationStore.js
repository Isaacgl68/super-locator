import { makeAutoObservable } from 'mobx';

// The admin view is kept in the query string so reload and back/forward work:
//   /admin/                 stores list (entry point)
//   /admin/?view=chains     chains list
//   /admin/?view=categories item categories (of one store type)
//   /admin/?storeId=1000    that store's floor editor (under Stores)
function readView() {
  const params = new URLSearchParams(window.location.search);
  const storeId = params.get('storeId');
  if (storeId) return { module: 'floorEditor', section: 'stores', storeId };
  const view = params.get('view');
  if (view === 'chains' || view === 'categories') return { module: view, section: view };
  return { module: 'stores', section: 'stores' };
}

/** Query params of each nav rail section. */
export const SECTION_PARAMS = { stores: {}, chains: { view: 'chains' }, categories: { view: 'categories' } };

/** Admin navigation: which module is shown, from the URL (no router library). */
export default class NavigationStore {
  /** { module: 'stores'|'chains'|'categories'|'floorEditor', section: nav rail id, storeId? } */
  view = readView();

  constructor(root) {
    this.root = root;
    makeAutoObservable(this, { root: false }, { autoBind: true });
  }

  /** Follow back/forward; returns the function that stops it. */
  start() {
    window.addEventListener('popstate', this.sync);
    return () => window.removeEventListener('popstate', this.sync);
  }

  sync() {
    this.view = readView();
  }

  /** False = stay: the floor editor has unsaved changes and the user doesn't want to lose them. */
  confirmLeave() {
    return this.view.module !== 'floorEditor' || !this.root.floorEditor.isDirty
      || window.confirm('Discard unsaved floor plan changes?');
  }

  /** Go to a view (query params); leaving the floor editor with unsaved changes asks first. */
  go(params) {
    if (!this.confirmLeave()) return;
    const search = new URLSearchParams(params).toString();
    window.history.pushState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
    this.sync();
  }

  goToSection(section) {
    this.go(SECTION_PARAMS[section]);
  }

  openFloorEditor(storeId) {
    this.go({ storeId });
  }
}
