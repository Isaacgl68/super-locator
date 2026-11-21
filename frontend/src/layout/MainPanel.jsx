import React, {useMemo, useRef} from 'react';
import './MainPanel.scss';
import {Scrollable, Scalable} from 'webrix/components';
import { observer } from 'mobx-react';
import { store } from '../model';
import { GRID_UNIT_SIZE } from '../model/constants';
import FloorItems from '../components/FloorItems';

const MainPanel = () => {
  const { floorData } = store;
  const floorRef = useRef()

  const sizes = useMemo(() => {
    const widthUnits = floorData?.width ?? 0;
    const heightUnits = floorData?.height ?? 0;
    const width = widthUnits * GRID_UNIT_SIZE;
    const height = heightUnits * GRID_UNIT_SIZE;
    console.log('Floor dimensions:', { widthUnits, heightUnits, width, height, floorData });
    return { width, height };
  }, [floorData?.width, floorData?.height]);

  return (
    <div className="main-panel">
      <Scrollable>
        <Scalable scalex={store.zoomLevel} scaley={store.zoomLevel}>
        <div className="floor" style={{ width: sizes.width, height: sizes.height }} >
          <div className="floor-grid" style={{ width: sizes.width, height: sizes.height }} ref={floorRef}>
            <FloorItems floorRef={floorRef} />
          </div>

        </div>
        </Scalable>
      </Scrollable>
    </div>
  );
};

const ObservedMainPanel = observer(MainPanel);
export default ObservedMainPanel;
