import { useEffect, useState } from 'react'
import AppHeader from '../../shared/AppHeader.jsx'
import NavRail from './NavRail.jsx'
import { StoresPage } from '../../modules/stores'
import { ChainsPage } from '../../modules/chains'
import { CategoriesPage } from '../../modules/categories'
import { FloorEditor, FloorSelect, floorEditorStore } from '../../modules/floorEditor'

// The view is kept in the query string so reload and back/forward work:
//   /admin/                 stores list (entry point)
//   /admin/?view=chains     chains list
//   /admin/?view=categories item categories (of one store type)
//   /admin/?storeId=1000    that store's floor editor (under Stores)
function readView() {
  const params = new URLSearchParams(window.location.search)
  const storeId = params.get('storeId')
  if (storeId) return { module: 'floorEditor', section: 'stores', storeId }
  const view = params.get('view')
  if (view === 'chains' || view === 'categories') return { module: view, section: view }
  return { module: 'stores', section: 'stores' }
}

function navigate(params) {
  const search = new URLSearchParams(params).toString()
  window.history.pushState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

const SECTION_PARAMS = { stores: {}, chains: { view: 'chains' }, categories: { view: 'categories' } }

/**
 * Admin app; entry module: stores. One left bar per screen: the nav rail (Stores, Chains, Categories)
 * on the list pages, the floor editor's own toolbar in the floor editor (back = header arrow).
 */
export default function AdminApp() {
  const [view, setView] = useState(readView)

  useEffect(() => {
    const onPop = () => setView(readView())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Leaving the floor editor drops its unsaved changes: ask first.
  const go = (params) => {
    if (view.module === 'floorEditor' && floorEditorStore.isDirty
      && !window.confirm('Discard unsaved floor plan changes?')) return
    navigate(params)
  }

  let title = 'Super Admin'
  let content
  if (view.module === 'floorEditor') {
    title = `Super Admin · Store #${view.storeId} floor plan`
    content = <FloorEditor storeId={view.storeId} />
  } else if (view.module === 'chains') {
    content = <ChainsPage />
  } else if (view.module === 'categories') {
    content = <CategoriesPage />
  } else {
    content = <StoresPage onOpenFloorEditor={(storeId) => go({ storeId })} />
  }

  return (
    <div className="app-root">
      <AppHeader title={title} onBack={view.module === 'floorEditor' ? () => go({}) : undefined}>
        {view.module === 'floorEditor' && <FloorSelect />}
      </AppHeader>
      <div className="app-body">
        {view.module !== 'floorEditor' && (
          <NavRail selected={view.section} onSelect={(section) => go(SECTION_PARAMS[section])} />
        )}
        {content}
      </div>
    </div>
  )
}
