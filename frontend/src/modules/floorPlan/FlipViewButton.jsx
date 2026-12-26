import { observer } from 'mobx-react';
import { Button, makeStyles, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { CubeRegular, MapRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import { C } from '../../shared/characters/palette.js';

const PHONE = '@media (max-width: 640px)';

const useStyles = makeStyles({
  root: {
    flexShrink: 0,
    minWidth: 0,
    height: '40px',
    paddingInline: '18px',
    fontSize: '17px',
    fontWeight: tokens.fontWeightBold,
    whiteSpace: 'nowrap',
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: `0 0 0 2px ${C.white}, 0 3px 8px rgba(22, 41, 28, 0.35)`,
    [PHONE]: { paddingInline: '12px' },
  },
  long: { [PHONE]: { display: 'none' } },
  short: { display: 'none', [PHONE]: { display: 'inline' } },
});

/** For the header: flips the store's map between 2D and 3D. What it says is the map it opens. */
const FlipViewButton = observer(function FlipViewButton() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorPlan } = useRootStore();
  const is3d = floorPlan.view === '3d';
  const label = t(is3d ? 'floorPlan.show2d' : 'floorPlan.show3d');
  return (
    <Button className={styles.root} appearance="primary" icon={is3d ? <MapRegular /> : <CubeRegular />} aria-label={label} onClick={floorPlan.flipView}>
      <span className={styles.long}>{label}</span>
      <span className={styles.short}>{is3d ? '2D' : '3D'}</span>
    </Button>
  );
});

export default FlipViewButton;
