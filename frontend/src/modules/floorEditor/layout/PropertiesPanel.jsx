import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  Caption1,
  Field,
  Input,
  Subtitle2,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { observer } from 'mobx-react';
import { store } from '../model';
import TypeSelect from '../components/TypeSelect';
import { MAX_FLOOR_SIZE } from '../model/constants';

const SIZE_HINT = `Whole number, 1–${MAX_FLOOR_SIZE}`;
const validSize = (text) => {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_FLOOR_SIZE;
};

const fmt = (n) => Math.round(n * 100) / 100;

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

  const sel = store.selectedItem;
  const [rotationDraft, setRotationDraft] = useState(null);

  const update = (patch) => store.setFloorData({ ...store.floorData, ...patch });

  // Size fields keep the raw text locally so the user can clear / retype digits;
  // only whole numbers 1..MAX_FLOOR_SIZE are committed to the store.
  const [drafts, setDrafts] = useState({});
  const sizeInvalid = (key) => drafts[key] !== undefined && !validSize(drafts[key]);
  const sizeFieldProps = (key) => ({
    validationState: sizeInvalid(key) ? 'error' : 'none',
    validationMessage: sizeInvalid(key) ? `${SIZE_HINT} (not saved)` : undefined,
  });
  const numberProps = (key) => ({
    type: 'number',
    disabled: !store.editable,
    min: 1,
    max: MAX_FLOOR_SIZE,
    step: 1,
    value: drafts[key] ?? String(store.floorData?.[key] ?? ''),
    onChange: (e, data) => {
      setDrafts((d) => ({ ...d, [key]: data.value }));
      if (validSize(data.value)) update({ [key]: Number(data.value) });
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
                  disabled={!store.editable}
                  value={store.floorData?.name || ''}
                  onChange={(e, data) => update({ name: data.value })}
                />
              </Field>
              <Field label="Width" hint={SIZE_HINT} {...sizeFieldProps('width')}>
                <Input {...numberProps('width')} />
              </Field>
              <Field label="Height" hint={SIZE_HINT} {...sizeFieldProps('height')}>
                <Input {...numberProps('height')} />
              </Field>
            </AccordionPanel>
          </AccordionItem>

          <AccordionItem value="selected">
            <AccordionHeader>Selected</AccordionHeader>
            <AccordionPanel className={styles.panel}>
              {sel ? (
                <>
                  <Field label="Name">
                    <Input
                      disabled={!store.editable}
                      value={sel.name ?? ''}
                      onChange={(e, data) => store.updatePlanItem(sel.id, { name: data.value })}
                    />
                  </Field>
                  <Field label="Type">
                    <TypeSelect
                      types={store.floorItemTypes}
                      value={sel.type}
                      disabled={!store.editable}
                      onChange={(type) => store.updatePlanItem(sel.id, { type })}
                    />
                  </Field>
                  <Subtitle2 className={styles.groupTitle}>Position (grid units)</Subtitle2>
                  <Field label="X / Y">
                    <Input value={`${fmt(sel.x)} / ${fmt(sel.y)}`} readOnly />
                  </Field>
                  <Field label="Width / Height">
                    <Input value={`${fmt(sel.width)} / ${fmt(sel.height)}`} readOnly />
                  </Field>
                  <Field label="Rotation (°)">
                    <Input
                      type="number"
                      step={15}
                      disabled={!store.editable}
                      value={rotationDraft ?? String(fmt(sel.rotation))}
                      onChange={(e, data) => {
                        setRotationDraft(data.value);
                        const n = Number(data.value);
                        if (data.value !== '' && Number.isFinite(n)) {
                          store.rotatePlanItem(sel.id, n);
                        }
                      }}
                      onBlur={() => setRotationDraft(null)}
                    />
                  </Field>
                </>
              ) : (
                <Caption1 className={styles.groupTitle}>Click an item on the floor to select it.</Caption1>
              )}
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
    </div>
  );
};
const ObservedPropertiesPanel = observer(PropertiesPanel)
export default ObservedPropertiesPanel;
