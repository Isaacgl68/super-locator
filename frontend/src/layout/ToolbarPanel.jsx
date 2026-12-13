import React from 'react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { ZoomInRegular, ZoomOutRegular, ZoomFitRegular } from '@fluentui/react-icons';
import { GRID_UNIT_SIZE } from '../model/constants';
import { store } from '../model';
import { observer } from 'mobx-react';

const useStyles = makeStyles({
  root: {
    width: '56px',
    flexShrink: 0,
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: tokens.spacingVerticalM,
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalS,
  },
});

const ToolbarPanel = () => {
  const styles = useStyles();
  return (
    <div className={styles.root}>
      <div className={styles.group}>
        {/* Toolbar content will go here */}
        {['T', 'O', 'O', 'L', 'S'].map((label, i) => (
          <Button key={i} appearance="subtle">{label}</Button>
        ))}
      </div>
      <div className={styles.group}>
        <Tooltip content="Zoom in" relationship="label">
          <Button
            appearance="subtle"
            icon={<ZoomInRegular />}
            onClick={() => store.zoomTo(store.zoomLevel * 1.2)}
          />
        </Tooltip>
        <Tooltip content="Zoom out" relationship="label">
          <Button
            appearance="subtle"
            icon={<ZoomOutRegular />}
            onClick={() => store.zoomTo(store.zoomLevel / 1.2)}
          />
        </Tooltip>
        <Tooltip content="Fit floor" relationship="label">
          <Button
            appearance="subtle"
            icon={<ZoomFitRegular />}
            onClick={() => store.fitFloor(GRID_UNIT_SIZE)}
          />
        </Tooltip>
      </div>
    </div>
  );
};
const ObservedToolbarPanel = observer(ToolbarPanel)
export default ObservedToolbarPanel;
