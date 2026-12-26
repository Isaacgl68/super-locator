import { observer } from 'mobx-react'
import { useTranslation } from 'react-i18next'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'
import { FloorSelect } from '../../modules/floorEditor/viewer.js'
import { FlipViewButton, FloorPlanPage, HelperShelf } from '../../modules/floorPlan'
import { useRootStore } from '../../state/RootStoreContext.js'
import HomePage from './HomePage.jsx'
import UserHeader from './UserHeader.jsx'

/** End user app (default entry point): find a store, then a category or product on its floor plan (`navigation.storeId`). */
const UserApp = observer(function UserApp() {
  const { t } = useTranslation()
  const { navigation, floorPlan, floorEditor } = useRootStore()
  const { storeId } = navigation
  return (
    <div className="app-root">
      {storeId ? (
        <>
          <UserHeader title={floorPlan.storeName ?? t('floorPlan.title')} onBack={navigation.openStoreFinder}
            tools={floorPlan.ready && <HelperShelf />}>
            {floorPlan.ready && floorEditor.floors.length > 1 && <FloorSelect />}
            {floorPlan.ready && <FlipViewButton />}
          </UserHeader>
          <FloorPlanPage storeId={storeId} />
        </>
      ) : (
        <HomePage />
      )}
      <DemoDisclaimer />
    </div>
  )
})

export default UserApp
