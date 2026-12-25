import React from 'react';
import { Button, ToggleButton, Tooltip } from '@fluentui/react-components';
import { MapRegular, ZoomFitRegular, ZoomInRegular, ZoomOutRegular } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useFloorEditorStore } from '../model';
import { GRID_UNIT_SIZE } from '../model/constants';

/** Mini map and zoom buttons of the floor canvas (the parent lays them out). */
const ViewButtons = observer(function ViewButtons() {
  const store = useFloorEditorStore();
  const { t } = useTranslation();
  return (
    <>
      <Tooltip content={t(store.showMiniMap ? 'floorView.hideMiniMap' : 'floorView.showMiniMap')} relationship="label">
        <ToggleButton
          appearance="subtle"
          icon={<MapRegular />}
          checked={store.showMiniMap}
          onClick={() => store.toggleMiniMap()}
        />
      </Tooltip>
      <Tooltip content={t('floorView.zoomIn')} relationship="label">
        <Button appearance="subtle" icon={<ZoomInRegular />} onClick={() => store.zoomTo(store.zoomLevel * 1.2)} />
      </Tooltip>
      <Tooltip content={t('floorView.zoomOut')} relationship="label">
        <Button appearance="subtle" icon={<ZoomOutRegular />} onClick={() => store.zoomTo(store.zoomLevel / 1.2)} />
      </Tooltip>
      <Tooltip content={t('floorView.fit')} relationship="label">
        <Button appearance="subtle" icon={<ZoomFitRegular />} onClick={() => store.fitFloor(GRID_UNIT_SIZE)} />
      </Tooltip>
    </>
  );
});

export default ViewButtons;
