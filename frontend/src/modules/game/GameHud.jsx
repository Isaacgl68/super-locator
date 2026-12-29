import React, { useEffect } from 'react';
import { Button, ToggleButton, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { CartFilled, CheckmarkCircleFilled, CircleRegular, ClipboardTaskListLtrRegular, HandRightFilled, LightbulbFilled, StarFilled, TimerFilled } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { Trans, useTranslation } from 'react-i18next';
import Name from '../../i18n/Name.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import { formatTime } from './formatTime.js';

const label = { boxSizing: 'border-box', color: C.ink, boxShadow: tokens.shadow8, borderRadius: '6px' };

const WIDE = '@media (min-width: 961px)';

const useStyles = makeStyles({
  // In the top corner, clear of the view buttons in the other one; the map between can be used
  root: {
    position: 'absolute',
    top: 0,
    insetInlineStart: tokens.spacingHorizontalM,
    zIndex: 1,
    width: '300px',
    maxWidth: 'calc(100% - 88px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: tokens.spacingVerticalS,
    pointerEvents: 'none',
    '> *': { pointerEvents: 'auto' },
  },
  // From above there is room over the store, and little beside it
  look: { [WIDE]: { width: 'auto' } },
  shop: { width: '340px', maxWidth: 'calc(100% - 24px)' }, // no view buttons then
  // A price label that hangs from the shelf over the store
  bar: {
    ...label,
    display: 'flex',
    alignItems: 'center',
    columnGap: '14px',
    minHeight: '52px',
    paddingInline: '14px 8px',
    backgroundColor: C.yellow,
    borderRadius: '0 0 6px 6px',
  },
  number: { display: 'flex', alignItems: 'center', columnGap: '5px', fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '32px', lineHeight: '36px', fontVariantNumeric: 'tabular-nums' },
  digits: { minWidth: '1.5em' }, // the label keeps its width while the clock runs
  lookText: { fontWeight: tokens.fontWeightSemibold },
  numberIcon: { fontSize: '22px' },
  listButton: { minWidth: '40px', height: '40px' },
  message: { ...label, paddingBlock: '8px', paddingInline: '14px', fontWeight: tokens.fontWeightSemibold },
  toCheckout: { backgroundColor: C.green, color: C.white },
  plain: { backgroundColor: C.white },
  star: { backgroundColor: C.yellow },
  messages: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalS },
  hintButton: { boxShadow: tokens.shadow8 },
  list: { ...label, width: '260px', maxWidth: '100%', padding: '12px 14px', backgroundColor: C.white },
  listTitle: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '26px', lineHeight: '28px' },
  goods: { display: 'flex', flexDirection: 'column', rowGap: '8px', margin: '8px 0 0', padding: 0, listStyleType: 'none' },
  row: { [WIDE]: { width: 'auto', '& ul': { flexDirection: 'row', columnGap: '28px' } } },
  good: { display: 'flex', alignItems: 'flex-start', columnGap: '8px', overflowWrap: 'anywhere' },
  check: { flexShrink: 0, fontSize: '22px', color: tokens.colorNeutralForeground3 },
  checked: { color: C.green },
  taken: { textDecorationLine: 'line-through', color: tokens.colorNeutralForeground3 },
  category: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, color: tokens.colorNeutralForeground3 },
  hidden: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' },
  // Over the cart
  grab: { position: 'absolute', insetInline: '12px', top: '46%', zIndex: 1, display: 'flex', justifyContent: 'center', pointerEvents: 'none' },
  grabButton: {
    pointerEvents: 'auto',
    minHeight: '56px',
    maxWidth: '420px',
    fontSize: '19px',
    border: `3px solid ${C.white}`,
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: tokens.shadow16,
    ':hover': { border: `3px solid ${C.white}` },
    ':hover:active': { border: `3px solid ${C.white}` },
  },
  key: {
    marginInlineStart: '10px',
    paddingInline: '7px',
    fontSize: '14px',
    lineHeight: '22px',
    border: '1px solid currentColor',
    borderRadius: '4px',
    '@media (hover: none)': { display: 'none' },
  },
});

/** The shopping list; what is in the cart is checked. */
const ShoppingList = observer(function ShoppingList() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game } = useRootStore();
  return (
    <section className={mergeClasses(styles.list, game.phase === 'look' && styles.row)} aria-label={t('game.list')}>
      <h2 className={styles.listTitle}>{t('game.list')}</h2>
      <ul className={styles.goods}>
        {game.goods.map(({ id, name, category, slot }) => (
          <li key={id} className={styles.good}>
            {slot === null ? <CircleRegular className={styles.check} /> : <CheckmarkCircleFilled className={mergeClasses(styles.check, styles.checked)} />}
            <div>
              <div className={slot === null ? undefined : styles.taken}><bdi>{name}</bdi></div>
              {slot !== null && <span className={styles.hidden}>{t('game.inCart')}</span>}
              {category && <div className={styles.category}><bdi>{category}</bdi></div>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
});

/** Grabs the nearest product; also with the key E (by its place, so also on a Hebrew keyboard). */
const GrabButton = observer(function GrabButton() {
  const styles = useStyles();
  const { game } = useRootStore();
  useEffect(() => {
    const onDown = (e) => {
      if (e.code === 'KeyE' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) game.grab();
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [game]);
  const good = game.inReach[0]?.good;
  if (!good) return null;
  return (
    <div className={styles.grab}>
      <Button className={styles.grabButton} appearance="primary" size="large" icon={<HandRightFilled />} onClick={() => game.grab(good.id)}>
        <span><Trans i18nKey="game.grab" components={{ name: <Name text={good.name} /> }} /></span>
        <span className={styles.key} aria-hidden="true">E</span>
      </Button>
    </div>
  );
});

/** Shows the way to a product for a while; says how many hints are left. */
const HintButton = observer(function HintButton() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game } = useRootStore();
  if (!game.canHint) return null;
  return (
    <Button className={styles.hintButton} icon={<LightbulbFilled />} onClick={game.showHint}>
      {t('game.hint', { left: game.hintsLeft, seconds: game.options.hintPenalty })}
    </Button>
  );
});

/** Over the store: the clock, how many products are in the cart, the stars, the list, the hints, and what to do now. */
const GameHud = observer(function GameHud() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { game } = useRootStore();
  const { phase, takenCount, goods, starsTaken, stars, message, hint } = game;
  if (phase !== 'look' && phase !== 'shop') return null;
  const isLook = phase === 'look';
  const collected = t('game.collected', { taken: takenCount, count: goods.length });
  const starsText = t('game.stars', { taken: starsTaken, all: stars.length });
  return (
    <>
      <div className={mergeClasses(styles.root, isLook ? styles.look : styles.shop)}>
        <div className={styles.bar}>
          <span className={styles.number} role="timer" aria-label={t(isLook ? 'game.secondsLeft' : 'game.time')}>
            <TimerFilled className={styles.numberIcon} aria-hidden="true" />
            <span dir="ltr" className={isLook ? undefined : styles.digits}>{isLook ? game.secondsLeft : formatTime(game.seconds)}</span>
          </span>
          {isLook && <span className={styles.lookText}>{t('game.look')}</span>}
          {isLook ? <Button appearance="primary" onClick={game.enterStore}>{t('game.enterNow')}</Button> : (
            <>
              <span className={styles.number} role="img" aria-label={collected} title={collected}>
                <CartFilled className={styles.numberIcon} aria-hidden="true" />
                <span dir="ltr">{takenCount}/{goods.length}</span>
              </span>
              <span className={styles.number} role="img" aria-label={starsText} title={starsText}>
                <StarFilled className={styles.numberIcon} aria-hidden="true" />
                <span dir="ltr">{starsTaken}/{stars.length}</span>
              </span>
              <Tooltip content={t('game.list')} relationship="label">
                <ToggleButton className={styles.listButton} checked={game.isListOpen} icon={<ClipboardTaskListLtrRegular />} onClick={game.toggleList} />
              </Tooltip>
            </>
          )}
        </div>
        <span className={styles.hidden} role="status">{takenCount > 0 && collected}</span>
        <HintButton />
        {hint && (
          <div className={mergeClasses(styles.message, styles.plain)}>
            <span role="status"><Trans i18nKey="game.hintShown" components={{ name: <Name text={hint.name} /> }} /></span>{' '}
            <span dir="ltr" aria-hidden="true">({game.hintSecondsLeft})</span>
          </div>
        )}
        <div role="status" className={styles.messages}>
          {message === 'star' && <div className={mergeClasses(styles.message, styles.star)}>{t('game.gotStar', { seconds: game.options.starBonus })}</div>}
          {message === 'tooFar' && <div className={mergeClasses(styles.message, styles.plain)}>{t('game.tooFar')}</div>}
          {game.hasAll && <div className={mergeClasses(styles.message, styles.toCheckout)}>{t('game.toCheckout')}</div>}
        </div>
        {game.isListOpen && <ShoppingList />}
      </div>
      {game.isShopping && <GrabButton />}
    </>
  );
});

export default GameHud;
