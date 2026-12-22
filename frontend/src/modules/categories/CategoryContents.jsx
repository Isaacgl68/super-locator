import React from 'react';
import { Button, Spinner, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { BoxRegular, ChevronDownRegular, ChevronRightRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import Highlight from './Highlight.jsx';

// What the table and the cards share: the open/close chevron, a product and the loading / error line.

const useStyles = makeStyles({
  toggle: { minWidth: 'auto', flexShrink: 0 },
  spacer: { width: '24px', flexShrink: 0 },
  product: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, flexGrow: 1, minWidth: 0 },
  icon: { flexShrink: 0, color: tokens.colorNeutralForeground3 },
  actions: { display: 'flex', justifyContent: 'flex-end', flexShrink: 0, columnGap: tokens.spacingHorizontalXXS },
  error: { color: tokens.colorPaletteRedForeground1 },
});

/** Chevron that opens / closes a category; an empty space of the same width if there is nothing (more) to show. */
export const ContentsToggle = ({ category, contents, className }) => {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  if (!contents.canToggle) return <span className={mergeClasses(styles.spacer, className)} />;
  return (
    <Button
      className={mergeClasses(styles.toggle, className)}
      size="small"
      appearance="transparent"
      icon={contents.isOpen ? <ChevronDownRegular /> : <ChevronRightRegular />}
      aria-expanded={contents.isOpen}
      aria-label={`${contents.isOpen ? 'Collapse' : 'Expand'} ${category.name}`}
      onClick={() => store.toggleCategory(category.id)}
    />
  );
};

/** A product's name; one that matches the search looks like a matching sub-category. */
export const ProductName = ({ product, query }) => {
  const styles = useStyles();
  const needle = query.trim().toLocaleLowerCase();
  const match = needle !== '' && product.name.toLocaleLowerCase().includes(needle);
  return (
    <div className={styles.product}>
      <BoxRegular className={styles.icon} />
      <Text weight={match ? 'semibold' : 'regular'}><Highlight text={product.name} query={query} /></Text>
    </div>
  );
};

/** Edit / delete icon buttons of one product. */
export const ProductActions = ({ product }) => {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  return (
    <div className={styles.actions}>
      <Button size="small" appearance="subtle" icon={<EditRegular />} title="Edit" aria-label={`Edit ${product.name}`}
        onClick={() => store.openEditProduct(product)} />
      <Button size="small" appearance="subtle" icon={<DeleteRegular />} title="Delete" aria-label={`Delete ${product.name}`}
        onClick={() => store.openDeleteProduct(product)} />
    </div>
  );
};

/** While a category's contents load, or why they didn't. */
export const ContentsStatus = ({ contents }) => {
  const styles = useStyles();
  return contents.error
    ? <Text size={200} className={styles.error}>Could not load: {contents.error}</Text>
    : <Spinner size="extra-tiny" label="Loading..." style={{ justifyContent: 'flex-start' }} />;
};
