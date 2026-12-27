import React from 'react';
import { ToggleButton, Tooltip, makeStyles, shorthands, tokens } from '@fluentui/react-components';

const useStyles = makeStyles({
  root: {
    display: 'inline-flex',
    padding: '2px',
    columnGap: '2px',
    borderRadius: tokens.borderRadiusMedium,
    ...shorthands.border(tokens.strokeWidthThin, 'solid', tokens.colorNeutralStroke1),
    backgroundColor: tokens.colorNeutralBackground1,
  },
  quiet: { minWidth: '28px' },
});

/**
 * Segmented control: a row of toggle buttons, exactly one selected (radio group).
 * @param {{ value: string, label: string, icon?: React.ReactElement, text?: string }[]} options `text`: shown instead of an icon with `iconOnly`
 * @param {string} value the selected option
 * @param {(value: string) => void} onChange
 * @param {string} label accessible name of the group
 * @param {boolean} [iconOnly] show only the icons (the label is the tooltip)
 * @param {boolean} [quiet] the selected one is shaded, not in the brand color (next to a primary button)
 */
const SegmentedToggle = ({ options, value, onChange, label, iconOnly = false, quiet = false }) => {
  const styles = useStyles();
  return (
    <div className={styles.root} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const button = (
          <ToggleButton
            key={o.value}
            size="small"
            className={quiet ? styles.quiet : undefined}
            appearance={o.value === value && !quiet ? 'primary' : 'subtle'}
            checked={o.value === value}
            icon={o.icon}
            role="radio"
            aria-checked={o.value === value}
            aria-label={iconOnly ? o.label : undefined}
            onClick={() => onChange(o.value)}
          >
            {iconOnly ? o.text : o.label}
          </ToggleButton>
        );
        return iconOnly
          ? <Tooltip key={o.value} content={o.label} relationship="description" withArrow>{button}</Tooltip>
          : button;
      })}
    </div>
  );
};

export default SegmentedToggle;
