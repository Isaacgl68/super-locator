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
import { byName, pathOf } from './tree.js';

const TOP_LEVEL = { id: '', path: 'None (top level)' };
const MAX_NAME = 200; // same limit as the backend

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
 * @param {string|null} [parentId] its parent (of a new one: where "Add sub-category" was clicked)
 * @param {{ id: string, name: string }} sector the selected type
 * @param {{ id: string, name: string, parentId: string|null }[]} categories the categories of that type loaded
 *   so far, with all the top-level ones (the possible parents)
 * @param {(values: { name: string, parentId: string|null }) => Promise<any>} onSave creates (in `sector`)/updates the category and closes the popup; rejects on failure
 * @param {() => void} onClose
 */
const CategoryDialog = ({ category, parentId: startParentId = null, sector, categories, onSave, onClose }) => {
  const styles = useStyles();
  const isNew = !category;
  const [name, setName] = useState(category?.name ?? '');
  const [parent, setParent] = useState(() => (
    startParentId ? { id: startParentId, path: pathOf(categories, startParentId) } : TOP_LEVEL
  ));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const trimmed = name.trim();
  const nameError = touched && !trimmed ? 'Enter a name.' : undefined;
  const unchanged = !isNew && trimmed === category.name && (parent.id || null) === category.parentId;
  // The levels are fixed (category › sub-category › product): a parent is a top-level category, a category with
  // sub-categories stays top level and one with products stays under another.
  const fixed = !isNew && category.childCount > 0;
  const parents = [
    ...(category?.productCount > 0 && category.parentId ? [] : [TOP_LEVEL]),
    ...categories.filter((c) => !c.parentId && c.id !== category?.id).sort(byName).map((c) => ({ id: c.id, path: c.name })),
  ];

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ name: trimmed, parentId: parent.id || null });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  let title = `Edit ${category?.name}`;
  if (isNew) title = startParentId ? `Add sub-category to ${pathOf(categories, startParentId)}` : 'Add category';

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
              <Field
                label="Parent category"
                hint={fixed ? 'It has sub-categories, so it stays at the top level.' : undefined}
              >
                <Dropdown
                  disabled={fixed}
                  selectedOptions={[parent.id]}
                  value={parent.path}
                  onOptionSelect={(_, d) => setParent(parents.find((p) => p.id === d.optionValue) ?? parent)}
                >
                  {parents.map((p) => <Option key={p.id} value={p.id}>{p.path}</Option>)}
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
