import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  MessageBar,
  MessageBarBody,
  Text,
  makeStyles,
  tokens,
} from '@fluentui/react-components';

const useStyles = makeStyles({
  content: {
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalM,
  },
  danger: {
    backgroundColor: tokens.colorStatusDangerBackground3,
    color: tokens.colorNeutralForegroundOnBrand,
    ':hover': { backgroundColor: tokens.colorStatusDangerBackground3Hover, color: tokens.colorNeutralForegroundOnBrand },
    ':hover:active': { backgroundColor: tokens.colorStatusDangerBackground3Pressed, color: tokens.colorNeutralForegroundOnBrand },
  },
});

/**
 * "Delete X?" confirmation (alert modal, red Delete). Runs `onConfirm` and calls
 * `onDeleted` once it resolves (the page's store may close it itself); errors show in the popup. Mount it only while open.
 * @param {string} name what is deleted (in the title)
 * @param {string} message what happens to related data; "This can't be undone." is added
 * @param {() => Promise<void>} onConfirm does the delete
 * @param {() => void} [onDeleted]
 * @param {() => void} onClose
 */
const ConfirmDeleteDialog = ({ name, message, onConfirm, onDeleted, onClose }) => {
  const styles = useStyles();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
      onDeleted?.();
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  };

  return (
    <Dialog open modalType="alert" onOpenChange={(_, d) => { if (!d.open && !deleting) onClose(); }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogContent className={styles.content}>
            {error && (
              <MessageBar intent="error">
                <MessageBarBody>Could not delete: {error}</MessageBarBody>
              </MessageBar>
            )}
            <Text>{message} This can't be undone.</Text>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={onClose} disabled={deleting}>Cancel</Button>
            <Button appearance="primary" className={styles.danger} onClick={confirm} disabled={deleting}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
};

export default ConfirmDeleteDialog;
