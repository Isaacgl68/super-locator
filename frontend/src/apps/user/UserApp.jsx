import { observer } from 'mobx-react'
import { Link, makeStyles, tokens } from '@fluentui/react-components'
import AppHeader from '../../shared/AppHeader.jsx'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'
import { StoreChat } from '../../modules/chat'
import { FloorSelect } from '../../modules/floorEditor/viewer.js'
import { FloorPlanPage } from '../../modules/floorPlan'
import { StoreFinder } from '../../modules/storeFinder'
import { useRootStore } from '../../state/RootStoreContext.js'

const useStyles = makeStyles({
  // The chat floats over the page, above the bottom bar.
  content: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalXXL,
    padding: tokens.spacingHorizontalXXL,
    paddingBottom: '80px', // room to scroll the end of the page above the chat button
  },
})

/** End user app (default entry point): find a store, then a category or product on its floor plan (`navigation.storeId`). */
const UserApp = observer(function UserApp() {
  const styles = useStyles()
  const { navigation, floorPlan, floorEditor } = useRootStore()
  const { storeId } = navigation
  if (storeId) {
    return (
      <div className="app-root">
        <AppHeader title={floorPlan.storeName ?? 'Floor plan'} onBack={navigation.openStoreFinder}>
          {floorPlan.ready && floorEditor.floors.length > 1 && <FloorSelect />}
        </AppHeader>
        <FloorPlanPage storeId={storeId} />
        <DemoDisclaimer />
      </div>
    )
  }
  return (
    <div className="app-root">
      <AppHeader title="Super" />
      <div className={styles.content}>
        <main className={styles.body}>
          <StoreFinder />
          <Link href="/admin/">Go to the admin app</Link>
        </main>
        <StoreChat />
      </div>
      <DemoDisclaimer />
    </div>
  )
})

export default UserApp
