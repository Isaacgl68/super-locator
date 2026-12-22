import React from 'react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';

const useStyles = makeStyles({
  root: { display: 'flex', columnGap: tokens.spacingHorizontalXXS, flexShrink: 0 },
});

/**
 * Add / edit / delete icon buttons of one category. The levels are fixed (category › sub-category › product), so
 * Add makes a sub-category in a top-level category and a product in a sub-category.
 * @param {{ id: string, name: string, parentId: string|null }} category
 * @param {'small'|'medium'} [size]
 */
const CategoryActions = ({ category, size = 'medium' }) => {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  const { name } = category;
  const isSub = category.parentId !== null;
  return (
    <div className={styles.root}>
      <Tooltip content={isSub ? 'Add product' : 'Add sub-category'} relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<AddRegular />}
          aria-label={`${isSub ? 'Add product' : 'Add sub-category'} to ${name}`}
          onClick={() => (isSub ? store.openAddProduct : store.openAddSub)(category)} />
      </Tooltip>
      <Tooltip content="Edit" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${name}`}
          onClick={() => store.openEdit(category)} />
      </Tooltip>
      <Tooltip content="Delete" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${name}`}
          onClick={() => store.openDelete(category)} />
      </Tooltip>
    </div>
  );
};

export default CategoryActions;
