import React from 'react';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a store; deletes it on Delete, with its floors and floor plans.
 * @param {{ id: string, name: string }} store
 * @param {(store: any) => Promise<void>} onConfirm deletes it (and closes the popup); rejects on failure
 * @param {() => void} onClose
 */
const DeleteStoreDialog = ({ store, onConfirm, onClose }) => (
  <ConfirmDeleteDialog
    name={store.name}
    message="Its floors and floor plans are deleted too; items placed there are kept, without a place."
    onConfirm={() => onConfirm(store)}
    onClose={onClose}
  />
);

export default DeleteStoreDialog;
