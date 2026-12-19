import { useEffect } from 'react'
import { observer } from 'mobx-react'
import './FloorEditor.scss'
import { MainPanel, PropertiesPanel, ToolbarPanel } from './layout'
import Api from '../../shared/api.js'
import store from './model/Store.js'

/** Admin floor plan editor for one store (toolbar, canvas, properties). */
const FloorEditor = observer(function FloorEditor({ storeId }) {
  useEffect(() => {
    const ctrl = new AbortController()
    // All the store's floors (for the header's FloorSelect); shows the first one.
    store.loadStoreFloor(storeId, null, ctrl.signal)
      .catch((error) => { if (!ctrl.signal.aborted) console.error('API error:', error) })
    Api.getFloorItemTypes(ctrl.signal)
      .then((types) => store.setFloorItemTypes(types))
      .catch((error) => { if (!ctrl.signal.aborted) console.error('API error:', error) })
    return () => ctrl.abort()
  }, [storeId])

  return (
    <div className="floor-editor">
      <ToolbarPanel />
      <MainPanel />
      <PropertiesPanel />
    </div>
  )
})

export default FloorEditor
