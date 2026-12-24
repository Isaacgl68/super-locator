import React, { Fragment, useEffect, useRef } from 'react';
import { observer } from 'mobx-react';
import {
  Button, Link, MessageBar, MessageBarBody, Spinner, Subtitle2, Text, Textarea, Tooltip, makeStyles, mergeClasses, tokens,
} from '@fluentui/react-components';
import { ChatSparkleRegular, DeleteRegular, DismissRegular, SendRegular, StopRegular } from '@fluentui/react-icons';
import { MAX_MESSAGE_LENGTH } from './ChatStore.js';

const useStyles = makeStyles({
  // Bottom right corner of the nearest positioned parent
  corner: {
    position: 'absolute',
    right: tokens.spacingHorizontalL,
    bottom: tokens.spacingVerticalL,
    zIndex: 10,
  },
  openButton: { boxShadow: tokens.shadow16 },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    width: '360px',
    maxWidth: `calc(100% - 2 * ${tokens.spacingHorizontalL})`,
    height: '500px',
    maxHeight: `calc(100% - 2 * ${tokens.spacingVerticalL})`,
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow28,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    borderBottomWidth: tokens.strokeWidthThin,
    borderBottomStyle: 'solid',
    borderBottomColor: tokens.colorNeutralStroke2,
  },
  title: { flex: 1 },
  messages: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    rowGap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalM,
  },
  message: {
    flexShrink: 0,
    maxWidth: '85%',
    boxSizing: 'border-box',
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    borderRadius: tokens.borderRadiusXLarge,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  user: {
    alignSelf: 'flex-end',
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
  },
  assistant: { alignSelf: 'flex-start', backgroundColor: tokens.colorNeutralBackground3 },
  thinking: { alignSelf: 'flex-start' },
  actions: { flexShrink: 0, display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalS },
  action: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', rowGap: tokens.spacingVerticalXXS },
  note: { color: tokens.colorNeutralForeground2, overflowWrap: 'anywhere' },
  muted: { color: tokens.colorNeutralForeground3 },
  error: { flexShrink: 0 },
  form: {
    display: 'flex',
    alignItems: 'flex-end',
    columnGap: tokens.spacingHorizontalS,
    paddingInline: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalS,
  },
  input: { flex: 1 },
  counter: {
    paddingInline: tokens.spacingHorizontalM,
    paddingBlock: tokens.spacingVerticalXS,
    color: tokens.colorNeutralForeground3,
  },
});

/** The conversation; keeps its end in view. */
const Messages = observer(function Messages({ store, hint, actionsOf }) {
  const styles = useStyles();
  const { messages, sending, error } = store;
  const list = useRef(null);

  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length, sending, error]);

  return (
    <div ref={list} className={styles.messages} role="log" aria-label="Conversation" aria-busy={sending} tabIndex={0}>
      {messages.length === 0 && (
        <Text className={styles.muted}>{hint}</Text>
      )}
      {messages.map((m) => {
        const actions = m.role === 'assistant' ? actionsOf(m) : [];
        return (
          <Fragment key={m.id}>
            <Text dir="auto" className={mergeClasses(styles.message, styles[m.role])}>{m.content}</Text>
            {actions.length > 0 && (
              <div className={styles.actions}>
                {actions.map(({ key, label, icon, note, onClick }) => (
                  <div key={key} className={styles.action}>
                    {/* The panel closes, as it covers part of the page. */}
                    <Button size="small" icon={icon} onClick={() => { onClick(); store.close(); }}>{label}</Button>
                    {note && <Text size={200} className={styles.note}>{note}</Text>}
                  </div>
                ))}
              </div>
            )}
          </Fragment>
        );
      })}
      {sending && <Spinner className={styles.thinking} size="tiny" label="Thinking..." />}
      {error && (
        <MessageBar intent="error" layout="multiline" className={styles.error}>
          <MessageBarBody>{error}. <Link as="button" inline onClick={store.retry}>Try again</Link></MessageBarBody>
        </MessageBar>
      )}
    </div>
  );
});

/**
 * Floating AI chat: a button that opens the chat panel. Used by StoreChat.jsx and ItemChat.jsx.
 * @param {{ store: import('./ChatStore.js').default, hint: string,
 *   actionsOf: (reply: object) => { key: string, label: import('react').ReactNode, icon: import('react').ReactElement,
 *     note?: import('react').ReactNode, onClick: () => void }[] }} props
 *   hint = shown while the conversation is empty; actionsOf = the buttons under a reply, each with an optional note below it
 */
const Chat = observer(function Chat({ store, hint, actionsOf }) {
  const styles = useStyles();

  if (!store.isOpen) {
    return (
      <Button
        className={mergeClasses(styles.corner, styles.openButton)}
        appearance="primary" shape="circular" size="large" icon={<ChatSparkleRegular />} onClick={store.open}
      >
        Ask AI
      </Button>
    );
  }

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      store.send();
    }
  };

  return (
    <section className={mergeClasses(styles.corner, styles.panel)} aria-label="AI chat">
      <header className={styles.header}>
        <Subtitle2 as="h2" className={styles.title}>Ask AI</Subtitle2>
        <Tooltip content="Clear the conversation" relationship="label">
          <Button appearance="subtle" icon={<DeleteRegular />} disabled={!store.messages.length} onClick={store.clear} />
        </Tooltip>
        <Tooltip content="Close" relationship="label">
          <Button appearance="subtle" icon={<DismissRegular />} onClick={store.close} />
        </Tooltip>
      </header>
      <Messages store={store} hint={hint} actionsOf={actionsOf} />
      <div className={styles.form}>
        <Textarea
          className={styles.input}
          textarea={{ dir: 'auto', autoFocus: true }}
          aria-label="Message"
          placeholder="Type a short message"
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          value={store.draft}
          onChange={(_, d) => store.setDraft(d.value)}
          onKeyDown={onKeyDown}
        />
        {store.sending ? (
          <Tooltip content="Stop" relationship="label">
            <Button icon={<StopRegular />} onClick={store.stop} />
          </Tooltip>
        ) : (
          <Tooltip content="Send" relationship="label">
            <Button appearance="primary" icon={<SendRegular />} disabled={!store.canSend} onClick={store.send} />
          </Tooltip>
        )}
      </div>
      <Text size={100} className={styles.counter}>{store.draft.length} / {MAX_MESSAGE_LENGTH}</Text>
    </section>
  );
});

export default Chat;
