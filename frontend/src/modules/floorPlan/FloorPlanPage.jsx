import React, { useEffect } from 'react';
import { observer } from 'mobx-react';
import { Button, MessageBar, MessageBarBody, Spinner, makeStyles, tokens } from '@fluentui/react-components';
import { Trans, useTranslation } from 'react-i18next';
import { DismissRegular } from '@fluentui/react-icons';
import Name from '../../i18n/Name.jsx';
import { useRootStore } from '../../state/RootStoreContext.js';
import { C } from '../../shared/characters/palette.js';
import { ItemChat } from '../chat';
import { FloorView, ViewButtons } from '../floorEditor/viewer.js';
import HelperShelf from './HelperShelf.jsx';

const MAX_PLACES = 3; // named in the result line; all are highlighted

const useStyles = makeStyles({
  root: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  message: { padding: tokens.spacingHorizontalXXL },
  // Where it is, as a price label that hangs from the shelf over the plan, clear of the view buttons
  result: {
    position: 'absolute',
    top: 0,
    left: tokens.spacingHorizontalM,
    zIndex: 1,
    maxWidth: 'calc(100% - 88px)',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    boxShadow: tokens.shadow8,
    paddingBlock: tokens.spacingVerticalXS,
    paddingInline: tokens.spacingHorizontalM,
    backgroundColor: C.yellow,
    color: C.ink,
    borderRadius: '0 0 6px 6px',
    fontWeight: tokens.fontWeightSemibold,
  },
  clear: { flexShrink: 0, color: 'inherit' },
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
  const { t } = useTranslation();
  const { floorPlan: { result }, floorEditor: { finding } } = useRootStore();
  if (!finding) return null;
  if (!result) return t('floorPlan.notOnFloor');
  const { via, places } = result;
  const more = places.length - MAX_PLACES;
  return (
    <>
      {via && <><Trans i18nKey="places.via" components={{ name: <Name text={via} /> }} /> </>}
      {places.slice(0, MAX_PLACES).map((p, i) => <React.Fragment key={p.id}>{i > 0 && ', '}<bdi>{p.name}</bdi></React.Fragment>)}
      {more > 0 && ` ${t('places.more', { count: more })}`}
    </>
  );
});

/** A published store's floor plan, read-only; what is picked in the drop-down or found by the AI chat is highlighted on it. */
const FloorPlanPage = observer(function FloorPlanPage({ storeId }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorPlan: store, floorEditor } = useRootStore();
  const { loader, ready } = store;

  useEffect(() => {
    store.open(storeId);
    return store.close;
  }, [store, storeId]);

  if (loader.error) {
    return (
      <div className={styles.message}>
        <MessageBar intent="error"><MessageBarBody>{t('floorPlan.error', { error: loader.error })}</MessageBarBody></MessageBar>
      </div>
    );
  }
  if (!ready) return <Spinner className={styles.message} label={t('floorPlan.loading')} />;

  return (
    <section className={styles.root}>
      <HelperShelf />
      <div className={styles.floor}>
        <FloorView />
        <div className={floorEditor.finding ? styles.result : undefined}>
          <span role="status"><Result /></span>
          {floorEditor.finding && (
            <Button className={styles.clear} size="small" appearance="transparent" icon={<DismissRegular />}
              aria-label={t('floorPlan.clearSearch')} title={t('common.clear')} onClick={store.clear} />
          )}
        </div>
        <div className={styles.view}><ViewButtons /></div>
        <ItemChat />
      </div>
    </section>
  );
});

export default FloorPlanPage;
