import React, { useEffect, useState } from 'react';
import { Combobox, Option } from '@fluentui/react-components';
import Api from '../../shared/api.js';

const DELAY = 250; // ms after the last key before searching

const hitPath = (c) => (c.parent ? `${c.parent.name} › ${c.name}` : c.name);

/**
 * Pick one category of a store type by typing part of its name (searched on the server, at most 50 shown), since a
 * type can have too many to list. Use inside a `Field`.
 * @param {string} sectorId the store type
 * @param {{ id: string, path: string }} selected
 * @param {(option: { id: string, path: string }) => void} onSelect
 * @param {(category: object) => boolean} [accept] which of the found categories can be picked
 */
const CategoryPicker = ({ sectorId, selected, onSelect, accept, ...field }) => {
  const [text, setText] = useState(null); // what is being typed; null = not typing, show the selected one
  const [found, setFound] = useState(null); // { q, categories } | { q, error }
  const q = text?.trim() ?? '';

  useEffect(() => {
    if (!q) return undefined;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const categories = await Api.searchCategories(sectorId, q, ctrl.signal);
        setFound({ q, categories });
      } catch (e) {
        if (!ctrl.signal.aborted) setFound({ q, error: e.message });
      }
    }, DELAY);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, sectorId]);

  const answer = found?.q === q ? found : null;
  let options = [];
  let note = 'Type to search';
  if (q) {
    options = (answer?.categories ?? []).filter((c) => !accept || accept(c)).map((c) => ({ id: c.id, path: hitPath(c) }));
    note = null;
    if (!answer) note = 'Searching...';
    else if (answer.error) note = `Could not search: ${answer.error}`;
    else if (!options.length) note = 'No match';
  }

  return (
    <Combobox
      {...field}
      freeform
      placeholder="Type to search..."
      value={text ?? selected.path}
      selectedOptions={[selected.id]}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => setText(null)}
      onOptionSelect={(_, d) => {
        const option = options.find((o) => o.id === d.optionValue);
        if (!option) return; // Fluent also calls this, without a value, when typing clears its selection
        onSelect(option);
        setText(null);
      }}
    >
      {options.map((o) => <Option key={o.id} value={o.id} text={o.path}>{o.path}</Option>)}
      {note && <Option key="note" value="note" text="" disabled checkIcon={null}>{note}</Option>}
    </Combobox>
  );
};

export default CategoryPicker;
