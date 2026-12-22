import React from 'react';
import { Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { provisionStatusLabel } from './provisionStatus.js';

const useStyles = makeStyles({
  dot: {
    display: 'inline-block',
    flexShrink: 0,
    width: '10px',
    height: '10px',
    borderRadius: tokens.borderRadiusCircular,
  },
  'not-ready': { backgroundColor: tokens.colorPaletteRedBackground3 },
  'not-published': { backgroundColor: tokens.colorPaletteMarigoldBackground3 },
  published: { backgroundColor: tokens.colorPaletteGreenBackground3 },
});

/**
 * A colored dot for a store's provision status (red = not ready, amber = not published,
 * green = published), with the status as its tooltip and accessible name.
 * @param {string} status 'not-ready' | 'not-published' | 'published'
 * @param {boolean} [decorative] just the dot (hidden from screen readers, no tooltip): next to the status text
 */
const ProvisionStatusDot = ({ status, decorative = false, className }) => {
  const styles = useStyles();
  const classes = mergeClasses(styles.dot, styles[status] ?? styles['not-ready'], className);
  if (decorative) return <span aria-hidden className={classes} />;
  return (
    <Tooltip content={provisionStatusLabel(status)} relationship="label" withArrow>
      <span
        role="img"
        tabIndex={0}
        className={classes}
      />
    </Tooltip>
  );
};

export default ProvisionStatusDot;
