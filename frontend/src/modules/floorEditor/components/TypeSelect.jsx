import React, { useState } from 'react';
import { Combobox, Dropdown, Option, makeStyles, tokens } from '@fluentui/react-components';

// Above this many types the list gets a text filter (a Combobox instead of a Dropdown).
export const FILTER_THRESHOLD = 8;

const useStyles = makeStyles({
  // Fluent's Dropdown/Combobox have a 250px min width: fit the panel instead.
  root: {
    minWidth: 0,
    width: '100%',
  },
  option: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
  },
  swatch: {
    width: '12px',
    height: '12px',
    flexShrink: 0,
    borderRadius: tokens.borderRadiusSmall,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
  },
});

/**
 * Pick a floor item type. `types` = map id -> { id, name, color }, `value` = type id.
 * Calls onChange(typeId) when the user picks a type.
 */
const TypeSelect = ({ types, value, onChange, disabled, size }) => {
  const styles = useStyles();
  // Text typed into the filter; null = not filtering (show the selected type's name).
  const [query, setQuery] = useState(null);

  const all = Object.values(types).sort((a, b) => a.name.localeCompare(b.name));
  const selectedName = types[value]?.name ?? value ?? '';
  const filterable = all.length > FILTER_THRESHOLD;

  const q = query?.trim().toLowerCase();
  const shown = filterable && q ? all.filter(t => t.name.toLowerCase().includes(q)) : all;

  const options = shown.map(t => (
    <Option key={t.id} value={t.id} text={t.name}>
      <span className={styles.option}>
        <span className={styles.swatch} style={{ backgroundColor: t.color }} />
        {t.name}
      </span>
    </Option>
  ));

  const onOptionSelect = (e, data) => {
    // Fluent also fires this with no option when the selected option is
    // filtered out of the list: that is not a pick, keep filtering.
    if (!data.optionValue) return;
    setQuery(null);
    if (data.optionValue !== value) onChange(data.optionValue);
  };

  if (!filterable) {
    return (
      <Dropdown
        className={styles.root}
        size={size}
        disabled={disabled}
        value={selectedName}
        selectedOptions={value ? [value] : []}
        onOptionSelect={onOptionSelect}
      >
        {options}
      </Dropdown>
    );
  }

  return (
    <Combobox
      className={styles.root}
      size={size}
      disabled={disabled}
      placeholder="Type to filter"
      value={query ?? selectedName}
      selectedOptions={value ? [value] : []}
      onOptionSelect={onOptionSelect}
      onChange={(e) => setQuery(e.target.value)}
      // Select the current name on focus so typing replaces it with a filter.
      onFocus={(e) => e.target.select?.()}
      // Leaving the field drops an unfinished filter (the list can close while
      // typing, e.g. when nothing matches, so don't reset on close).
      onBlur={() => setQuery(null)}
    >
      {options.length > 0 ? options : (
        <Option key="no-match" value="" text="" disabled>No matching types</Option>
      )}
    </Combobox>
  );
};

export default TypeSelect;
