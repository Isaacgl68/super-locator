import React from 'react';
import { observer } from 'mobx-react';
import { Combobox, Field, Option, makeStyles } from '@fluentui/react-components';

// Fluent's own min width is 250px: let the form's grid decide
const useStyles = makeStyles({
  fill: { minWidth: 0, width: '100%' },
  // Else a long one covers the whole popup. Fluent sets a max height inline, by the room there is.
  list: { maxHeight: 'min(264px, 0.4 * var(--visible-height, 100vh)) !important' },
});

/**
 * One select of the store finder; typing in it filters the options by name on the server.
 * @param {string} label
 * @param {string} placeholder
 * @param {FilterStore} filter
 * @param {(option: { id: string, name: string }|null) => void} onSelect null = cleared
 * @param {() => void} onLeave the field lost the focus
 */
const FilterCombobox = observer(function FilterCombobox({ label, placeholder, filter, onSelect, onLeave }) {
  const styles = useStyles();
  const { options, note, selected } = filter;
  return (
    <Field label={label}>
      <Combobox
        className={styles.fill}
        input={{ className: styles.fill }}
        listbox={{ className: styles.list }}
        size="large"
        freeform
        clearable
        placeholder={placeholder}
        value={filter.value}
        selectedOptions={selected ? [selected.id] : []}
        onOpenChange={(_, d) => { if (d.open) filter.load(); }}
        onFocus={(e) => e.target.select?.()}
        onChange={(e) => filter.type(e.target.value)}
        onBlur={onLeave}
        onOptionSelect={(e, d) => {
          // Fluent picks the highlighted option on Tab too: ignore that, leaving the field handles its text (onLeave)
          if (e.key === 'Tab') return;
          const option = options.find((o) => o.id === d.optionValue);
          // Enter before the list has caught up with the typing: not an option of what was typed
          if (e.key === 'Enter' && option && !filter.matchesText(option)) return;
          // Fluent also calls this without a value when typing clears its selection: only the clear button is a click
          if (option || (!d.optionValue && e.type === 'click')) onSelect(option ?? null);
        }}
      >
        {note
          ? <Option key="note" value="note" text="" disabled checkIcon={null}>{note}</Option>
          : options.map((o) => <Option key={o.id} value={o.id} text={o.name}>{o.name}</Option>)}
      </Combobox>
    </Field>
  );
});

export default FilterCombobox;
