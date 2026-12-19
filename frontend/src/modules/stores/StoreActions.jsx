import React from 'react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { DeleteRegular, EditRegular, MapRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  root: { display: 'flex', columnGap: tokens.spacingHorizontalXXS, flexShrink: 0 },
});

/**
 * Floor plan / edit / delete icon buttons of one store (card or table row).
 * @param {{ id: string, name: string }} store
 * @param {'small'|'medium'} [size]
 * @param {{ onOpenFloorEditor, onEdit, onDelete }} handlers: the floor editor gets the store id, the others the store
 */
const StoreActions = ({ store, size = 'medium', onOpenFloorEditor, onEdit, onDelete }) => {
  const styles = useStyles();
  const { name } = store;
  return (
    <div className={styles.root}>
      <Tooltip content="Floor plan" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<MapRegular />} aria-label={`Floor plan of ${name}`}
          onClick={() => onOpenFloorEditor(store.id)} />
      </Tooltip>
      <Tooltip content="Edit" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${name}`}
          onClick={() => onEdit(store)} />
      </Tooltip>
      <Tooltip content="Delete" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${name}`}
          onClick={() => onDelete(store)} />
      </Tooltip>
    </div>
  );
};

export default StoreActions;
