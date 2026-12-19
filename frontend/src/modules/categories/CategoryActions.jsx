import React from 'react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  root: { display: 'flex', columnGap: tokens.spacingHorizontalXXS, flexShrink: 0 },
});

/**
 * Add sub-category / edit / delete icon buttons of one category.
 * @param {{ id: string, name: string }} category
 * @param {'small'|'medium'} [size]
 * @param {{ onAddSub, onEdit, onDelete }} handlers each called with the category
 */
const CategoryActions = ({ category, size = 'medium', onAddSub, onEdit, onDelete }) => {
  const styles = useStyles();
  const { name } = category;
  return (
    <div className={styles.root}>
      <Tooltip content="Add sub-category" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<AddRegular />} aria-label={`Add sub-category to ${name}`}
          onClick={() => onAddSub(category)} />
      </Tooltip>
      <Tooltip content="Edit" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${name}`}
          onClick={() => onEdit(category)} />
      </Tooltip>
      <Tooltip content="Delete" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${name}`}
          onClick={() => onDelete(category)} />
      </Tooltip>
    </div>
  );
};

export default CategoryActions;
