import React from 'react';
import { makeStyles, mergeClasses, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  dot: {
    display: 'inline-block',
    flexShrink: 0,
    width: '8px',
    height: '8px',
    borderRadius: tokens.borderRadiusCircular,
  },
  'not-ready': { backgroundColor: tokens.colorPaletteRedBackground3 },
  'not-published': { backgroundColor: tokens.colorPaletteMarigoldBackground3 },
  published: { backgroundColor: tokens.colorPaletteGreenBackground3 },
});

/**
 * A colored dot for a store's provision status (red = not ready, amber = not published, green = published).
 * Hidden from screen readers: always next to the status in words.
 * @param {string} status 'not-ready' | 'not-published' | 'published'
 */
const ProvisionStatusDot = ({ status }) => {
  const styles = useStyles();
  return <span aria-hidden className={mergeClasses(styles.dot, styles[status] ?? styles['not-ready'])} />;
};

export default ProvisionStatusDot;
