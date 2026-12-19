import React, { useMemo, useState } from 'react';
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
import { pathOf, subtreeIds } from './tree.js';

const TOP_LEVEL = ''; // Dropdown option value for "no parent"
const MAX_NAME = 200; // same limit as the backend
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

const useStyles = makeStyles({
  form: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
  },
});

/**
 * Popup to add a category (category = null) or edit one: name and parent (another
 * category of the same type, or top level). The type (retail sector) is fixed: a new
 * category gets the selected one. Closes once the server has saved.
 * Mount it only while open (the form starts from the props on mount).
 * @param {{ id: string, name: string, parentId: string|null } | null} category
 * @param {string|null} [parentId] parent of a new category (Add sub-category)
 * @param {{ id: string, name: string }} sector the selected type
 * @param {{ id: string, name: string, parentId: string|null }[]} categories all categories of that type
 * @param {(category: any) => void} onSaved
 * @param {() => void} onClose
 */
const CategoryDialog = ({ category, parentId: newParentId = null, sector, categories, onSaved, onClose }) => {
  const styles = useStyles();
  const isNew = !category;
  const [name, setName] = useState(category?.name ?? '');
  const [parentId, setParentId] = useState((isNew ? newParentId : category.parentId) ?? TOP_LEVEL);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Possible parents, by full path; not the category itself or anything under it.
  const parents = useMemo(() => {
    const excluded = isNew ? new Set() : subtreeIds(categories, category.id);
    return categories
      .filter((c) => !excluded.has(c.id))
      .map((c) => ({ id: c.id, path: pathOf(categories, c.id) }))
      .sort((a, b) => collator.compare(a.path, b.path));
  }, [categories, category, isNew]);

  const trimmed = name.trim();
  const nameError = touched && !trimmed ? 'Enter a name.' : undefined;
  const unchanged = !isNew && trimmed === category.name && (parentId || null) === category.parentId;
  const parentText = parents.find((p) => p.id === parentId)?.path ?? 'None (top level)';

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      const values = { name: trimmed, parentId: parentId || null };
      const saved = isNew
        ? await Api.createCategory({ ...values, sectorId: sector.id })
        : await Api.updateCategory(category.id, values);
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  let title = `Edit ${category?.name}`;
  if (isNew) title = newParentId ? `Add sub-category to ${pathOf(categories, newParentId)}` : 'Add category';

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
              <Field label="Store type" hint="Each store type has its own categories.">
                <Input value={sector.name} readOnly />
              </Field>
              <Field label="Name" required validationMessage={nameError}>
                <Input
                  value={name}
                  maxLength={MAX_NAME}
                  autoFocus
                  onChange={(_, d) => setName(d.value)}
                  onBlur={() => setTouched(true)}
                />
              </Field>
              <Field label="Parent category">
                <Dropdown
                  selectedOptions={[parentId]}
                  value={parentText}
                  onOptionSelect={(_, d) => setParentId(d.optionValue ?? TOP_LEVEL)}
                >
                  <Option value={TOP_LEVEL}>None (top level)</Option>
                  {parents.map((p) => (
                    <Option key={p.id} value={p.id}>{p.path}</Option>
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

export default CategoryDialog;
