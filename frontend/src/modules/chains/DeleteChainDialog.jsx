import React from 'react';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a chain; deletes it on Delete. Its stores are kept, without a chain.
 * @param {{ id: string, name: string, storeCount: number }} chain
 * @param {(chain: any) => Promise<void>} onConfirm deletes it (and closes the popup); rejects on failure
 * @param {() => void} onClose
 */
const DeleteChainDialog = ({ chain, onConfirm, onClose }) => {
  const n = chain.storeCount;
  return (
    <ConfirmDeleteDialog
      name={chain.name}
      message={n === 0 ? 'This chain has no stores.' : `Its ${n === 1 ? 'store is' : `${n} stores are`} kept, without a chain.`}
      onConfirm={() => onConfirm(chain)}
      onClose={onClose}
    />
  );
};

export default DeleteChainDialog;
