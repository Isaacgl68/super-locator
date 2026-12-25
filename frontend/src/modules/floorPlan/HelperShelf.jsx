import React from 'react';
import { observer } from 'mobx-react';
import { Button, Text, makeStyles } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import Gabriel from '../../shared/characters/Gabriel.jsx';
import Shimi from '../../shared/characters/Shimi.jsx';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import CatalogDropdown from './CatalogDropdown.jsx';

const NARROW = '@media (max-width: 860px)';

const useStyles = makeStyles({
  root: {
    flexShrink: 0,
    backgroundColor: C.yellow,
    color: C.ink,
    borderBottomWidth: '8px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.green, // the edge of a shelf
    [NARROW]: { paddingBottom: '8px' },
  },
  inner: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: '1128px',
    marginInline: 'auto',
    paddingInline: '24px',
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: '32px',
    [NARROW]: { paddingInline: '16px', columnGap: '12px' },
  },
  // In a row on the shelf; on a narrow screen the button is below, and the helper stands on it
  helper: {
    display: 'flex',
    alignItems: 'center',
    columnGap: '12px',
    minWidth: 0,
    [NARROW]: { flexWrap: 'wrap', columnGap: '8px' },
  },
  character: {
    alignSelf: 'flex-end',
    flexShrink: 0,
    display: 'block',
    width: '76px',
    height: '84px',
    [NARROW]: { width: '50px', height: '55px' },
  },
  texts: { minWidth: 0, flexShrink: 0, maxWidth: '45%', [NARROW]: { flexShrink: 1, flexGrow: 1, flexBasis: 0, maxWidth: 'none' } },
  name: {
    margin: 0,
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: '28px',
    lineHeight: '28px',
    [NARROW]: { fontSize: '24px', lineHeight: '22px' },
  },
  role: { [NARROW]: { display: 'none' } },
  action: { flexShrink: 0, whiteSpace: 'nowrap', [NARROW]: { width: '100%', paddingInline: '4px' } },
  search: { flex: 1, minWidth: 0, [NARROW]: { flexBasis: '100%' } },
});

/** Top of the floor plan page, a small version of the home page's shelf: ask Shimi (the AI chat), or search with Grandpa Gabriel (the drop-down). */
const HelperShelf = observer(function HelperShelf() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorPlan: { tree }, itemChat } = useRootStore();
  return (
    <section className={styles.root} aria-label={t('floorPlan.helpers')}>
      <div className={styles.inner}>
        <div className={styles.helper}>
          <Shimi className={styles.character} />
          <div className={styles.texts}>
            <h2 className={styles.name}>{t('chat.shimi')}</h2>
            <Text className={styles.role}>{t('floorPlan.shimiRole')}</Text>
          </div>
          <Button className={styles.action} appearance="primary" size="large" aria-expanded={itemChat.isOpen}
            onClick={itemChat.isOpen ? itemChat.close : itemChat.open}>
            {t('chat.askShimi')}
          </Button>
        </div>
        <div className={styles.helper}>
          <Gabriel className={styles.character} />
          <div className={styles.texts}>
            <h2 className={styles.name}>{t('floorPlan.gabriel')}</h2>
            <Text className={styles.role}>{t('floorPlan.gabrielRole')}</Text>
          </div>
          <div className={styles.search}>
            {tree ? <CatalogDropdown /> : <Text>{t('floorPlan.noType')}</Text>}
          </div>
        </div>
      </div>
    </section>
  );
});

export default HelperShelf;
