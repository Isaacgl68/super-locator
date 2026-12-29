import React from 'react';
import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Trans, useTranslation } from 'react-i18next';
import BarCode from '../../shared/characters/BarCode.jsx';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import { Can, Cereal, Milk, PickleJar } from '../../shared/characters/Groceries.jsx';
import { C } from '../../shared/characters/palette.js';
import { useShineStyles } from '../../shared/shineStyles.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';

const NARROW = '@media (max-width: 640px)';
const STACKED = '@media (max-width: 960px)'; // a shelf label has its button below the text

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
  intro: { margin: 0, paddingTop: '12px', fontWeight: 700, fontSize: 'clamp(21px, 2.2vw, 28px)', lineHeight: 1.3, textWrap: 'balance' },
  title: {
    margin: '8px 0 0',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(46px, 6vw, 76px)', // one line on a computer
    lineHeight: 0.9,
    textWrap: 'balance',
  },
  options: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 26em))',
    columnGap: '48px',
    rowGap: tokens.spacingVerticalL,
    marginBlock: '20px 0',
    [NARROW]: { gridTemplateColumns: 'minmax(0, 1fr)' },
  },
  optionName: { fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '30px', lineHeight: '32px' },
  // Large and dark enough to stand out on the yellow; its line is taller, so it doesn't cover the next one
  emoji: { fontSize: '36px', lineHeight: '40px', verticalAlign: 'middle' },
  optionText: { margin: 0, fontSize: '21px', lineHeight: '28px' },
  helpers: {
    marginBlock: '20px 0',
    maxWidth: '26em',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(30px, 3.6vw, 42px)',
    lineHeight: 1,
    textWrap: 'balance',
  },
  helpersText: { margin: '8px 0 0', fontWeight: 700, fontSize: '21px', lineHeight: '28px' },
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
 * Top of the home page: the question everyone asks in the supermarket, the two bad options, and on a shelf the two helpers who find a store;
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
        <p className={styles.intro}>{t('home.intro')}</p>
        <h1 className={styles.title}>{t('home.title')}</h1>
        <dl className={styles.options}>
          <div>
            <dt className={styles.optionName}>{t('home.option1')}</dt>
            <dd className={styles.optionText}>{t('home.option1Text')}</dd>
          </div>
          <div>
            <dt className={styles.optionName}>{t('home.option2')}</dt>
            <dd className={styles.optionText}><Trans i18nKey="home.option2Text" components={{ emoji: <span className={styles.emoji} /> }} /></dd>
          </div>
        </dl>
        <p className={styles.helpers}>{t('home.helpers')}</p>
        <p className={styles.helpersText}>{t('home.helpersText')}</p>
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
