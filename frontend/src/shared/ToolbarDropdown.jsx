import React from 'react';
import { Dropdown, makeStyles, mergeClasses } from '@fluentui/react-components';

const useStyles = makeStyles({
  // Fluent's Dropdown has a 250px min width: here it is one of many in a row.
  root: { minWidth: 0, width: '140px', '@media (max-width: 640px)': { flexGrow: 1, flexBasis: '110px' } },
  wide: { width: '200px' },
  // A long value is cut with "…" (the button's text column may shrink below its content).
  button: { gridTemplateColumns: '[content] minmax(0, 1fr) [icon] auto' },
  text: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  // The options may be longer than the button, and many (!important: Fluent sets a max-height on the element).
  listbox: { minWidth: '240px', maxHeight: 'min(400px, 60vh) !important' },
});

/**
 * Compact dropdown of a list page's toolbar: no label above it, so its text must say what it is
 * ("All chains", "Sort: Name"); `label` is its accessible name.
 * @param {string} label
 * @param {string} text what the closed dropdown shows
 * @param {boolean} [wide]
 * @param {React.ReactNode} children the Options; other props go to Fluent's Dropdown
 */
const ToolbarDropdown = ({ label, text, wide = false, children, ...props }) => {
  const styles = useStyles();
  return (
    <Dropdown
      aria-label={label}
      className={mergeClasses(styles.root, wide && styles.wide)}
      button={{ className: styles.button, children: <span className={styles.text}>{text}</span> }}
      listbox={{ className: styles.listbox }}
      title={text}
      value={text}
      {...props}
    >
      {children}
    </Dropdown>
  );
};

export default ToolbarDropdown;
