import React, { Suspense, lazy, useEffect } from 'react';
import { observer } from 'mobx-react';
import { Button, MessageBar, MessageBarActions, MessageBarBody, Spinner, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Trans, useTranslation } from 'react-i18next';
import { DismissRegular } from '@fluentui/react-icons';
import Name from '../../i18n/Name.jsx';
import { useRootStore } from '../../state/RootStoreContext.js';
import { C } from '../../shared/characters/palette.js';
import { ItemChat } from '../chat';
import { FloorView, ViewButtons } from '../floorEditor/viewer.js';
import { RideButtons, Walk2D, WalkButton } from '../walk';
import ViewButtons3D from '../floorPlan3d/ViewButtons3D.jsx';
import FailBoundary from './FailBoundary.jsx';

const load3d = () => import('../floorPlan3d'); // brings three.js: not for those who chose 2D
const FloorView3D = lazy(load3d);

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
  hint: { pointerEvents: 'none' },
  clear: { flexShrink: 0, color: 'inherit' },
  floor: { position: 'relative', flex: 1, minHeight: 0, display: 'flex' },
  loading3d: { flex: 1 },
  failed3d: { position: 'absolute', insetInline: '12px 64px', bottom: '12px', zIndex: 1 },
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
  const { floorPlan: store, floorEditor, walk } = useRootStore();
  const { loader, ready, scene } = store;
  const is3d = store.view === '3d';

  useEffect(() => {
    store.open(storeId);
    return store.close;
  }, [store, storeId]);

  // Loaded together with the store, not after it. If it fails, FailBoundary shows the 2D map.
  useEffect(() => {
    if (is3d) load3d().catch(() => {});
  }, [is3d]);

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
      <div className={styles.floor}>
        {is3d ? (
          <FailBoundary onFail={store.fail3d}>
            <Suspense fallback={<Spinner className={styles.loading3d} label={t('floorPlan.loading3d')} />}>
              <FloorView3D onReady={store.setScene} onFail={store.fail3d} />
            </Suspense>
          </FailBoundary>
        ) : <FloorView><Walk2D /></FloorView>}
        <div className={floorEditor.finding ? styles.result : undefined}>
          <span role="status"><Result /></span>
          {floorEditor.finding && (
            <Button className={styles.clear} size="small" appearance="transparent" icon={<DismissRegular />}
              aria-label={t('floorPlan.clearSearch')} title={t('common.clear')} onClick={store.clear} />
          )}
        </div>
        {!floorEditor.finding && !walk.moved && walk.position && (
          <div className={mergeClasses(styles.result, styles.hint)}>{t('floorPlan.dragFigure')}</div>
        )}
        <div className={styles.view}>
          {is3d ? <ViewButtons3D scene={walk.ride ? null : scene} /> : <ViewButtons />}
          <WalkButton />
        </div>
        <RideButtons />
        {store.failed3d && (
          <MessageBar className={styles.failed3d} intent="warning">
            <MessageBarBody>{t('floorPlan.no3d')}</MessageBarBody>
            <MessageBarActions containerAction={(
              <Button appearance="transparent" icon={<DismissRegular />} aria-label={t('common.close')} onClick={store.dismissFailed3d} />
            )} />
          </MessageBar>
        )}
        <ItemChat />
      </div>
    </section>
  );
});

export default FloorPlanPage;
