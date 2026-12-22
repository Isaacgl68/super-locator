import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import CategoryPicker from './CategoryPicker.jsx';
import { pathOf } from './tree.js';

const MAX_NAME = 200; // same limit as the backend

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
  },
});

/**
 * Popup to add a product (product = null) or edit one: name and the sub-category it is in.
 * Closes once the server has saved. Mount it only while open (the form starts from the props on mount).
 * @param {{ id: string, name: string, categoryId: string } | null} product
 * @param {string} categoryId its category (of a new one: where "Add product" was clicked)
 * @param {{ id: string, name: string }} sector the store type
 * @param {{ id: string, name: string, parentId: string|null }[]} categories the categories loaded so
 *   far, with at least its category and those above it
 * @param {(values: { name: string, categoryId: string }) => Promise<any>} onSave saves and closes the popup; rejects on failure
 * @param {() => void} onClose
 */
const ProductDialog = ({ product, categoryId: startCategoryId, sector, categories, onSave, onClose }) => {
  const styles = useStyles();
  const isNew = !product;
  const [name, setName] = useState(product?.name ?? '');
  const [category, setCategory] = useState(() => ({ id: startCategoryId, path: pathOf(categories, startCategoryId) }));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = name.trim();
  const nameError = touched && !trimmed ? 'Enter a name.' : undefined;
  const unchanged = !isNew && trimmed === product.name && category.id === product.categoryId;

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: trimmed, categoryId: category.id });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const title = isNew ? 'Add product' : `Edit ${product.name}`;

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => { if (!d.open && !saving) onClose(); }}>
      <DialogSurface>
        <form onSubmit={submit} noValidate>
          <DialogBody>
            <DialogTitle>{title}</DialogTitle>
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
              <Field label="Sub-category" required>
                <CategoryPicker
                  sectorId={sector.id}
                  selected={category}
                  onSelect={setCategory}
                  accept={(c) => c.parentId !== null}
                />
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

export default ProductDialog;
