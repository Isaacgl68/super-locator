import React, { Fragment } from 'react';
import { observer } from 'mobx-react';
import { Trans, useTranslation } from 'react-i18next';
import { LocationRegular } from '@fluentui/react-icons';
import Name from '../../i18n/Name.jsx';
import { useRootStore } from '../../state/RootStoreContext.js';
import Shimi from '../../shared/characters/Shimi.jsx';
import { C } from '../../shared/characters/palette.js';
import Chat from './Chat.jsx';

const MAX_PLACES = 3; // named under a button; all are highlighted

/** Where a finding is, from the store's data: "Milk & cream (Milk), Aisle 3 and 2 more". */
function Places({ finding: { via, places }, withFloor }) {
  const { t } = useTranslation();
  const more = places.length - MAX_PLACES;
  return (
    <>
      {via && <><Trans i18nKey="places.via" components={{ name: <Name text={via.name} /> }} /> </>}
      {places.slice(0, MAX_PLACES).map(({ name, floor }, i) => (
        <Fragment key={i}>{i > 0 && ', '}<bdi>{name}</bdi>{withFloor && <> – <bdi>{floor.name}</bdi></>}</Fragment>
      ))}
      {more > 0 && ` ${t('places.more', { count: more })}`}
    </>
  );
}

/**
 * The floor plan page's chat: a reply has a button for each thing it found, which highlights it on the floor plan, with the exact
 * place under it (the reply's text is the model's own wording). Opened by the page's own button in the header (floorPlan/HelperShelf.jsx).
 */
const ItemChat = observer(function ItemChat() {
  const { t } = useTranslation();
  const { itemChat, floorPlan, floorEditor } = useRootStore();
  const withFloor = floorEditor.floors.length > 1;
  const actionsOf = ({ findings = [] }) => findings.map((finding) => ({
    key: `${finding.type}-${finding.id}`,
    label: <span><Trans i18nKey="chat.showItem" components={{ name: <Name text={finding.name} /> }} /></span>,
    icon: <LocationRegular />,
    note: <Places finding={finding} withFloor={withFloor} />,
    onClick: () => floorPlan.show(finding),
  }));
  return (
    <Chat store={itemChat} actionsOf={actionsOf} hideButton
      helper={{ name: t('chat.shimi'), ask: t('chat.askShimi'), color: C.blue, avatar: (className) => <Shimi className={className} /> }}
      hint={t('chat.itemHint', { context: floorEditor.sectorId })} />
  );
});

export default ItemChat;
