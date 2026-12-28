import React, { Suspense, lazy, useEffect } from 'react';
import { Button, MessageBar, MessageBarActions, MessageBarBody, makeStyles, tokens } from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useRootStore } from '../../state/RootStoreContext.js';
import FailBoundary from '../floorPlan/FailBoundary.jsx';
import ViewButtons3D from '../floorPlan3d/ViewButtons3D.jsx';
import GameHud from './GameHud.jsx';

const loadView = () => import('./GameView3D.jsx'); // brings three.js
const GameView3D = lazy(loadView);

const useStyles = makeStyles({
  root: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', backgroundColor: tokens.colorNeutralBackground3 },
  message: { flex: 1, padding: tokens.spacingHorizontalXXL },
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

/** The mini game (`/?view=game`), in a random store: see GameStore. */
const GamePage = observer(function GamePage() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game } = useRootStore();
  const { phase, loader } = game;

  useEffect(() => {
    loadView().catch(() => {}); // together with the store; if it fails, FailBoundary says so
    game.open();
    return game.close;
  }, [game]);

  if (loader.error || game.no3d) {
    return (
      <div className={styles.message}>
        <MessageBar intent="error">
          <MessageBarBody>{game.no3d ? t('game.no3d') : t('game.error', { error: loader.error })}</MessageBarBody>
          {!game.no3d && <MessageBarActions><Button onClick={game.load}>{t('common.tryAgain')}</Button></MessageBarActions>}
        </MessageBar>
      </div>
    );
  }
  return (
    <section className={styles.root}>
      {game.hasStore && (
        <FailBoundary onFail={game.fail3d}>
          <Suspense fallback={null}><GameView3D onReady={game.setScene} onFail={game.fail3d} /></Suspense>
        </FailBoundary>
      )}
      <GameHud />
      {phase === 'look' && <div className={styles.view}><ViewButtons3D scene={game.scene} /></div>}
    </section>
  );
});

export default GamePage;
