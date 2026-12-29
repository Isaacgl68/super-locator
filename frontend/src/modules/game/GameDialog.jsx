import React from 'react';
import { Button, Dialog, DialogSurface, DialogTitle, Spinner, makeStyles, tokens } from '@fluentui/react-components';
import { CartFilled, EyeFilled, LightbulbFilled, PlayFilled, ReceiptFilled, ReplayFilled, StarFilled, TimerFilled } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { Trans, useTranslation } from 'react-i18next';
import Name from '../../i18n/Name.jsx';
import Shimi from '../../shared/characters/Shimi.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import { formatTime } from './formatTime.js';

const useStyles = makeStyles({
  // As the helpers' popups (HelperPanel): Shimi stands on the edge of the yellow header
  surface: { width: '480px', maxWidth: 'calc(100vw - 32px)', boxSizing: 'border-box', padding: 0, border: 'none', overflowX: 'hidden', overflowY: 'auto', borderRadius: tokens.borderRadiusXLarge, '@media screen and (max-width: 480px)': { maxWidth: 'calc(100vw - 24px)' } },
  header: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '96px',
    paddingInline: '20px',
    backgroundColor: C.yellow,
    color: C.ink,
    borderBottomWidth: '4px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.ink,
  },
  avatar: { alignSelf: 'flex-end', display: 'block', width: '78px', height: '86px', flexShrink: 0 },
  title: { fontFamily: DISPLAY_FONT, fontSize: '44px', lineHeight: '44px', fontWeight: 700 },
  body: { display: 'flex', flexDirection: 'column', rowGap: '16px', padding: '20px' },
  steps: { display: 'flex', flexDirection: 'column', rowGap: '14px', margin: 0, padding: 0, listStyleType: 'none' },
  step: { display: 'flex', alignItems: 'center', columnGap: '14px' },
  icon: {
    flexShrink: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '44px',
    height: '44px',
    fontSize: '24px',
    color: C.yellow,
    backgroundColor: C.green,
    borderRadius: tokens.borderRadiusCircular,
  },
  text: { margin: 0 },
  small: { margin: 0, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, color: tokens.colorNeutralForeground3 },
  time: { margin: 0, textAlign: 'center', fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '96px', lineHeight: '88px' },
  // How the total comes about
  sums: { display: 'flex', flexDirection: 'column', rowGap: '8px', margin: 0 },
  sum: { display: 'flex', alignItems: 'center', columnGap: '10px', fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400 },
  sumIcon: { display: 'flex', fontSize: '22px', color: C.green },
  sumTime: { margin: 0, marginInlineStart: 'auto', fontWeight: tokens.fontWeightSemibold, fontVariantNumeric: 'tabular-nums' },
  total: { margin: 0, paddingTop: '14px', textAlign: 'center', fontWeight: tokens.fontWeightSemibold, borderTopWidth: '2px', borderTopStyle: 'solid', borderTopColor: C.ink },
  actions: { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: tokens.spacingHorizontalS },
});

function Content({ title, actions, children }) {
  const styles = useStyles();
  return (
    <>
      <div className={styles.header}>
        <Shimi className={styles.avatar} />
        <DialogTitle className={styles.title} action={null}>{title}</DialogTitle>
      </div>
      <div className={styles.body}>
        {children}
        <div className={styles.actions}>{actions}</div>
      </div>
    </>
  );
}

/** Before the game: what to do. The store is loaded behind it. */
const Intro = observer(function Intro() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game, navigation } = useRootStore();
  const { itemCount, lookSeconds, starCount, starBonus, hintCount, hintSeconds, hintPenalty } = game.options;
  const steps = [
    [<EyeFilled />, t('game.step1', { count: itemCount, seconds: lookSeconds })],
    [<CartFilled />, t('game.step2')],
    [<ReceiptFilled />, t('game.step3')],
    [<StarFilled />, t('game.stepStars', { stars: starCount, seconds: starBonus })],
    [<LightbulbFilled />, t('game.stepHints', { hints: hintCount, shown: hintSeconds, seconds: hintPenalty })],
  ];
  return (
    <Content
      title={t('game.title')}
      actions={(
        <>
          <Button size="large" onClick={navigation.openStoreFinder}>{t('game.home')}</Button>
          <Button size="large" appearance="primary" disabledFocusable={!game.isReady} icon={game.isReady ? <PlayFilled /> : <Spinner size="tiny" />} onClick={game.start}>
            {t(game.isReady ? 'game.start' : 'game.preparing')}
          </Button>
        </>
      )}
    >
      <ol className={styles.steps}>
        {steps.map(([icon, text], i) => (
          <li key={i} className={styles.step}><span className={styles.icon} aria-hidden="true">{icon}</span>{text}</li>
        ))}
      </ol>
      <p className={styles.small}>{t('game.controls')}</p>
      {game.storeName && <p className={styles.text}><Trans i18nKey="game.store" components={{ name: <Name text={game.storeName} /> }} /></p>}
    </Content>
  );
});

/** After it: the time, what the stars and the hints did to it, and the total. */
const Done = observer(function Done() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game, navigation } = useRootStore();
  const { seconds, stars, starsTaken, bonus, hintsUsed, penalty, options, total } = game;
  const sums = [
    [<TimerFilled />, t('game.clock'), formatTime(seconds)],
    [<StarFilled />, t('game.stars', { taken: starsTaken, all: stars.length }), `${bonus ? '−' : ''}${formatTime(bonus)}`],
    [<LightbulbFilled />, t('game.hintsUsed', { used: hintsUsed, all: options.hintCount }), `${penalty ? '+' : ''}${formatTime(penalty)}`],
  ];
  return (
    <Content
      title={t('game.doneTitle')}
      actions={(
        <>
          <Button size="large" onClick={navigation.openStoreFinder}>{t('game.home')}</Button>
          <Button size="large" appearance="primary" icon={<ReplayFilled />} onClick={game.load}>{t('game.again')}</Button>
        </>
      )}
    >
      <p className={styles.text}><Trans i18nKey="game.done" components={{ name: <Name text={game.storeName} /> }} /></p>
      <dl className={styles.sums}>
        {sums.map(([icon, text, time], i) => (
          <div key={i} className={styles.sum}>
            <span className={styles.sumIcon} aria-hidden="true">{icon}</span>
            <dt>{text}</dt>
            <dd className={styles.sumTime} dir="ltr">{time}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className={styles.total}>{t('game.total')}</p>
        <p className={styles.time} dir="ltr">{formatTime(total)}</p>
      </div>
    </Content>
  );
});

/**
 * The game's popup, before and after it. Mounted in UserApp, also on the other pages, and closed with `open`: removed while it is open (Back),
 * it would leave the page hidden from screen readers.
 */
const GameDialog = observer(function GameDialog() {
  const styles = useStyles();
  const { game: { phase, hasDialog } } = useRootStore();
  return (
    <Dialog open={hasDialog} modalType="alert">
      <DialogSurface className={styles.surface}>{phase === 'done' ? <Done /> : <Intro />}</DialogSurface>
    </Dialog>
  );
});

export default GameDialog;
