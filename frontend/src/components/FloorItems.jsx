import React from 'react';
import { observer } from 'mobx-react';
import ResizableMovableItem from './ResizableMovableItem.jsx';
import store from '../model/Store.js';

const FloorItem = observer(({floorRef}) => {
  if (!store.planItems || store.planItems.length === 0) {
    return null;
  }

  return (
    <>
      {store.planItems.map(planItem => (
        <ResizableMovableItem 
          key={planItem.id} 
          planItem={planItem}
          floorRef={ floorRef}
        />
      ))}
    </>
  );
});

export default FloorItem;
