import { observer } from 'mobx-react'
import AppHeader from '../../shared/AppHeader.jsx'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'
import { useRootStore } from '../../state/RootStoreContext.js'
import NavRail from './NavRail.jsx'
import { StoresPage } from '../../modules/stores'
import { ChainsPage } from '../../modules/chains'
import { CategoriesPage } from '../../modules/categories'
import { FloorEditor, FloorSelect } from '../../modules/floorEditor'

/**
 * Admin app; entry module: stores. The shown module comes from the URL (`rootStore.navigation`).
 * One left bar per screen: the nav rail (Stores, Chains, Categories) on the list pages, the floor
 * editor's own toolbar in the floor editor (back = header arrow).
 */
const AdminApp = observer(function AdminApp() {
  const { navigation } = useRootStore()
  const { view } = navigation
  const inFloorEditor = view.module === 'floorEditor'

  let title = 'Super Admin'
  let content
  if (inFloorEditor) {
    title = `Super Admin · Store #${view.storeId} floor plan`
    content = <FloorEditor storeId={view.storeId} />
  } else if (view.module === 'chains') {
    content = <ChainsPage />
  } else if (view.module === 'categories') {
    content = <CategoriesPage />
  } else {
    content = <StoresPage />
  }

  return (
    <div className="app-root">
      <AppHeader
        title={title}
        onBack={inFloorEditor ? () => navigation.go({}) : undefined}
        confirmLeave={navigation.confirmLeave}
      >
        {inFloorEditor && <FloorSelect />}
      </AppHeader>
      <div className="app-body">
        {!inFloorEditor && <NavRail selected={view.section} onSelect={navigation.goToSection} />}
        {content}
      </div>
      <DemoDisclaimer />
    </div>
  )
})

export default AdminApp
