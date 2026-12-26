import { observer } from 'mobx-react'
import { Select, makeStyles, tokens } from '@fluentui/react-components'
import { useTranslation } from 'react-i18next';
import { useFloorEditorStore } from '../model';

const PHONE = '@media (max-width: 640px)' // the header has little room there

const useStyles = makeStyles({
  field: { display: 'flex', alignItems: 'center' },
  root: { minWidth: '160px', [PHONE]: { minWidth: 0, width: '88px' } },
  label: {
    color: 'inherit',
    marginInlineEnd: tokens.spacingHorizontalS,
    // Only for screen readers
    [PHONE]: { position: 'absolute', width: '1px', height: '1px', margin: 0, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  },
})

/**
 * The store's floors, for the app header while the floor editor is open.
 * The demo has one floor per store, so this mostly shows its name; picking
 * another floor loads it (asking first if there are unsaved changes).
 */
const FloorSelect = observer(function FloorSelect() {
  const store = useFloorEditorStore();
  const styles = useStyles()
  const { t } = useTranslation();
  const options = store.floorOptions
  if (!options.length) return null

  const onChange = (e, data) => {
    if (data.value === store.floorData?.id) return
    if (store.isDirty && !window.confirm('Discard unsaved floor plan changes?')) return
    store.loadStoreFloor(store.storeId, data.value)
      .catch((error) => console.error('API error:', error))
  }

  return (
    <label className={styles.field}>
      <span className={styles.label}>{t('floorView.floor')}</span>
      <Select
        className={styles.root}
        size="small"
        value={store.floorData?.id ?? ''}
        onChange={onChange}
        disabled={store.saving}
      >
        {options.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
      </Select>
    </label>
  )
})

export default FloorSelect
