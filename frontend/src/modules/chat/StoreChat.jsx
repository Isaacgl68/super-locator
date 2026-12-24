import React from 'react';
import { SearchRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import Chat from './Chat.jsx';

/** The store finder's chat: a reply about a store search has a button that lists its stores. */
export default function StoreChat() {
  const { chat, storeFinder } = useRootStore();
  const actionsOf = ({ filter }) => (filter ? [{
    key: 'stores',
    label: `Show ${filter.count} ${filter.count === 1 ? 'store' : 'stores'}`,
    icon: <SearchRegular />,
    onClick: () => storeFinder.apply(filter),
  }] : []);
  return (
    <Chat store={chat} actionsOf={actionsOf}
      hint={'Ask for a store, for example "supermarkets in Haifa", or a short question about shopping.'} />
  );
}
