import React from 'react';
import { ToggleButton, Tooltip } from '@fluentui/react-components';
import { PersonWalkingRegular } from '@fluentui/react-icons';
import { observer } from 'mobx-react';
import { useTranslation } from 'react-i18next';
import { useRootStore } from '../../state/RootStoreContext.js';

/** Shows / hides the user's figure and the dotted way; with the view buttons of the 2D and the 3D map. */
const WalkButton = observer(function WalkButton() {
  const { walk } = useRootStore();
  const { t } = useTranslation();
  return (
    <Tooltip content={t(walk.shown ? 'floorPlan.hideFigure' : 'floorPlan.showFigure')} relationship="label">
      <ToggleButton appearance="subtle" icon={<PersonWalkingRegular />} checked={walk.shown} onClick={walk.toggle} />
    </Tooltip>
  );
});

export default WalkButton;
