import { useRootStore } from '../../../state/RootStoreContext.js';

export { default as FloorEditorStore } from './FloorEditorStore.js';

/** The floor editor's store (`rootStore.floorEditor`); use it in components wrapped in `observer`. */
export function useFloorEditorStore() {
  return useRootStore().floorEditor;
}
