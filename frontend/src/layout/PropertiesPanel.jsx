import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  Field,
  Input,
  Subtitle2,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { store } from '../model';

const useStyles = makeStyles({
  root: {
    width: '260px',
    flexShrink: 0,
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: tokens.colorNeutralBackground2,
    borderLeft: `1px solid ${tokens.colorNeutralStroke2}`,
    display: 'flex',
    flexDirection: 'column',
    textAlign: 'start',
  },
  header: {
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  content: {
    flex: 1,
    overflowY: 'auto',
    padding: tokens.spacingHorizontalS,
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    paddingBottom: tokens.spacingVerticalM,
  },
  groupTitle: {
    color: tokens.colorNeutralForeground3,
  },
});

const PropertiesPanel = () => {
  const styles = useStyles();

  useEffect(() => {
    // Initialize the store if floorData is not set
    if (!store.floorData) {
      store.init();
    }
  }, []);

  const update = (patch) => store.setFloorData({ ...store.floorData, ...patch });

  // Number fields keep the raw text locally so the user can clear / retype digits;
  // only valid positive numbers are committed to the store.
  const [drafts, setDrafts] = useState({});
  const numberProps = (key) => ({
    type: 'number',
    min: 1,
    value: drafts[key] ?? String(store.floorData?.[key] ?? ''),
    onChange: (e, data) => {
      setDrafts((d) => ({ ...d, [key]: data.value }));
      const n = Number(data.value);
      if (data.value !== '' && Number.isFinite(n) && n > 0) update({ [key]: n });
    },
    onBlur: () => setDrafts((d) => {
      const { [key]: _discard, ...rest } = d;
      return rest;
    }),
  });

  return (
    <div className={styles.root}>
      <Subtitle2 className={styles.header}>Properties</Subtitle2>
      <div className={styles.content}>
        <Accordion multiple collapsible defaultOpenItems={['floor', 'selected']}>
          <AccordionItem value="floor">
            <AccordionHeader>Floor</AccordionHeader>
            <AccordionPanel className={styles.panel}>
              <Field label="Name">
                <Input
                  value={store.floorData?.name || ''}
                  onChange={(e, data) => update({ name: data.value })}
                />
              </Field>
              <Field label="Width">
                <Input {...numberProps('width')} />
              </Field>
              <Field label="Height">
                <Input {...numberProps('height')} />
              </Field>
            </AccordionPanel>
          </AccordionItem>

          <AccordionItem value="selected">
            <AccordionHeader>Selected</AccordionHeader>
            <AccordionPanel className={styles.panel}>
              <Subtitle2 className={styles.groupTitle}>Dimensions</Subtitle2>
              <Field label="Width">
                <Input value="100%" readOnly />
              </Field>
              <Field label="Height">
                <Input value="auto" readOnly />
              </Field>
              <Subtitle2 className={styles.groupTitle}>Appearance</Subtitle2>
              <Field label="Color">
                <Input value="#ffffff" readOnly />
              </Field>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
};
const ObservedPropertiesPanel = observer(PropertiesPanel)
export default ObservedPropertiesPanel;
