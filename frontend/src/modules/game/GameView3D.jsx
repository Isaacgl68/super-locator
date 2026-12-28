// Loaded only on the game's page (it brings three.js): import it with import().
import React from 'react';
import { useRootStore } from '../../state/RootStoreContext.js';
import FloorView3D from '../floorPlan3d';
import GameGoods from './scene/GameGoods.jsx';

/** The store in 3D, with the products of the shopping list on their shelves. */
export default function GameView3D({ onReady, onFail }) {
  const { game, walk } = useRootStore();
  return (
    <FloorView3D onReady={onReady} onFail={onFail}>
      {({ places }) => <GameGoods game={game} walk={walk} places={places} />}
    </FloorView3D>
  );
}
