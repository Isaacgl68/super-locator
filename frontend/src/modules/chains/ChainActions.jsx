import React from 'react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { DeleteRegular, EditRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  root: { display: 'flex', columnGap: tokens.spacingHorizontalXXS, flexShrink: 0 },
});

/**
 * Edit / delete icon buttons of one chain (card or table row).
 * @param {{ id: string, name: string }} chain
 * @param {'small'|'medium'} [size]
 * @param {{ onEdit, onDelete }} handlers each called with the chain
 */
const ChainActions = ({ chain, size = 'medium', onEdit, onDelete }) => {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <Tooltip content="Edit" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<EditRegular />} aria-label={`Edit ${chain.name}`}
          onClick={() => onEdit(chain)} />
      </Tooltip>
      <Tooltip content="Delete" relationship="description" withArrow>
        <Button size={size} appearance="subtle" icon={<DeleteRegular />} aria-label={`Delete ${chain.name}`}
          onClick={() => onDelete(chain)} />
      </Tooltip>
    </div>
  );
};

export default ChainActions;
