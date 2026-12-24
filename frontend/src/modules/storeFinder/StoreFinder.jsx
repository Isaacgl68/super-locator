import React from 'react';
import { observer } from 'mobx-react';
import {
  Button, Card, CardHeader, Field, Input, MessageBar, MessageBarBody, Text, Title2, Tooltip, makeStyles, tokens,
} from '@fluentui/react-components';
import { BuildingShopRegular, MapRegular, SearchRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import FilterCombobox from './FilterCombobox.jsx';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalL,
    width: '100%',
    maxWidth: '1080px',
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: tokens.spacingHorizontalL,
  },
  list: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))',
    gap: tokens.spacingHorizontalL,
  },
  icon: { fontSize: '32px', color: tokens.colorBrandForeground1 },
});

/** Find stores by type, chain, city and/or words of their name or address. State: `rootStore.storeFinder` (StoreFinderStore.js). */
const StoreFinder = observer(function StoreFinder() {
  const styles = useStyles();
  const { storeFinder: store, navigation } = useRootStore();
  const { stores, loader, narrowHint } = store;

  const filterProps = (filter) => ({
    filter,
    onSelect: (option) => store.select(filter, option),
    onLeave: () => store.leave(filter),
  });

  return (
    <section className={styles.root}>
      <Title2 as="h2">Find a store</Title2>
      <div className={styles.filters}>
        <FilterCombobox label="Store type" placeholder="Select store type" {...filterProps(store.sector)} />
        <FilterCombobox label="Chain" placeholder="Select chain" {...filterProps(store.chain)} />
        <FilterCombobox label="City" placeholder="Select city" {...filterProps(store.city)} />
        <Field label="Name or address">
          <Input
            placeholder="Type a name or address"
            maxLength={100}
            input={{ dir: 'auto' }}
            value={store.text}
            onChange={(_, d) => store.setText(d.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) store.find(); }}
          />
        </Field>
        <Button appearance="primary" icon={<SearchRegular />} disabled={!store.canFind} onClick={store.find}>
          Find
        </Button>
      </div>
      {loader.error && (
        <MessageBar intent="error">
          <MessageBarBody>Could not find stores: {loader.error}</MessageBarBody>
        </MessageBar>
      )}
      <Text aria-live="polite">
        {!stores && !loader.error && 'Select a store type, a chain or a city, or type a name or address (one or more), then Find.'}
        {stores && (stores.length ? `${stores.length} ${stores.length === 1 ? 'store' : 'stores'} found` : 'No stores found.')}
        {narrowHint && `. ${narrowHint}`}
      </Text>
      {stores?.length > 0 && (
        <div className={styles.list}>
          {stores.map((s) => (
            <Card key={s.id}>
              <CardHeader
                image={<BuildingShopRegular className={styles.icon} />}
                header={<Text weight="semibold">{s.name}</Text>}
                description={<Text size={200}>{[s.sectorName, s.address].filter(Boolean).join(' · ')}</Text>}
                action={s.provisionStatus === 'published' ? (
                  <Tooltip content="Floor plan" relationship="description">
                    <Button
                      appearance="subtle"
                      icon={<MapRegular />}
                      aria-label={`Floor plan of ${s.name}`}
                      onClick={() => navigation.openFloorPlan(s.id)}
                    />
                  </Tooltip>
                ) : undefined}
              />
            </Card>
          ))}
        </div>
      )}
    </section>
  );
});

export default StoreFinder;
