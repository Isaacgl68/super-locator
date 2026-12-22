import React, { useState } from 'react';
import { Button, Tag, TagGroup, makeStyles, tokens } from '@fluentui/react-components';
import { BoxRegular, EditRegular } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useFloorEditorStore } from '../model';
import PartitionContentsDialog from './PartitionContentsDialog.jsx';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXS },
  // the panel is narrow: tags wrap, and one that is wider than the card is cut with an ellipsis
  tags: { display: 'flex', flexWrap: 'wrap', gap: tokens.spacingHorizontalXS, maxWidth: '100%' },
  tag: { minWidth: 0, maxWidth: '100%' },
  tagText: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' },
});

/**
 * What a partition holds (0..n categories, sub-categories and products), as tags that can be removed, and the button
 * that opens the popup to pick them.
 */
const PartitionContents = observer(function PartitionContents({ itemId, partition, label, disabled }) {
  const store = useFloorEditorStore();
  const styles = useStyles();
  const [picking, setPicking] = useState(false);
  const { categories, products } = store.catalog;
  const { categoryIds = [], productIds = [] } = partition;
  const noSector = !store.sectorId;

  const pathOf = (id) => {
    const category = categories.get(id);
    if (!category) return `Category ${id}`;
    return category.parentId ? `${pathOf(category.parentId)} › ${category.name}` : category.name;
  };
  const tags = [
    ...categoryIds.map((id) => ({ key: `category-${id}`, name: categories.get(id)?.name ?? `#${id}`, title: pathOf(id) })),
    ...productIds.map((id) => {
      const { name, categoryId } = products.get(id) ?? { name: `Product ${id}`, categoryId: null };
      return { key: `product-${id}`, name, title: categoryId ? `${pathOf(categoryId)} › ${name}` : name, icon: <BoxRegular /> };
    }),
  ];
  const remove = (key) => store.updatePartition(itemId, partition.id, {
    categoryIds: categoryIds.filter((id) => `category-${id}` !== key),
    productIds: productIds.filter((id) => `product-${id}` !== key),
  });

  return (
    <div className={styles.root}>
      {tags.length > 0 && (
        <TagGroup className={styles.tags} size="extra-small" aria-label={`${label}: categories and products`}
          onDismiss={(_, data) => remove(data.value)}>
          {tags.map((t) => (
            <Tag key={t.key} value={t.key} shape="rounded" className={styles.tag} title={t.title} icon={t.icon}
              dismissible={!disabled} primaryText={{ className: styles.tagText, children: t.name }} />
          ))}
        </TagGroup>
      )}
      <Button size="small" icon={<EditRegular />} disabled={disabled || noSector}
        title={noSector ? 'The store has no type' : 'Choose categories and products'}
        aria-label={`${label}: choose categories and products`} onClick={() => setPicking(true)}>
        Choose...
      </Button>
      {picking && (
        <PartitionContentsDialog
          name={partition.name || label}
          sectorId={store.sectorId}
          partition={partition}
          catalog={store.catalog}
          onApply={(selection, known) => store.setPartitionContents(itemId, partition.id, selection, known)}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
});

export default PartitionContents;
