import React from 'react';
import { Text, makeStyles, tokens } from '@fluentui/react-components';
import ProvisionStatusDot from './ProvisionStatusDot.jsx';
import { provisionStatusLabel } from './provisionStatus.js';

const useStyles = makeStyles({
  root: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS, color: tokens.colorNeutralForeground2 },
});

/** A store's provision status in words, with its colored dot. */
const ProvisionStatus = ({ status }) => {
  const styles = useStyles();
  return (
    <span className={styles.root}>
      <ProvisionStatusDot status={status} />
      <Text size={200}>{provisionStatusLabel(status)}</Text>
    </span>
  );
};

export default ProvisionStatus;
