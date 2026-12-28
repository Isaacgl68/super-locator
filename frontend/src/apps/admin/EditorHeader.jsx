import React from 'react';
import { observer } from 'mobx-react';
import { Button, FluentProvider, Text, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular, OpenRegular } from '@fluentui/react-icons';
import DataLangSwitch from '../../shared/DataLangSwitch.jsx';
import { adminFrameTheme } from '../../shared/adminTheme.js';
import { FloorSelect } from '../../modules/floorEditor';
import { useRootStore } from '../../state/RootStoreContext.js';

const PHONE = '@media (max-width: 640px)';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '48px',
    flexShrink: 0,
    boxSizing: 'border-box',
    paddingInline: tokens.spacingHorizontalS,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground1,
  },
  divider: { width: '1px', height: '20px', flexShrink: 0, backgroundColor: tokens.colorNeutralStroke1 },
  title: { minWidth: 0 },
  id: { flexShrink: 0, color: tokens.colorNeutralForeground3, fontVariantNumeric: 'tabular-nums', [PHONE]: { display: 'none' } },
  end: { flexGrow: 1 },
  userApp: { flexShrink: 0, whiteSpace: 'nowrap', [PHONE]: { display: 'none' } }, // no room: it is in the sidebar too
});

/** Top bar of the floor editor: back to the stores, the store's name and number, its floors, a link to the user app, the data language. */
const EditorHeader = observer(function EditorHeader({ storeId }) {
  const styles = useStyles();
  const { navigation, floorEditor } = useRootStore();
  const { storeInfo } = floorEditor;
  // The last store's info stays until this one's is loaded.
  const name = String(storeInfo?.id) === storeId ? storeInfo.name : 'Floor plan';
  return (
    <FluentProvider theme={adminFrameTheme}>
      <header className={styles.root}>
        <Button appearance="subtle" icon={<ArrowLeftRegular />} onClick={() => navigation.go({})}>Stores</Button>
        <span className={styles.divider} />
        <Text as="h1" size={400} weight="semibold" truncate wrap={false} className={styles.title}>{name}</Text>
        <Text size={200} className={styles.id}>Store #{storeId}</Text>
        <span className={styles.end} />
        <FloorSelect />
        {/* A new tab: unsaved floor plan changes stay here. */}
        <Button
          as="a"
          href="/"
          target="_blank"
          rel="noreferrer"
          appearance="subtle"
          icon={<OpenRegular />}
          aria-label="User app (opens in a new tab)"
          title="Open the user app in a new tab"
          className={styles.userApp}
        >
          User app
        </Button>
        <DataLangSwitch asText confirmLeave={navigation.confirmLeave} />
      </header>
    </FluentProvider>
  );
});

export default EditorHeader;
