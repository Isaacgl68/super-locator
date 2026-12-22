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
import ProvisionStatusDot from './ProvisionStatusDot.jsx';
import { DEFAULT_PROVISION_STATUS, PROVISION_STATUSES, provisionStatusLabel } from './provisionStatus.js';

const NONE = ''; // Dropdown option value for "no chain" / "type from chain"
const MAX_TEXT = 200; // same limit as the backend

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
  },
  row: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    columnGap: tokens.spacingHorizontalM,
  },
  status: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
});

const FIELDS = ['name', 'chainId', 'sectorId', 'address1', 'address2', 'city', 'provisionStatus'];
const TEXT_FIELDS = FIELDS.filter((f) => f !== 'provisionStatus');

// Form state (all strings) <-> API values (text trimmed, '' = null; provisionStatus always set).
const toForm = (store) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, store?.[f] ?? ''])),
  provisionStatus: store?.provisionStatus ?? DEFAULT_PROVISION_STATUS,
});
const toValues = (form) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, form[f].trim() || null])),
  provisionStatus: form.provisionStatus,
});

/**
 * Popup to add a store (store = null) or edit one: name, provision status, chain, type
 * (inherited from the chain unless set), address. Closes once the server has saved it.
 * Mount it only while open (the form starts from `store` on mount).
 * @param {object|null} store a store from GET /stores
 * @param {{ id: string, name: string, sectorId: string|null }[]} chains sorted by name
 * @param {{ id: string, name: string }[]} sectors
 * @param {(values: object) => Promise<any>} onSave creates/updates the store (and closes the popup); rejects on failure
 * @param {() => void} onClose
 */
const StoreDialog = ({ store, chains, sectors, onSave, onClose }) => {
  const styles = useStyles();
  const isNew = !store;
  const [form, setForm] = useState(() => toForm(store));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (field) => (_, d) => setForm((f) => ({ ...f, [field]: d.value }));

  const values = toValues(form);
  const nameError = touched && !values.name ? 'Enter a name.' : undefined;
  const unchanged = !isNew && FIELDS.every((f) => values[f] === store[f]);

  const sectorName = (id) => sectors.find((t) => t.id === id)?.name;
  const chain = chains.find((c) => c.id === form.chainId);
  // What "no own type" means: the chain's type, or none without a chain / chain type.
  const inheritLabel = chain
    ? `From chain (${sectorName(chain.sectorId) ?? 'no type'})`
    : 'No type';

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!values.name || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(values);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const text = (field, label, props = {}) => (
    <Field label={label} {...props.field}>
      <Input value={form[field]} maxLength={MAX_TEXT} onChange={set(field)} {...props.input} />
    </Field>
  );

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => { if (!d.open && !saving) onClose(); }}>
      <DialogSurface>
        <form onSubmit={submit} noValidate>
          <DialogBody>
            <DialogTitle>{isNew ? 'Add store' : `Edit ${store.name}`}</DialogTitle>
            <DialogContent className={styles.form}>
              {error && (
                <MessageBar intent="error">
                  <MessageBarBody>Could not save: {error}</MessageBarBody>
                </MessageBar>
              )}
              <div className={styles.row}>
                {text('name', 'Name', {
                  field: { required: true, validationMessage: nameError },
                  input: { autoFocus: true, onBlur: () => setTouched(true) },
                })}
                <Field label="Status">
                  <Dropdown
                    selectedOptions={[form.provisionStatus]}
                    value={provisionStatusLabel(form.provisionStatus)}
                    button={{
                      children: (
                        <span className={styles.status}>
                          <ProvisionStatusDot status={form.provisionStatus} decorative />
                          {provisionStatusLabel(form.provisionStatus)}
                        </span>
                      ),
                    }}
                    onOptionSelect={(_, d) => d.optionValue && set('provisionStatus')(null, { value: d.optionValue })}
                  >
                    {PROVISION_STATUSES.map((o) => (
                      <Option key={o.value} value={o.value} text={o.label}>
                        <span className={styles.status}>
                          <ProvisionStatusDot status={o.value} decorative />
                          {o.label}
                        </span>
                      </Option>
                    ))}
                  </Dropdown>
                </Field>
              </div>
              <div className={styles.row}>
                <Field label="Chain">
                  <Dropdown
                    selectedOptions={[form.chainId]}
                    value={chain?.name ?? 'No chain'}
                    onOptionSelect={(_, d) => set('chainId')(null, { value: d.optionValue ?? NONE })}
                  >
                    <Option value={NONE}>No chain</Option>
                    {chains.map((c) => (
                      <Option key={c.id} value={c.id}>{c.name}</Option>
                    ))}
                  </Dropdown>
                </Field>
                <Field label="Type" hint={form.sectorId && chain ? "Overrides the chain's type" : undefined}>
                  <Dropdown
                    selectedOptions={[form.sectorId]}
                    value={sectorName(form.sectorId) ?? inheritLabel}
                    onOptionSelect={(_, d) => set('sectorId')(null, { value: d.optionValue ?? NONE })}
                  >
                    <Option value={NONE}>{inheritLabel}</Option>
                    {sectors.map((t) => (
                      <Option key={t.id} value={t.id}>{t.name}</Option>
                    ))}
                  </Dropdown>
                </Field>
              </div>
              {text('address1', 'Address 1')}
              {text('address2', 'Address 2')}
              {text('city', 'City')}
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

export default StoreDialog;
