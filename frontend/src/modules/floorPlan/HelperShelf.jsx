import React from 'react';
import { observer } from 'mobx-react';
import { Button, Text, makeStyles, mergeClasses } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import Shimi from '../../shared/characters/Shimi.jsx';
import { useShineStyles } from '../../shared/shineStyles.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import CatalogDropdown from './CatalogDropdown.jsx';

const NARROW = '@media (max-width: 960px)'; // as in UserHeader

const useStyles = makeStyles({
  root: { flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', columnGap: '6px' },
  // Stands on the header's green edge
  character: {
    alignSelf: 'flex-end',
    flexShrink: 0,
    display: 'block',
    width: '45px',
    height: '50px',
    [NARROW]: { width: '38px', height: '42px' },
  },
  second: { marginInlineStart: '18px', [NARROW]: { marginInlineStart: '4px' } },
  ask: {
    flexShrink: 0,
    height: '40px',
    '@media (min-width: 641px)': { whiteSpace: 'nowrap' },
    '@media (min-width: 641px) and (max-width: 960px)': { minWidth: 0, paddingInline: '12px', fontSize: '16px' },
    // Two lines, to leave room for the search
    '@media (max-width: 640px)': { minWidth: 0, width: 'min-content', paddingInline: '10px', paddingBlock: 0, fontSize: '14px', lineHeight: '17px' },
  },
  askText: { '@media (max-width: 640px)': { display: 'block', width: 'max-content', maxWidth: '6.6em', textWrap: 'balance' } },
  search: { flex: 1, minWidth: 0 },
});

/** The helpers of the floor plan page, in the header: ask Shimi (the AI chat), or search with Grandpa Gabriel (the drop-down). */
const HelperShelf = observer(function HelperShelf() {
  const styles = useStyles();
  const { shine } = useShineStyles();
  const { t } = useTranslation();
  const { floorPlan: { tree }, itemChat } = useRootStore();
  return (
    <section className={styles.root} aria-label={t('floorPlan.helpers')}>
      <Shimi className={styles.character} />
      <Button className={mergeClasses(!itemChat.isOpen && shine, styles.ask)} appearance="primary" size="large" aria-expanded={itemChat.isOpen}
        onClick={itemChat.isOpen ? itemChat.close : itemChat.open}>
        <span className={styles.askText}>{t('floorPlan.askShimi')}</span>
      </Button>
      <Gabriel className={mergeClasses(styles.character, styles.second)} />
      <div className={styles.search}>
        {tree ? <CatalogDropdown /> : <Text>{t('floorPlan.noType')}</Text>}
      </div>
    </section>
  );
});

export default HelperShelf;
