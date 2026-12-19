import { createContext, useContext } from 'react';

/** Holds the RootStore; the app's main.jsx provides it around the app. */
export const RootStoreContext = createContext(null);

/** The RootStore (read it in components wrapped in `observer`). */
export function useRootStore() {
  const root = useContext(RootStoreContext);
  if (!root) throw new Error('useRootStore: no RootStoreContext.Provider above this component');
  return root;
}
