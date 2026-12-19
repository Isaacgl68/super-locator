import React from 'react';
import Api from '../../shared/api.js';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a chain; deletes it on Delete. Its stores are kept, without a chain.
 * @param {{ id: string, name: string, storeCount: number }} chain
 * @param {() => void} onDeleted
 * @param {() => void} onClose
 */
const DeleteChainDialog = ({ chain, onDeleted, onClose }) => {
  const n = chain.storeCount;
  return (
    <ConfirmDeleteDialog
      name={chain.name}
      message={n === 0 ? 'This chain has no stores.' : `Its ${n === 1 ? 'store is' : `${n} stores are`} kept, without a chain.`}
      onConfirm={() => Api.deleteChain(chain.id)}
      onDeleted={onDeleted}
      onClose={onClose}
    />
  );
};

export default DeleteChainDialog;
