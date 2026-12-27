import React from 'react';
import { observer } from 'mobx-react';
import { Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useRootStore } from '../../state/RootStoreContext.js';
import useCardStyles from '../../shared/cardStyles.js';
import CategoryActions from './CategoryActions.jsx';
import { ContentsStatus, ContentsToggle, ProductActions, ProductName } from './CategoryContents.jsx';
import Highlight from './Highlight.jsx';
import { contentsOf, countText } from './tree.js';

const useStyles = makeStyles({
  card: { alignSelf: 'start' }, // opening one doesn't stretch the others in its row
  list: { listStyleType: 'none', margin: 0, paddingInlineStart: 0 },
  subList: { paddingInlineStart: tokens.spacingHorizontalXL },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: tokens.spacingHorizontalS,
    minHeight: '24px',
    borderRadius: tokens.borderRadiusMedium,
    ':hover': { backgroundColor: tokens.colorSubtleBackgroundHover },
  },
  name: { display: 'flex', alignItems: 'center', flexGrow: 1, minWidth: 0, columnGap: tokens.spacingHorizontalXS },
  leaf: { paddingInlineStart: '28px' }, // past the chevron
  count: { flexShrink: 0, color: tokens.colorNeutralForeground3 },
});

/** What is shown in a category: sub-categories (each with its own, when open), products, loading / error. */
const Contents = observer(function Contents({ contents, className }) {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  const { children, products, loading, error } = contents;
  if (!children.length && !products.length && !loading && !error) return null;
  return (
    <ul className={mergeClasses(styles.list, className)}>
      {children.map((c) => <SubCategory key={c.id} node={c} />)}
      {products.map((p) => (
        <li key={`product-${p.id}`} className={styles.row}>
          <div className={styles.leaf}><ProductName product={p} query={store.query} /></div>
          <ProductActions product={p} />
        </li>
      ))}
      {(loading || error) && <li className={styles.leaf}><ContentsStatus contents={contents} /></li>}
    </ul>
  );
});

const SubCategory = observer(function SubCategory({ node }) {
  const styles = useStyles();
  const { categories: store } = useRootStore();
  const contents = contentsOf(node, store.open);
  return (
    <li>
      <div className={styles.row}>
        <div className={styles.name}>
          <ContentsToggle category={node} contents={contents} />
          <Text weight={node.match ? 'semibold' : 'regular'}><Highlight text={node.name} query={store.query} /></Text>
          <Text size={200} className={styles.count}>{countText(node)}</Text>
        </div>
        <CategoryActions category={node} size="small" />
      </div>
      <Contents contents={contents} className={styles.subList} />
    </li>
  );
});

/** A top-level category as a card; what is in it is listed once it is opened (loaded then). */
const CategoryCard = observer(function CategoryCard({ node }) {
  const styles = useStyles();
  const card = useCardStyles();
  const { categories: store } = useRootStore();
  const contents = contentsOf(node, store.open);
  return (
    <div className={mergeClasses(card.card, styles.card)}>
      <div className={card.head}>
        <div className={styles.name}>
          <ContentsToggle category={node} contents={contents} />
          <Text weight="semibold"><Highlight text={node.name} query={store.query} /></Text>
        </div>
        <div className={card.actions}><CategoryActions category={node} size="small" /></div>
      </div>
      <Text size={200} className={mergeClasses(card.muted, styles.leaf)}>{countText(node) || 'No sub-categories'}</Text>
      <Contents contents={contents} />
    </div>
  );
});

export default CategoryCard;
