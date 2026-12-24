import MetadataStore from './MetadataStore.js';
import { ChatStore } from '../modules/chat';
import { StoreFinderStore } from '../modules/storeFinder';

/** The end user app's global store: like RootStore (admin), but without the admin modules in its bundle. */
export default class UserRootStore {
  constructor() {
    this.metadata = new MetadataStore(this);
    this.storeFinder = new StoreFinderStore(this);
    this.chat = new ChatStore(this);
  }
}
