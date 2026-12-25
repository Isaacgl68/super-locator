import '@fontsource-variable/assistant'
import '@fontsource/karantina/700.css'
import i18n, { initI18n } from '../../i18n'
import { dataLang } from '../../shared/dataLang.js'
import renderApp from '../../shared/renderApp.jsx'
import { userTheme } from '../../shared/userTheme.js'
import UserRootStore from '../../state/UserRootStore.js'
import { RootStoreContext } from '../../state/RootStoreContext.js'
import UserApp from './UserApp.jsx'

initI18n(dataLang)
document.title = i18n.t('app.title')

const rootStore = new UserRootStore()
rootStore.navigation.start()
rootStore.speech.load()
if (import.meta.env.DEV) window.rootStore = rootStore // for debugging in the browser console

renderApp(
  <RootStoreContext.Provider value={rootStore}>
    <UserApp />
  </RootStoreContext.Provider>,
  userTheme,
)
