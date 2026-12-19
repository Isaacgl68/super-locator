import React from 'react';
import Api from '../../shared/api.js';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a store; deletes it on Delete, with its floors and floor plans.
 * @param {{ id: string, name: string }} store
 * @param {() => void} onDeleted
 * @param {() => void} onClose
 */
const DeleteStoreDialog = ({ store, onDeleted, onClose }) => (
  <ConfirmDeleteDialog
    name={store.name}
    message="Its floors and floor plans are deleted too; items placed there are kept, without a place."
    onConfirm={() => Api.deleteStore(store.id)}
    onDeleted={onDeleted}
    onClose={onClose}
  />
);

export default DeleteStoreDialog;
