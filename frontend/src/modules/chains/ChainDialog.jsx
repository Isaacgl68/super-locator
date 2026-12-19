import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Option,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import Api from '../../shared/api.js';

const NO_TYPE = ''; // Dropdown option value for "no sector"
const MAX_NAME = 200; // same limit as the backend

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
  },
});

/**
 * Popup to add a chain (chain = null) or edit one. Save submits the form;
 * the popup closes once the server has saved it.
 * Mount it only while open (the form starts from `chain` on mount).
 * @param {{ id: string, name: string, sectorId: string|null } | null} chain
 * @param {{ id: string, name: string }[]} sectors
 * @param {(chain: any) => void} onSaved
 * @param {() => void} onClose
 */
const ChainDialog = ({ chain, sectors, onSaved, onClose }) => {
  const styles = useStyles();
  const isNew = !chain;
  const [name, setName] = useState(chain?.name ?? '');
  const [sectorId, setSectorId] = useState(chain?.sectorId ?? NO_TYPE);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = name.trim();
  const nameError = touched && !trimmed ? 'Enter a name.' : undefined;
  const unchanged = !isNew && trimmed === chain.name && (sectorId || null) === chain.sectorId;

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      const values = { name: trimmed, sectorId: sectorId || null };
      const saved = isNew ? await Api.createChain(values) : await Api.updateChain(chain.id, values);
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const sectorName = sectors.find((t) => t.id === sectorId)?.name ?? 'No type';

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => { if (!d.open && !saving) onClose(); }}>
      <DialogSurface>
        <form onSubmit={submit} noValidate>
          <DialogBody>
            <DialogTitle>{isNew ? 'Add chain' : `Edit ${chain.name}`}</DialogTitle>
            <DialogContent className={styles.form}>
              {error && (
                <MessageBar intent="error">
                  <MessageBarBody>Could not save: {error}</MessageBarBody>
                </MessageBar>
              )}
              <Field label="Name" required validationMessage={nameError}>
                <Input
                  value={name}
                  maxLength={MAX_NAME}
                  autoFocus
                  onChange={(_, d) => setName(d.value)}
                  onBlur={() => setTouched(true)}
                />
              </Field>
              <Field label="Type">
                <Dropdown
                  selectedOptions={[sectorId]}
                  value={sectorName}
                  onOptionSelect={(_, d) => setSectorId(d.optionValue ?? NO_TYPE)}
                >
                  <Option value={NO_TYPE}>No type</Option>
                  {sectors.map((t) => (
                    <Option key={t.id} value={t.id}>{t.name}</Option>
                  ))}
                </Dropdown>
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button appearance="primary" type="submit" disabled={saving || unchanged}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
};

export default ChainDialog;
