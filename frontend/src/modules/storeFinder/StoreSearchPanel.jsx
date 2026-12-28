import React, { useEffect, useRef } from 'react';
import { observer } from 'mobx-react';
import { Button, Field, Input, MessageBar, MessageBarBody, Text, makeStyles, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { SearchRegular } from '@fluentui/react-icons';
import HelperPanel from '../../shared/HelperPanel.jsx';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import { C } from '../../shared/characters/palette.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import FilterCombobox from './FilterCombobox.jsx';

const useStyles = makeStyles({
  fields: {
    flex: '0 1 auto',
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalL,
  },
  hint: { color: tokens.colorNeutralForeground3 },
  fill: { minWidth: 0, width: '100%' },
  // Always in view, also when the fields scroll
  foot: {
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
    paddingInline: tokens.spacingHorizontalL,
    paddingBlock: `${tokens.spacingVerticalS} ${tokens.spacingVerticalL}`,
  },
});

/** The search fields, mounted while the panel is open. */
const SearchForm = observer(function SearchForm() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { storeFinder: store } = useRootStore();
  const { loader } = store;
  const fields = useRef(null);

  // Ready to type. Not on a touch screen: the on-screen keyboard would cover the fields.
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) fields.current.querySelector('input').focus();
  }, []);

  const filterProps = (filter) => ({
    filter,
    onSelect: (option) => store.select(filter, option),
    onLeave: () => store.leave(filter),
  });

  return (
    <>
      <div ref={fields} className={styles.fields}>
        <Text className={styles.hint}>{t('storeFinder.start')}</Text>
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
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) store.search(); }}
          />
        </Field>
      </div>
      <div className={styles.foot}>
        <div aria-live="polite">
          {loader.error && (
            <MessageBar intent="error" layout="multiline">
              <MessageBarBody>{t('storeFinder.error', { error: loader.error })}</MessageBarBody>
            </MessageBar>
          )}
          {!loader.error && store.stores?.length === 0 && <Text weight="semibold">{t('storeFinder.none')}</Text>}
        </div>
        <Button size="large" appearance="primary" icon={<SearchRegular />} disabled={!store.canFind} onClick={store.search}>
          {t('storeFinder.find')}
        </Button>
      </div>
    </>
  );
});

/** Grandpa Gabriel's popup with the search fields, like the AI chat's. It closes when stores are found: they are listed on the page (StoreFinder.jsx). */
const StoreSearchPanel = observer(function StoreSearchPanel() {
  const { t } = useTranslation();
  const { storeFinder: store } = useRootStore();
  if (!store.isOpen) return null;
  return (
    <HelperPanel
      helper={{ name: t('storeFinder.gabriel'), color: C.yellow, avatar: (className) => <Gabriel className={className} /> }}
      subtitle={t('storeFinder.panel')}
      onClose={store.close}
    >
      <SearchForm />
    </HelperPanel>
  );
});

export default StoreSearchPanel;
