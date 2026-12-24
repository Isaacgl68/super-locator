import React, { Fragment } from 'react';
import { observer } from 'mobx-react';
import { LocationRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import Chat from './Chat.jsx';

const MAX_PLACES = 3; // named under a button; all are highlighted

/** Where a finding is, from the store's data: "Milk & cream (Milk), Aisle 3 and 2 more". */
function Places({ finding: { via, places }, withFloor }) {
  const more = places.length - MAX_PLACES;
  return (
    <>
      {via && <>Not marked by itself, look where <bdi>{via.name}</bdi> is: </>}
      {places.slice(0, MAX_PLACES).map(({ name, floor }, i) => (
        <Fragment key={i}>{i > 0 && ', '}<bdi>{name}</bdi>{withFloor && <> – <bdi>{floor.name}</bdi></>}</Fragment>
      ))}
      {more > 0 && ` and ${more} more`}
    </>
  );
}

/**
 * The floor plan page's chat: a reply has a button for each thing it found, which highlights it on the floor plan, with the exact
 * place under it (the reply's text is the model's own wording).
 */
const ItemChat = observer(function ItemChat() {
  const { itemChat, floorPlan, floorEditor } = useRootStore();
  const withFloor = floorEditor.floors.length > 1;
  const actionsOf = ({ findings = [] }) => findings.map((finding) => ({
    key: `${finding.type}-${finding.id}`,
    label: <>Show&nbsp;<bdi>{finding.name}</bdi></>,
    icon: <LocationRegular />,
    note: <Places finding={finding} withFloor={withFloor} />,
    onClick: () => floorPlan.show(finding),
  }));
  return (
    <Chat store={itemChat} actionsOf={actionsOf}
      hint={'Ask where something is in this store, for example "where is the milk?", or give a short shopping list.'} />
  );
});

export default ItemChat;
