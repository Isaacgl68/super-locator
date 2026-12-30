import React from 'react';
import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import BarCode from '../../shared/characters/BarCode.jsx';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import { Can, Cereal, Milk, PickleJar } from '../../shared/characters/Groceries.jsx';
import { C } from '../../shared/characters/palette.js';
import { useShineStyles } from '../../shared/shineStyles.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';

const NARROW = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 960px)'; // the steps are under each other, a shelf label has its button below the text

const useStyles = makeStyles({
  root: { flexShrink: 0, width: '100%', backgroundColor: C.yellow, color: C.ink },
  inner: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1128px',
    marginInline: 'auto',
    paddingInline: '24px',
    [NARROW]: { paddingInline: '16px' },
  },
  title: {
    margin: 0,
    paddingTop: '20px',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(46px, 6vw, 76px)',
    lineHeight: 0.9,
    textWrap: 'balance',
  },
  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    columnGap: '32px',
    rowGap: '12px',
    margin: '28px 0 24px',
    padding: 0,
    listStyleType: 'none',
    [STACKED]: { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  step: { display: 'flex', alignItems: 'flex-start', columnGap: '14px', fontSize: '22px', lineHeight: '29px', [NARROW]: { fontSize: '19px', lineHeight: '26px' } },
  number: { flexShrink: 0, minWidth: '22px', fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '52px', lineHeight: '36px', color: C.green },
  half: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '32px', [NARROW]: { columnGap: '12px' } },
  // What stands on the shelf is cut by its board
  goods: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    columnGap: '10px',
    height: '204px',
    overflow: 'hidden',
    // What stands there can be clicked, not the space around it
    pointerEvents: 'none',
    '> *': { pointerEvents: 'auto', cursor: 'pointer' },
    [NARROW]: { height: '170px' },
  },
  helper: {
    flexShrink: 0,
    height: '194px',
    width: '176px',
    animationName: { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
    animationDuration: '600ms',
    animationTimingFunction: 'cubic-bezier(0.2, 1.3, 0.4, 1)',
    animationFillMode: 'backwards',
    animationDelay: '150ms',
    transformOrigin: 'bottom',
    transitionProperty: 'transform',
    transitionDuration: tokens.durationFast,
    ':hover': { transform: 'scale(1.04)' },
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none', transitionProperty: 'none', ':hover': { transform: 'none' } },
    [NARROW]: { height: '158px', width: '144px' },
  },
  second: { animationDelay: '350ms' },
  item: { flexShrink: 0, [NARROW]: { display: 'none' } },
  jar: { width: '80px', height: '116px' },
  can: { width: '59px', height: '75px' },
  milk: { width: '69px', height: '121px' },
  cereal: { width: '89px', height: '133px' },
  board: { backgroundColor: C.green, paddingBlock: '14px 20px' },
  label: {
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '12px 16px',
    backgroundColor: C.white,
    borderRadius: '4px',
    cursor: 'pointer',
    ':hover': { boxShadow: `0 0 0 3px ${C.yellow}` },
    [STACKED]: { flexDirection: 'column', alignItems: 'stretch' },
    [NARROW]: { padding: '12px' },
  },
  name: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '34px', lineHeight: '34px' },
  role: { fontSize: '17px', lineHeight: '23px' },
  action: { flexShrink: 0 },
});

/**
 * Top of the home page: what the app does in one sentence, the three steps, and on a shelf the two helpers who find a store;
 * under each, a shelf label with the button that starts it. A click on the figure or anywhere on the label does the same
 * (the button's own click arrives there too); the button is for the keyboard and screen readers.
 * @param {() => void} onAskBar opens the store chat
 * @param {() => void} onSearch opens the store search
 * @param {boolean} calling a shine passes over the chat's button from time to time (not while a popup is open)
 */
export default function HomeHero({ onAskBar, onSearch, calling }) {
  const styles = useStyles();
  const { shine } = useShineStyles();
  const { t } = useTranslation();
  return (
    <section className={styles.root}>
      <div className={styles.inner}>
        <h1 className={styles.title}>{t('home.title')}</h1>
        {/* The role: Safari doesn't announce a list without markers */}
        <ol className={styles.steps} role="list">
          {['home.step1', 'home.step2', 'home.step3'].map((key, i) => (
            <li key={key} className={styles.step}>
              <span className={styles.number} aria-hidden="true">{i + 1}</span>
              <span>{t(key)}</span>
            </li>
          ))}
        </ol>
        <div className={styles.half} aria-hidden="true">
          <div className={styles.goods} onClick={onAskBar}>
            <Milk className={mergeClasses(styles.item, styles.milk)} />
            <BarCode className={styles.helper} />
            <Can className={mergeClasses(styles.item, styles.can)} />
          </div>
          <div className={styles.goods} onClick={onSearch}>
            <Cereal className={mergeClasses(styles.item, styles.cereal)} />
            <Gabriel className={mergeClasses(styles.helper, styles.second)} />
            <PickleJar className={mergeClasses(styles.item, styles.jar)} />
          </div>
        </div>
      </div>
      <div className={styles.board}>
        <div className={mergeClasses(styles.inner, styles.half)}>
          <div className={styles.label} onClick={onAskBar}>
            <div>
              <h2 className={styles.name}>{t('chat.bar')}</h2>
              <Text className={styles.role} weight="bold">{t('home.barRole')}</Text>
            </div>
            <Button className={mergeClasses(calling && shine, styles.action)} appearance="primary" size="large">{t('chat.askBar')}</Button>
          </div>
          <div className={styles.label} onClick={onSearch}>
            <div>
              <h2 className={styles.name}>{t('storeFinder.gabriel')}</h2>
              <Text className={styles.role}>{t('home.gabrielRole')}</Text>
            </div>
            <Button className={styles.action} size="large">{t('home.regularSearch')}</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
