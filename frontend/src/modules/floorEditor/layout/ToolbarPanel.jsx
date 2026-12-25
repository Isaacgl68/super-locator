import React from 'react';
import {
  Button,
  Spinner,
  Toast,
  ToastTitle,
  Toaster,
  Tooltip,
  makeStyles,
  tokens,
  useId,
  useToastController,
} from '@fluentui/react-components';
import { AddRegular, SaveRegular } from '@fluentui/react-icons';
import ViewButtons from '../components/ViewButtons.jsx';
import { useFloorEditorStore } from '../model';
import { observer } from 'mobx-react';

const useStyles = makeStyles({
  root: {
    width: '56px',
    flexShrink: 0,
    height: '100%',
    boxSizing: 'border-box',
    backgroundColor: tokens.colorNeutralBackground2,
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBlock: tokens.spacingVerticalM,
  },
  group: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalS,
  },
});

const ToolbarPanel = () => {
  const store = useFloorEditorStore();
  const styles = useStyles();
  const toasterId = useId('toolbar-toaster');
  const { dispatchToast } = useToastController(toasterId);

  const canAdd = store.editable && Object.keys(store.floorItemTypes).length > 0 && !!store.floorData?.width;
  const canSave = store.isDirty && !store.saving;

  const save = async () => {
    try {
      await store.saveFloor();
      dispatchToast(<Toast><ToastTitle>Floor saved</ToastTitle></Toast>, { intent: 'success' });
    } catch (error) {
      console.error('Save failed:', error);
      dispatchToast(
        <Toast><ToastTitle>Save failed: {error.message}</ToastTitle></Toast>,
        { intent: 'error', timeout: 8000 },
      );
    }
  };

  return (
    <div className={styles.root}>
      <Toaster toasterId={toasterId} position="bottom-start" />
      <div className={styles.group}>
        <Tooltip content="Add item" relationship="label">
          <Button
            appearance="subtle"
            icon={<AddRegular />}
            disabled={!canAdd}
            onClick={() => store.addPlanItem()}
          />
        </Tooltip>
        <Tooltip content={store.isDirty ? 'Save floor' : 'No unsaved changes'} relationship="label">
          <Button
            appearance="subtle"
            icon={store.saving ? <Spinner size="tiny" /> : <SaveRegular />}
            disabledFocusable={!canSave}
            onClick={save}
          />
        </Tooltip>
      </div>
      <div className={styles.group}>
        <ViewButtons />
      </div>
    </div>
  );
};
const ObservedToolbarPanel = observer(ToolbarPanel)
export default ObservedToolbarPanel;
