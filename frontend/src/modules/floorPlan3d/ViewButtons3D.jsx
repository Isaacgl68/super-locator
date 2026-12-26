import React from 'react';
import { Button, Tooltip } from '@fluentui/react-components';
import { ArrowRotateClockwiseRegular, ArrowRotateCounterclockwiseRegular, HomeRegular, IconDirectionContextProvider, ZoomInRegular, ZoomOutRegular } from '@fluentui/react-icons';
import { useTranslation } from 'react-i18next';

const TURN = 45; // degrees
const LTR = { textDirection: 'ltr' };

/** Zoom, turn and front view buttons of the 3D map (the parent lays them out). `scene` = its handle; null = not open yet. */
export default function ViewButtons3D({ scene }) {
  const { t } = useTranslation();
  const buttons = [
    ['zoomIn', <ZoomInRegular />, () => scene.zoomBy(1.4)],
    ['zoomOut', <ZoomOutRegular />, () => scene.zoomBy(1 / 1.4)],
    // The store turns this way on the screen: the camera goes around it the other way
    ['turnRight', <ArrowRotateClockwiseRegular />, () => scene.turnBy(TURN)],
    ['turnLeft', <ArrowRotateCounterclockwiseRegular />, () => scene.turnBy(-TURN)],
    ['front', <HomeRegular />, () => scene.front()],
  ];
  return (
    // Right to left the round arrows would be mirrored, but the map isn't
    <IconDirectionContextProvider value={LTR}>
      {buttons.map(([name, icon, onClick]) => (
        <Tooltip key={name} content={t(`floorView.${name}`)} relationship="label">
          <Button appearance="subtle" icon={icon} disabled={!scene} onClick={onClick} />
        </Tooltip>
      ))}
    </IconDirectionContextProvider>
  );
}
