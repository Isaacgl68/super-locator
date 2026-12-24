import React, { useEffect } from 'react';
import { observer } from 'mobx-react';
import { Button, MessageBar, MessageBarBody, Spinner, Text, makeStyles, tokens } from '@fluentui/react-components';
import { DismissRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import { ItemChat } from '../chat';
import { FloorView, ViewButtons } from '../floorEditor/viewer.js';
import CatalogDropdown from './CatalogDropdown.jsx';

const MAX_PLACES = 3; // named in the result line; all are highlighted

const useStyles = makeStyles({
  root: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  message: { padding: tokens.spacingHorizontalXXL },
  bar: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
  },
  floor: { position: 'relative', flex: 1, minHeight: 0, display: 'flex' },
  view: {
    position: 'absolute',
    top: tokens.spacingVerticalM,
    right: tokens.spacingHorizontalM,
    zIndex: 1,
    display: 'flex',
    flexDirection: 'column',
    padding: tokens.spacingHorizontalXXS,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
  },
});

/** "Aisle 3 (Left), Fridge and 2 more"; for one found by a category above it, says so. */
const Result = observer(function Result() {
  const { floorPlan: { result }, floorEditor: { finding } } = useRootStore();
  if (!finding) return null;
  if (!result) return 'Not on this floor.';
  const { via, places } = result;
  const more = places.length - MAX_PLACES;
  return (
    <>
      {via && <>Not marked by itself, look where <bdi>{via}</bdi> is: </>}
      {places.slice(0, MAX_PLACES).map((p, i) => <React.Fragment key={p.id}>{i > 0 && ', '}<bdi>{p.name}</bdi></React.Fragment>)}
      {more > 0 && ` and ${more} more`}
    </>
  );
});

/** A published store's floor plan, read-only; what is picked in the drop-down or found by the AI chat is highlighted on it. */
const FloorPlanPage = observer(function FloorPlanPage({ storeId }) {
  const styles = useStyles();
  const { floorPlan: store, floorEditor } = useRootStore();
  const { loader, ready, tree } = store;

  useEffect(() => {
    store.open(storeId);
    return store.close;
  }, [store, storeId]);

  if (loader.error) {
    return (
      <div className={styles.message}>
        <MessageBar intent="error"><MessageBarBody>Could not show the floor plan: {loader.error}</MessageBarBody></MessageBar>
      </div>
    );
  }
  if (!ready) return <Spinner className={styles.message} label="Loading floor plan..." />;

  return (
    <section className={styles.root}>
      <div className={styles.bar}>
        {tree ? <CatalogDropdown /> : <Text>This store has no store type, so there is nothing to search.</Text>}
        {floorEditor.finding && (
          <Button appearance="subtle" icon={<DismissRegular />} aria-label="Clear the search" title="Clear" onClick={store.clear} />
        )}
        <Text role="status"><Result /></Text>
      </div>
      <div className={styles.floor}>
        <FloorView />
        <div className={styles.view}><ViewButtons /></div>
        <ItemChat />
      </div>
    </section>
  );
});

export default FloorPlanPage;
