import { useEffect } from 'react'
import { observer } from 'mobx-react'
import './FloorEditor.scss'
import { MainPanel, PropertiesPanel, ToolbarPanel } from './layout'
import { useFloorEditorStore } from './model'

/** Admin floor plan editor for one store (toolbar, canvas, properties). */
const FloorEditor = observer(function FloorEditor({ storeId }) {
  const store = useFloorEditorStore()

  useEffect(() => {
    const ctrl = new AbortController()
    // All the store's floors (for the header's FloorSelect), showing the first one, + the item types.
    store.open(storeId, ctrl.signal)
      .catch((error) => { if (!ctrl.signal.aborted) console.error('API error:', error) })
    return () => ctrl.abort()
  }, [store, storeId])

  return (
    <div className="floor-editor">
      <ToolbarPanel />
      <MainPanel />
      <PropertiesPanel />
    </div>
  )
})

export default FloorEditor
