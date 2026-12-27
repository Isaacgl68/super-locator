import React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { MapFilled, PlayFilled } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useRootStore } from '../../state/RootStoreContext.js';
import { useShineStyles } from '../../shared/shineStyles.js';
import { C } from '../../shared/characters/palette.js';

const useStyles = makeStyles({
  root: {
    position: 'absolute',
    bottom: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 1,
    width: '72px',
    height: '72px',
    minWidth: '72px',
    padding: 0,
    backgroundColor: C.green,
    color: C.yellow,
    borderRadius: tokens.borderRadiusCircular,
    border: `4px solid ${C.white}`,
    boxShadow: tokens.shadow16,
    transitionProperty: 'transform, background-color',
    transitionDuration: tokens.durationFast,
    ':hover': { backgroundColor: C.pickleDark, color: C.yellow, border: `4px solid ${C.white}`, transform: 'translateX(-50%) scale(1.06)' },
    ':hover:active': { backgroundColor: C.pickleDark, color: C.yellow, border: `4px solid ${C.white}`, transform: 'translateX(-50%) scale(0.97)' },
    '& .fui-Button__icon': { width: '38px', height: '38px', fontSize: '38px', color: 'inherit' },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0.01ms' },
  },
  // While walking it is smaller, not to hide the cart
  back: {
    width: '52px',
    height: '52px',
    minWidth: '52px',
    '& .fui-Button__icon': { width: '26px', height: '26px', fontSize: '26px', color: 'inherit' },
  },
});

/** The round button on the map: walk along the dots with a cart (always in 3D), and back to the map. */
const PlayButton = observer(function PlayButton() {
  const styles = useStyles();
  const { shine } = useShineStyles();
  const { t } = useTranslation();
  const { walk } = useRootStore();
  if (!walk.trip && !walk.canPlay) return null;
  return (
    <Tooltip content={t(walk.trip ? 'floorPlan.backToMap' : 'floorPlan.walkThere')} relationship="label">
      <Button className={mergeClasses(!walk.trip && shine, styles.root, walk.trip && styles.back)} shape="circular"
        icon={walk.trip ? <MapFilled /> : <PlayFilled />} onClick={walk.trip ? walk.leave : walk.play} />
    </Tooltip>
  );
});

export default PlayButton;
