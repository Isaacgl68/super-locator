import MetadataStore from './MetadataStore.js';
import NavigationStore from './NavigationStore.js';
import { ChainsStore } from '../modules/chains';
import { StoresStore } from '../modules/stores';
import { CategoriesStore } from '../modules/categories';
import { FloorEditorStore } from '../modules/floorEditor';

/**
 * The app's one global MobX store: shared stores plus one sub-store per module. Every sub-store gets
 * the root, so it can reach the others (e.g. `this.root.metadata`). Components get it with
 * `useRootStore()` (state/RootStoreContext.js).
 */
export default class RootStore {
  constructor() {
    // shared
    this.metadata = new MetadataStore(this);
    this.navigation = new NavigationStore(this);
    // modules
    this.chains = new ChainsStore(this);
    this.stores = new StoresStore(this);
    this.categories = new CategoriesStore(this);
    this.floorEditor = new FloorEditorStore(this);
  }
}
