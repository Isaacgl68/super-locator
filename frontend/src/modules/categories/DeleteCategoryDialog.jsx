import React from 'react';
import Api from '../../shared/api.js';
import ConfirmDeleteDialog from '../../shared/ConfirmDeleteDialog.jsx';

/**
 * Asks before deleting a category; deletes it on Delete. Its direct sub-categories
 * become top level (with theirs below them); its items stay, without a category.
 * @param {{ id: string, name: string, childCount: number }} category
 * @param {() => void} onDeleted
 * @param {() => void} onClose
 */
const DeleteCategoryDialog = ({ category, onDeleted, onClose }) => {
  const n = category.childCount;
  const subs = n === 0 ? '' : `Its ${n === 1 ? 'sub-category becomes a top-level category' : `${n} sub-categories become top-level categories`}. `;
  return (
    <ConfirmDeleteDialog
      name={category.name}
      message={`${subs}Items in it are kept, without a category.`}
      onConfirm={() => Api.deleteCategory(category.id)}
      onDeleted={onDeleted}
      onClose={onClose}
    />
  );
};

export default DeleteCategoryDialog;
