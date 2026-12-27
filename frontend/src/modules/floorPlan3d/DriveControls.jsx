import React, { useEffect } from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { ArrowTurnUpLeftFilled, ArrowUpFilled, IconDirectionContextProvider, PauseFilled } from '@fluentui/react-icons';
import { reaction } from 'mobx';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { C } from '../../shared/characters/palette.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import { handleOnScreen } from './scene/flight.js';

const SIZE = 60; // px, of a button
const SIDE = 0.54; // units from the middle of the handle: on its ends
const BOTTOM = 8; // px left free below them
const LEFT = 1;
const RIGHT = -1;
const LTR = { textDirection: 'ltr' };
// By place on the keyboard, so they work with a Hebrew one too
const TURN_KEYS = { KeyA: LEFT, ArrowLeft: LEFT, KeyD: RIGHT, ArrowRight: RIGHT };
const TYPING = 'input, textarea, select, [contenteditable], [role="combobox"], [role="tree"], [role="listbox"], [role="radio"]';

const useStyles = makeStyles({
  root: {
    animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
    animationDuration: tokens.durationSlow,
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' },
  },
  button: {
    position: 'absolute',
    boxSizing: 'border-box',
    width: `${SIZE}px`,
    height: `${SIZE}px`,
    marginLeft: `${-SIZE / 2}px /* @noflip */`,
    marginTop: `${-SIZE / 2}px`,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: 'inherit',
    fontSize: '26px',
    lineHeight: 1,
    color: C.ink,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    border: `3px solid ${C.green}`,
    borderRadius: tokens.borderRadiusCircular,
    boxShadow: tokens.shadow8,
    cursor: 'pointer',
    // A long press turns, it doesn't select or open a menu
    touchAction: 'none',
    userSelect: 'none',
    WebkitTouchCallout: 'none',
    WebkitTapHighlightColor: 'transparent',
    ':focus-visible': { outline: `3px solid ${C.ink}`, outlineOffset: '2px' },
  },
  on: { backgroundColor: C.green, color: C.yellow, border: `3px solid ${C.white}` },
  mirrored: { transform: 'scaleX(-1)' },
  key: { fontSize: '13px', fontWeight: tokens.fontWeightBold, '@media (hover: none)': { display: 'none' } },
});

/** W (or up) = go / stop, S (or down) = stop, A / D (or left / right) = turn while pressed. */
function useKeys(drive) {
  useEffect(() => {
    let pressed = null;
    const onDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.(TYPING)) return;
      const side = TURN_KEYS[e.code];
      const move = { KeyW: drive.toggle, ArrowUp: drive.toggle, KeyS: drive.stop, ArrowDown: drive.stop }[e.code];
      if (!side && !move) return;
      e.preventDefault();
      if (e.repeat) return;
      if (move) move();
      else {
        pressed = e.code;
        drive.press(side);
      }
    };
    const onUp = (e) => {
      if (e.code !== pressed) return;
      pressed = null;
      drive.release();
    };
    // Another window: its keys aren't heard any more
    const onBlur = () => {
      pressed = null;
      drive.release();
      drive.stop();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [drive]);
}

/**
 * The buttons on the handle of the cart that the user drives, shown when the camera is there (`drive.isReady`): the middle = go / stop, the sides = turn while pressed.
 * @param {import('../walk/Drive.js').default} drive
 * @param {{ width: number, height: number }} size of the canvas in px
 */
const DriveControls = observer(function DriveControls({ drive, size }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { floorEditor } = useRootStore();
  useKeys(drive);
  // Found: the keys are for the cart again, not for the search field
  useEffect(() => reaction(() => floorEditor.finding, () => setTimeout(() => document.activeElement?.blur())), [floorEditor]);
  const handle = handleOnScreen(size);
  const top = Math.min(handle.y, size.height - BOTTOM - SIZE / 2);
  const middle = size.width / 2;
  const aside = Math.min(Math.max(SIDE * handle.perUnit, SIZE * 1.3), middle - SIZE / 2 - 6);

  const turnButton = (side, label, key) => (
    <button type="button" aria-label={label} style={{ top, left: middle - side * aside }}
      className={mergeClasses(styles.button, drive.turning === side && styles.on)}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drive.press(side);
      }}
      onLostPointerCapture={drive.release}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail) return; // done by the pointer
        drive.press(side); // Enter, Space or a screen reader: a short turn
        drive.release();
      }}
    >
      <ArrowTurnUpLeftFilled className={side === RIGHT ? styles.mirrored : undefined} />
      <span className={styles.key} aria-hidden="true">{key}</span>
    </button>
  );

  return (
    <IconDirectionContextProvider value={LTR}>
      <div className={styles.root} role="group" aria-label={t('floorPlan.driveControls')} dir="ltr">
        {turnButton(LEFT, t('floorPlan.driveLeft'), 'A')}
        <button type="button" aria-label={t(drive.going ? 'floorPlan.driveStop' : 'floorPlan.driveGo')} style={{ top, left: middle }}
          className={mergeClasses(styles.button, drive.going && styles.on)} onClick={drive.toggle}
        >
          {drive.going ? <PauseFilled /> : <ArrowUpFilled />}
          <span className={styles.key} aria-hidden="true">W</span>
        </button>
        {turnButton(RIGHT, t('floorPlan.driveRight'), 'D')}
      </div>
    </IconDirectionContextProvider>
  );
});

export default DriveControls;
