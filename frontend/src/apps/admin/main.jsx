import renderApp from '../../shared/renderApp.jsx'
import RootStore from '../../state/RootStore.js'
import { RootStoreContext } from '../../state/RootStoreContext.js'
import AdminApp from './AdminApp.jsx'

// The one global store of the admin app, with a sub-store per module.
const rootStore = new RootStore()
rootStore.navigation.start() // follow back/forward
if (import.meta.env.DEV) window.rootStore = rootStore // for debugging in the browser console

renderApp(
  <RootStoreContext.Provider value={rootStore}>
    <AdminApp />
  </RootStoreContext.Provider>,
)
