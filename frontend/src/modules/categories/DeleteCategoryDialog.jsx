import React from 'react';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a category; deletes it on Delete. Its direct sub-categories
 * become top level (with theirs below them); its products and items stay, without a category.
 * @param {{ id: string, name: string, childCount: number, productCount: number }} category
 * @param {(category: any) => Promise<void>} onConfirm deletes it (and closes the popup); rejects on failure
 * @param {() => void} onClose
 */
const DeleteCategoryDialog = ({ category, onConfirm, onClose }) => {
  const n = category.childCount;
  const subs = n === 0 ? '' : `Its ${n === 1 ? 'sub-category becomes a top-level category' : `${n} sub-categories become top-level categories`}. `;
  const kept = category.productCount > 0 ? 'Products and items' : 'Items';
  return (
    <ConfirmDeleteDialog
      name={category.name}
      message={`${subs}${kept} in it are kept, without a category.`}
      onConfirm={() => onConfirm(category)}
      onClose={onClose}
    />
  );
};

export default DeleteCategoryDialog;
