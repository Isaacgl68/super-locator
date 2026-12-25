import React from 'react';
import { useTranslation } from 'react-i18next';
import { SearchRegular } from '@fluentui/react-icons';
import { useRootStore } from '../../state/RootStoreContext.js';
import BarCode from '../../shared/characters/BarCode.jsx';
import { C } from '../../shared/characters/palette.js';
import Chat from './Chat.jsx';

/**
 * The store finder's chat: a reply about a store search has a button that lists its stores.
 * @param {boolean} [hideButton] see Chat.jsx
 */
export default function StoreChat({ hideButton }) {
  const { t } = useTranslation();
  const { chat, storeFinder } = useRootStore();
  const actionsOf = ({ filter }) => (filter ? [{
    key: 'stores',
    label: t('chat.showStores', { count: filter.count }),
    icon: <SearchRegular />,
    onClick: () => storeFinder.apply(filter),
  }] : []);
  return (
    <Chat store={chat} actionsOf={actionsOf} hideButton={hideButton}
      helper={{ name: t('chat.bar'), ask: t('chat.askBar'), color: C.pink, avatar: (className) => <BarCode className={className} /> }}
      hint={t('chat.storeHint')} />
  );
}
