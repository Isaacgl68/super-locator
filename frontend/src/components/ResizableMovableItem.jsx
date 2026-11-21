import React, { useMemo, useRef } from 'react';
import { observer } from 'mobx-react';
import { Resizable, Movable } from 'webrix/components';
import store from '../model/Store.js';
import { GRID_UNIT_SIZE } from '../model/constants';

const ResizableMovableItem = observer(({ planItem,floorRef }) => {

  const getPosition = () => {
    return {left: planItem.x * GRID_UNIT_SIZE,
        top: planItem.y * GRID_UNIT_SIZE,
        width: planItem.rotation ? planItem.height * GRID_UNIT_SIZE : planItem.width * GRID_UNIT_SIZE,
        height: planItem.rotation ? planItem.width * GRID_UNIT_SIZE : planItem.height * GRID_UNIT_SIZE}
  }
  
  const itemRef = useRef();
  const movableRef = useRef();

  const handleSelect = (e) => {
    e.stopPropagation();
    console.log('Item clicked:', planItem.id, 'Current selected:', store.selectedItem?.id);
    if (store.selectedItem?.id !== planItem.id) {store.setSelectedItem(planItem);}

  };

  const isSelected = store.selectedItem?.id === planItem.id;

  // Movable operations - only enabled when selected
  const mProps = Movable.useMove(useMemo(() => [
    Movable.Operations.move(movableRef),
    Movable.Operations.snap(GRID_UNIT_SIZE, GRID_UNIT_SIZE,0.2),
    Movable.Operations.relative(floorRef),
    Movable.Operations.contain(movableRef,floorRef),
    Movable.Operations.update(({ top, left }) => {
      console.log('Updating planItem:', planItem.id, top, left);
      // Convert pixel position to grid units
      let gridX = Math.round(left / (GRID_UNIT_SIZE * store.zoomLevel));
      let gridY = Math.round(top / (GRID_UNIT_SIZE * store.zoomLevel));
      
      // Ensure the item stays within floor boundaries
      if (store.floorData) {
        const maxX = store.floorData.width - planItem.width;
        const maxY = store.floorData.height - planItem.height;
        
        gridX = Math.max(0, Math.min(gridX, maxX));
        gridY = Math.max(0, Math.min(gridY, maxY));
      }
      
      // Update the planItem position in the store
      console.log('Updating planItem:', planItem.id, 'to:', gridX, gridY);
      store.setPlanItem({ ...planItem, x: gridX, y: gridY });

    }),
  ], [planItem]));

  // Resizable operations - only enabled when selected
  const rProps = Resizable.useResize(useMemo(() => [
    Resizable.Operations.resize(itemRef),
    Resizable.Operations.min(GRID_UNIT_SIZE, GRID_UNIT_SIZE),
    Resizable.Operations.update(({ width, height }) => {
      // Convert pixel size to grid units
      let gridWidth = Math.round(width /  (GRID_UNIT_SIZE * store.zoomLevel));
      let gridHeight = Math.round(height /  (GRID_UNIT_SIZE * store.zoomLevel));
      
      // Ensure minimum size
      gridWidth = Math.max(1, gridWidth);
      gridHeight = Math.max(1, gridHeight);
      
      // Ensure the item doesn't exceed floor boundaries
      if (store.floorData) {
        const maxWidth = store.floorData.width - planItem.x;
        const maxHeight = store.floorData.height - planItem.y;
        
        gridWidth = Math.min(gridWidth, maxWidth);
        gridHeight = Math.min(gridHeight, maxHeight);
      }
      
      // Update the planItem size in the store
      store.setPlanItem( { ...planItem, width: gridWidth, height: gridHeight });

    }),
  ], [planItem]));
  const position = getPosition()
  return (
    <div
      ref={itemRef}
      style={{
        position: 'absolute',
        left: position.left,
        top: position.top,
        width: position.width,
        height: position.height,
        backgroundColor: isSelected ? '#4CAF50' : '#2196F3',
        border: isSelected ? '2px solid #FF9800' : '1px solid #1976D2',
        borderRadius: '4px',
        cursor: isSelected ? 'move' : 'pointer',
        //userSelect: 'none',
        boxSizing: 'border-box',
        zIndex: isSelected ? 10 : 1,
      }}
      //onMouseEnter={() => setShowTooltip(true)}
      //onMouseLeave={() => setShowTooltip(false)}
      onClick={handleSelect}
    >
      {/* Only render Movable and Resizable when selected */}

      {isSelected && (
        <>
          <Movable {...mProps} ref={movableRef} style={{ width: '100%', height: '100%'}} />
          <Resizable {...rProps}>
            <Resizable.Resizer.All />
          </Resizable>
        </>
      )}

    </div>
  );
});

export default ResizableMovableItem;
