import React from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { CartFilled, MapFilled, PlayFilled, ReplayFilled } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useRootStore } from '../../state/RootStoreContext.js';
import { useShineStyles } from '../../shared/shineStyles.js';
import { C } from '../../shared/characters/palette.js';

const useStyles = makeStyles({
  root: {
    position: 'absolute',
    bottom: '20px',
    insetInline: 0,
    zIndex: 1,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: '14px',
    pointerEvents: 'none', // the map between the buttons can be used
  },
  // The middle is for the buttons on the cart's handle
  aside: { justifyContent: 'flex-start', paddingInline: '20px' },
  button: {
    pointerEvents: 'auto',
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
    ':hover': { backgroundColor: C.pickleDark, color: C.yellow, border: `4px solid ${C.white}`, transform: 'scale(1.06)' },
    ':hover:active': { backgroundColor: C.pickleDark, color: C.yellow, border: `4px solid ${C.white}`, transform: 'scale(0.97)' },
    '& .fui-Button__icon': { width: '38px', height: '38px', fontSize: '38px', color: 'inherit' },
    '@media (prefers-reduced-motion: reduce)': { transitionDuration: '0.01ms' },
  },
  // Beside the play button, and on the way back to the map, not to hide the cart
  small: {
    width: '52px',
    height: '52px',
    minWidth: '52px',
    '& .fui-Button__icon': { width: '26px', height: '26px', fontSize: '26px', color: 'inherit' },
  },
});

/**
 * The round buttons on the map: walk along the dots with a cart (when there is a way), or drive the cart oneself; both always in 3D.
 * On the way: back to the map, and from the dots to drive oneself or the other way round. At the shelf: the same walk again, until it goes back by itself.
 */
const RideButtons = observer(function RideButtons() {
  const styles = useStyles();
  const { shine } = useShineStyles();
  const { t } = useTranslation();
  const { walk } = useRootStore();
  const button = (label, icon, onClick, ...classes) => (
    <Tooltip content={label} relationship="label">
      <Button className={mergeClasses(...classes, styles.button, (walk.ride || walk.canPlay) && icon.type !== PlayFilled && styles.small)}
        shape="circular" icon={icon} onClick={onClick} />
    </Tooltip>
  );
  return (
    <div className={mergeClasses(styles.root, walk.drive && styles.aside)}>
      {walk.ride && button(t('floorPlan.backToMap'), <MapFilled />, walk.backToMap)}
      {walk.canPlay && button(t('floorPlan.walkThere'), <PlayFilled />, walk.play, shine)}
      {walk.trip?.isDone && button(t('floorPlan.walkAgain'), <ReplayFilled />, walk.replay)}
      {walk.canDrive && button(t('floorPlan.drive'), <CartFilled />, walk.startDrive)}
    </div>
  );
});

export default RideButtons;
