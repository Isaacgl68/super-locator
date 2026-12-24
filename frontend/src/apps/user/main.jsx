import renderApp from '../../shared/renderApp.jsx'
import UserRootStore from '../../state/UserRootStore.js'
import { RootStoreContext } from '../../state/RootStoreContext.js'
import UserApp from './UserApp.jsx'

const rootStore = new UserRootStore()
rootStore.navigation.start()
if (import.meta.env.DEV) window.rootStore = rootStore // for debugging in the browser console

renderApp(
  <RootStoreContext.Provider value={rootStore}>
    <UserApp />
  </RootStoreContext.Provider>,
)
