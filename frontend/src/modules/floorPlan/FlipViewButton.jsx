import { observer } from 'mobx-react';
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { CubeRegular, MapRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import { C } from '../../shared/characters/palette.js';

const useStyles = makeStyles({
  root: {
    flexShrink: 0,
    minWidth: 0,
    height: '40px',
    paddingInline: '12px',
    fontSize: '17px',
    fontWeight: tokens.fontWeightBold,
    whiteSpace: 'nowrap',
    boxShadow: `0 0 0 2px ${C.white}, 0 3px 8px rgba(22, 41, 28, 0.35)`,
  },
});

/** For the header: flips the store's map between 2D and 3D. Its icon, short text and tooltip are of the map it opens. */
const FlipViewButton = observer(function FlipViewButton() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorPlan } = useRootStore();
  const is3d = floorPlan.view === '3d';
  const label = t(is3d ? 'floorPlan.show2d' : 'floorPlan.show3d');
  return (
    <Tooltip content={label} relationship="label">
      <Button className={styles.root} appearance="primary" shape="circular" icon={is3d ? <MapRegular /> : <CubeRegular />} onClick={floorPlan.flipView}>
        {is3d ? '2D' : '3D'}
      </Button>
    </Tooltip>
  );
});

export default FlipViewButton;
