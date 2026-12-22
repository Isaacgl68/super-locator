import React from 'react';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/** Asks before deleting a product; `onConfirm(product)` deletes it and closes the popup, rejects on failure. */
const DeleteProductDialog = ({ product, onConfirm, onClose }) => (
  <ConfirmDeleteDialog
    name={product.name}
    message="The product is removed from its category."
    onConfirm={() => onConfirm(product)}
    onClose={onClose}
  />
);

export default DeleteProductDialog;
