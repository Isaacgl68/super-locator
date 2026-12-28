import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react';
import { Button, MessageBar, MessageBarBody, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { SearchRegular } from '@fluentui/react-icons';
import Shimi from '../../shared/characters/Shimi.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import FloorPlanIcon from './FloorPlanIcon.jsx';

const SETTLE_MS = 1000; // an on-screen keyboard is closed by then

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalXL,
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1128px',
    paddingInline: '24px',
    '@media (max-width: 640px)': { paddingInline: '16px' },
  },
  // Shimi, who waits in the store, holds on to the shelf
  intro: {
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: tokens.spacingHorizontalXL,
    borderBottomWidth: '12px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.green,
  },
  shimi: {
    display: 'block',
    flexShrink: 0,
    width: '170px',
    height: '187px',
    '@media (max-width: 640px)': { width: '112px', height: '123px' },
  },
  title: {
    margin: 0,
    paddingBottom: '28px',
    maxWidth: '18em',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: 'clamp(34px, 5vw, 56px)',
    lineHeight: 0.95,
    textWrap: 'balance',
    '@media (max-width: 640px)': { paddingBottom: '16px' },
  },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))',
    gap: tokens.spacingHorizontalL,
    margin: 0,
    padding: 0,
    listStyleType: 'none',
  },
  // A price label of the shelf
  store: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: tokens.spacingVerticalXS,
    padding: '16px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: '6px',
    borderBottomWidth: '4px',
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
  },
  published: { borderBottomColor: C.yellow, cursor: 'pointer', ':hover': { boxShadow: `0 0 0 3px ${C.yellow}` } },
  storeName: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '30px', lineHeight: '30px', overflowWrap: 'anywhere' },
  status: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: tokens.spacingHorizontalM },
  muted: { color: tokens.colorNeutralForeground3 },
  open: { marginTop: tokens.spacingVerticalS },
});

/** Shimi, and once there was a search the stores it found. The search fields are in a popup (StoreSearchPanel.jsx).
 * @param {() => void} onSearch opens the popup */
const StoreFinder = observer(function StoreFinder({ onSearch }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { storeFinder: store, navigation } = useRootStore();
  const { stores, loader, narrowHint } = store;
  const root = useRef(null);

  // New stores (also from the AI chat), or back from a floor plan: bring them into view.
  useEffect(() => {
    if (!loader.data?.length) return undefined;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scroll = () => root.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    scroll();
    // The on-screen keyboard that closes meanwhile resizes the page, which can stop the scrolling.
    const view = window.visualViewport;
    const settle = () => view?.removeEventListener('resize', scroll);
    view?.addEventListener('resize', scroll);
    const timer = setTimeout(settle, SETTLE_MS);
    return () => { clearTimeout(timer); settle(); };
  }, [loader.data]);

  return (
    <section ref={root} className={styles.root}>
      <div className={styles.intro}>
        <Shimi className={styles.shimi} />
        <h2 className={styles.title}>{t('storeFinder.title')}</h2>
      </div>
      {loader.error && !store.isOpen && (
        <MessageBar intent="error">
          <MessageBarBody>{t('storeFinder.error', { error: loader.error })}</MessageBarBody>
        </MessageBar>
      )}
      {/* While the popup is open, it says this itself. */}
      {(stores || loader.error) && !store.isOpen && (
        <div className={styles.status}>
          <Text aria-live="polite">
            {stores && (stores.length ? t('storeFinder.found', { count: stores.length }) : t('storeFinder.none'))}
            {narrowHint && `. ${narrowHint}`}
          </Text>
          <Button icon={<SearchRegular />} onClick={onSearch}>{t('storeFinder.change')}</Button>
        </div>
      )}
      {stores?.length > 0 && (
        <ul className={styles.list}>
          {stores.map((s) => {
            const published = s.provisionStatus === 'published';
            return (
              // The whole label enters the store; the button's own click arrives here too (it is for the keyboard and screen readers)
              <li
                key={s.id}
                className={mergeClasses(styles.store, published && styles.published)}
                onClick={published ? () => navigation.openFloorPlan(s.id) : undefined}
              >
                <h3 className={styles.storeName}><bdi>{s.name}</bdi></h3>
                {s.sectorName && <Text size={200} className={styles.muted}>{s.sectorName}</Text>}
                {s.address && <Text>{s.address}</Text>}
                {published && (
                  <Button
                    className={styles.open}
                    icon={<FloorPlanIcon />}
                    aria-label={t('storeFinder.enterStoreOf', { name: s.name })}
                  >
                    {t('storeFinder.enterStore')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
});

export default StoreFinder;
