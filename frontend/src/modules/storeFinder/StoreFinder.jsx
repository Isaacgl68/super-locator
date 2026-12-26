import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react';
import {
  Button, Field, Input, MessageBar, MessageBarBody, Text, makeStyles, mergeClasses, tokens,
} from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { SearchRegular } from '@fluentui/react-icons';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import FilterCombobox from './FilterCombobox.jsx';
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
  // Gabriel stands behind the form, as behind a counter
  intro: { display: 'flex', alignItems: 'flex-end', columnGap: tokens.spacingHorizontalXL },
  gabriel: {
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
  filters: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto',
    alignItems: 'end',
    gap: tokens.spacingHorizontalL,
    padding: '24px',
    backgroundColor: tokens.colorNeutralBackground1,
    borderTopWidth: '12px',
    borderTopStyle: 'solid',
    borderTopColor: C.green,
    borderRadius: '4px 4px 16px 16px',
    boxShadow: tokens.shadow4,
    // not overlapping: Griffel doesn't keep the order of media queries
    '@media (min-width: 481px) and (max-width: 960px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
    '@media (max-width: 480px)': { gridTemplateColumns: 'minmax(0, 1fr)', padding: '16px' },
  },
  fill: { minWidth: 0, width: '100%' },
  find: { '@media (max-width: 960px)': { gridColumnStart: 1, gridColumnEnd: -1 } },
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
  published: { borderBottomColor: C.yellow },
  storeName: { margin: 0, fontFamily: DISPLAY_FONT, fontWeight: 700, fontSize: '30px', lineHeight: '30px', overflowWrap: 'anywhere' },
  results: { scrollMarginTop: tokens.spacingVerticalL },
  muted: { color: tokens.colorNeutralForeground3 },
  open: { marginTop: tokens.spacingVerticalS },
});

/** Find stores by type, chain, city and/or words of their name or address. State: `rootStore.storeFinder` (StoreFinderStore.js). */
const StoreFinder = observer(function StoreFinder() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { storeFinder: store, navigation } = useRootStore();
  const { stores, loader, narrowHint } = store;
  const root = useRef(null);
  const results = useRef(null);

  // New stores (also from the AI chat), or back from a floor plan: bring the search and its stores into view.
  // On a phone the search fills the screen: only the stores.
  useEffect(() => {
    if (!loader.data) return undefined;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = window.matchMedia('(max-width: 640px)').matches ? results : root;
    const scroll = () => target.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    scroll();
    // The on-screen keyboard that closes meanwhile resizes the page, which can stop the scrolling.
    const view = window.visualViewport;
    const settle = () => view?.removeEventListener('resize', scroll);
    view?.addEventListener('resize', scroll);
    const timer = setTimeout(settle, SETTLE_MS);
    return () => { clearTimeout(timer); settle(); };
  }, [loader.data]);

  const filterProps = (filter) => ({
    filter,
    onSelect: (option) => store.select(filter, option),
    onLeave: () => store.leave(filter),
  });

  return (
    <section ref={root} className={styles.root}>
      <div>
        <div className={styles.intro}>
          <Gabriel className={styles.gabriel} />
          <h2 className={styles.title}>{t('storeFinder.title')}</h2>
        </div>
        <div className={styles.filters}>
          <FilterCombobox label={t('storeFinder.type')} placeholder={t('storeFinder.typePlaceholder')} {...filterProps(store.sector)} />
          <FilterCombobox label={t('storeFinder.chain')} placeholder={t('storeFinder.chainPlaceholder')} {...filterProps(store.chain)} />
          <FilterCombobox label={t('storeFinder.city')} placeholder={t('storeFinder.cityPlaceholder')} {...filterProps(store.city)} />
          <Field label={t('storeFinder.text')}>
            <Input
              size="large"
              className={styles.fill}
              placeholder={t('storeFinder.textPlaceholder')}
              maxLength={100}
              input={{ dir: 'auto', className: styles.fill }}
              value={store.text}
              onChange={(_, d) => store.setText(d.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) store.find(); }}
            />
          </Field>
          <Button className={styles.find} size="large" appearance="primary" icon={<SearchRegular />} disabled={!store.canFind} onClick={store.find}>
            {t('storeFinder.find')}
          </Button>
        </div>
      </div>
      {loader.error && (
        <MessageBar intent="error">
          <MessageBarBody>{t('storeFinder.error', { error: loader.error })}</MessageBarBody>
        </MessageBar>
      )}
      <Text ref={results} className={styles.results} aria-live="polite">
        {!stores && !loader.error && t('storeFinder.start')}
        {stores && (stores.length ? t('storeFinder.found', { count: stores.length }) : t('storeFinder.none'))}
        {narrowHint && `. ${narrowHint}`}
      </Text>
      {stores?.length > 0 && (
        <ul className={styles.list}>
          {stores.map((s) => {
            const published = s.provisionStatus === 'published';
            return (
              <li key={s.id} className={mergeClasses(styles.store, published && styles.published)}>
                <h3 className={styles.storeName}><bdi>{s.name}</bdi></h3>
                {s.sectorName && <Text size={200} className={styles.muted}>{s.sectorName}</Text>}
                {s.address && <Text>{s.address}</Text>}
                {published && (
                  <Button
                    className={styles.open}
                    icon={<FloorPlanIcon />}
                    aria-label={t('storeFinder.enterStoreOf', { name: s.name })}
                    onClick={() => navigation.openFloorPlan(s.id)}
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
