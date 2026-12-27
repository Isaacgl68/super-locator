import { observer } from 'mobx-react'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'
import { useRootStore } from '../../state/RootStoreContext.js'
import EditorHeader from './EditorHeader.jsx'
import NavRail from './NavRail.jsx'
import { StoresPage } from '../../modules/stores'
import { ChainsPage } from '../../modules/chains'
import { CategoriesPage } from '../../modules/categories'
import { FloorEditor } from '../../modules/floorEditor'

const LIST_PAGES = { stores: StoresPage, chains: ChainsPage, categories: CategoriesPage }

/**
 * Admin app; entry module: stores. The shown module comes from the URL (`rootStore.navigation`).
 * One left bar per screen: the sidebar (Stores, Chains, Categories) on the list pages, the floor
 * editor's own toolbar under a top bar in the floor editor.
 */
const AdminApp = observer(function AdminApp() {
  const { navigation } = useRootStore()
  const { view } = navigation

  if (view.module === 'floorEditor') {
    return (
      <div className="app-root">
        <EditorHeader storeId={view.storeId} />
        <div className="app-body"><FloorEditor storeId={view.storeId} /></div>
        <DemoDisclaimer />
      </div>
    )
  }

  const Page = LIST_PAGES[view.module] ?? StoresPage
  return (
    <div className="app-root">
      <div className="app-body">
        <NavRail selected={view.section} onSelect={navigation.goToSection} />
        <div className="app-main">
          <Page />
          <DemoDisclaimer />
        </div>
      </div>
    </div>
  )
})

export default AdminApp
