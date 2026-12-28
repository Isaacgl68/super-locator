import MetadataStore from './MetadataStore.js';
import UserNavigationStore from './UserNavigationStore.js';
import { ChatStore, SpeechStore } from '../modules/chat';
import { FloorEditorStore } from '../modules/floorEditor/viewer.js';
import { FloorPlanStore } from '../modules/floorPlan';
import { GameStore } from '../modules/game';
import { StoreFinderStore } from '../modules/storeFinder';
import { WalkStore } from '../modules/walk';
import { askChat, askItemChat } from '../shared/api.js';

/** The end user app's global store: like RootStore (admin), but without the admin modules in its bundle. */
export default class UserRootStore {
  constructor() {
    this.metadata = new MetadataStore(this);
    this.navigation = new UserNavigationStore();
    this.storeFinder = new StoreFinderStore(this);
    this.speech = new SpeechStore();
    this.chat = new ChatStore(askChat, this.speech, 'bar');
    this.itemChat = new ChatStore((messages, signal) => askItemChat(this.floorPlan.storeId, messages, signal), this.speech, 'shimi');
    // The floor editor's canvas, read-only (its components read `rootStore.floorEditor`), and the page around it.
    this.floorEditor = new FloorEditorStore(this, { readOnly: true });
    this.walk = new WalkStore(this);
    this.floorPlan = new FloorPlanStore(this);
    this.game = new GameStore(this);
  }
}
