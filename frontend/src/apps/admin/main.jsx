import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-sans-hebrew/hebrew-400.css'
import '@fontsource/ibm-plex-sans-hebrew/hebrew-600.css'
import { initI18n } from '../../i18n'
import { adminTheme } from '../../shared/adminTheme.js'
import renderApp from '../../shared/renderApp.jsx'
import RootStore from '../../state/RootStore.js'
import { RootStoreContext } from '../../state/RootStoreContext.js'
import AdminApp from './AdminApp.jsx'

initI18n('en') // only the data changes with the flags; needed by the parts shared with the user app

// The one global store of the admin app, with a sub-store per module.
const rootStore = new RootStore()
rootStore.navigation.start() // follow back/forward
if (import.meta.env.DEV) window.rootStore = rootStore // for debugging in the browser console

renderApp(
  <RootStoreContext.Provider value={rootStore}>
    <AdminApp />
  </RootStoreContext.Provider>,
  adminTheme,
)
