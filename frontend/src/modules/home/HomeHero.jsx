import React from 'react';
import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { Trans, useTranslation } from 'react-i18next';
import BarCode from '../../shared/characters/BarCode.jsx';
import Shimi from '../../shared/characters/Shimi.jsx';
import { Can, Cereal, Milk, PickleJar } from '../../shared/characters/Groceries.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';

const NARROW = '@media (max-width: 640px)';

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
    paddingTop: '8px',
    maxWidth: '9em',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(64px, min(11.5vw, 14vh), 136px)',
    lineHeight: 0.84,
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
  optionText: { margin: 0, fontSize: '18px', lineHeight: '25px' },
  helpers: {
    marginBlock: '20px 0',
    maxWidth: '26em',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(30px, 3.6vw, 42px)',
    lineHeight: 1,
    textWrap: 'balance',
  },
  half: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '32px', [NARROW]: { columnGap: '12px' } },
  // What stands on the shelf is cut by its board
  goods: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    columnGap: '10px',
    height: '204px',
    overflow: 'hidden',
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
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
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
    [NARROW]: { flexDirection: 'column', alignItems: 'stretch', padding: '12px' },
  },
  name: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '34px', lineHeight: '34px' },
  action: { flexShrink: 0 },
});

/**
 * Top of the home page: the big question, the two bad options, and the helpers on a shelf; under each, a shelf label with what they do.
 * @param {() => void} onAskBar opens the store chat
 * @param {() => void} onPickStore goes to the store search (Shimi answers inside a store)
 */
export default function HomeHero({ onAskBar, onPickStore }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <section className={styles.root}>
      <div className={styles.inner}>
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
        <div className={styles.half} aria-hidden="true">
          <div className={styles.goods}>
            <Milk className={mergeClasses(styles.item, styles.milk)} />
            <BarCode className={styles.helper} />
            <Can className={mergeClasses(styles.item, styles.can)} />
          </div>
          <div className={styles.goods}>
            <Cereal className={mergeClasses(styles.item, styles.cereal)} />
            <Shimi className={mergeClasses(styles.helper, styles.second)} />
            <PickleJar className={mergeClasses(styles.item, styles.jar)} />
          </div>
        </div>
      </div>
      <div className={styles.board}>
        <div className={mergeClasses(styles.inner, styles.half)}>
          <div className={styles.label}>
            <div>
              <h2 className={styles.name}>{t('chat.bar')}</h2>
              <Text>{t('home.barRole')}</Text>
            </div>
            <Button className={styles.action} appearance="primary" size="large" onClick={onAskBar}>{t('chat.askBar')}</Button>
          </div>
          <div className={styles.label}>
            <div>
              <h2 className={styles.name}>{t('chat.shimi')}</h2>
              <Text>{t('home.shimiRole')}</Text>
            </div>
            <Button className={styles.action} size="large" onClick={onPickStore}>{t('home.pickStore')}</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
