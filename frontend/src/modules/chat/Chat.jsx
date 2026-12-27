import React, { Fragment, useEffect, useRef } from 'react';
import { observer } from 'mobx-react';
import {
  Button, Link, MessageBar, MessageBarBody, Spinner, Text, Textarea, Tooltip, makeStyles, mergeClasses, tokens,
} from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { DeleteRegular, DismissRegular, SendRegular, Speaker2Regular, SpeakerMuteRegular, StopRegular } from '@fluentui/react-icons';
import { C } from '../../shared/characters/palette.js';
import { DISPLAY_FONT } from '../../shared/userTheme.js';
import { useRootStore } from '../../state/RootStoreContext.js';
import { MAX_MESSAGE_LENGTH } from './ChatStore.js';

// While the on-screen keyboard is open (shared/visibleArea.js) little height is left: more of it for the messages.
const KEYBOARD = ':global(html[data-keyboard])';
const KEYBOARD_HEIGHT = 'min(540px, var(--visible-height) - 16px)'; // of the panel

const useStyles = makeStyles({
  // Bottom right corner (right to left: bottom left) of the nearest positioned parent
  corner: {
    position: 'absolute',
    right: tokens.spacingHorizontalL,
    bottom: tokens.spacingVerticalL,
    zIndex: 10,
  },
  openButton: {
    height: '56px',
    paddingInlineStart: tokens.spacingHorizontalS,
    boxShadow: tokens.shadow16,
    fontFamily: DISPLAY_FONT,
    fontSize: '26px',
  },
  buttonAvatar: { width: '44px', height: '44px' },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    width: '360px',
    maxWidth: `calc(100% - 2 * ${tokens.spacingHorizontalL})`,
    height: '540px',
    maxHeight: `calc(100% - 2 * ${tokens.spacingVerticalL})`,
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow28,
    // At the bottom of the visible part, over the page's header and strips too
    [KEYBOARD]: {
      position: 'fixed',
      bottom: 'auto',
      height: KEYBOARD_HEIGHT,
      maxHeight: 'none',
      top: `calc(var(--visible-top) + var(--visible-height) - 8px - ${KEYBOARD_HEIGHT})`,
    },
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalXS,
    height: '72px',
    flexShrink: 0,
    paddingInline: tokens.spacingHorizontalM,
    color: C.ink,
    borderBottomWidth: '4px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.ink,
    [KEYBOARD]: { height: '52px' },
  },
  // Stands on the header's edge, like on a shelf
  avatar: { alignSelf: 'flex-end', width: '60px', height: '66px', flexShrink: 0, [KEYBOARD]: { width: '42px', height: '46px' } },
  titles: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' },
  title: { margin: 0, fontFamily: DISPLAY_FONT, fontSize: '30px', lineHeight: '30px', fontWeight: 700 },
  headerButton: { color: 'inherit' },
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
  listen: { flexShrink: 0, alignSelf: 'flex-start' },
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

/** Reads a reply aloud / stops it. */
const ListenButton = observer(function ListenButton({ message, character }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { speech } = useRootStore();
  const active = speech.message === message;
  const loading = active && speech.loading;
  return (
    <>
      <Button className={styles.listen} size="small" appearance="subtle"
        icon={loading ? <Spinner size="extra-tiny" /> : active ? <StopRegular /> : <Speaker2Regular />}
        onClick={() => (active ? speech.stop() : speech.play(message, character))}
      >
        {t(loading ? 'chat.speech.loading' : active ? 'chat.speech.stop' : 'chat.speech.listen')}
      </Button>
      {speech.error?.message === message && (
        <MessageBar intent="error" layout="multiline" className={styles.error}><MessageBarBody>{speech.error.text}</MessageBarBody></MessageBar>
      )}
    </>
  );
});

/** The conversation; keeps its end in view. */
const Messages = observer(function Messages({ store, hint, actionsOf }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { speech } = useRootStore();
  const { messages, sending, error } = store;
  const lastReply = messages.findLast((m) => m.role === 'assistant');
  const list = useRef(null);

  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length, sending, error]);

  // Also when the panel gets lower (on-screen keyboard)
  useEffect(() => {
    const el = list.current;
    const ro = new ResizeObserver(() => { el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Silent when the panel closes or the conversation is cleared
  const empty = messages.length === 0;
  useEffect(() => speech.stop, [speech, empty]);

  return (
    <div ref={list} className={styles.messages} role="log" aria-label={t('chat.conversation')} aria-busy={sending} tabIndex={0}>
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
                {/* The last reply's stand out, those of earlier ones step back. The panel closes, as it covers part of the page. */}
                {actions.map(({ key, label, icon, note, onClick }) => (
                  <div key={key} className={styles.action}>
                    <Button appearance={m === lastReply ? 'primary' : 'secondary'} icon={icon} onClick={() => { onClick(); store.close(); }}>{label}</Button>
                    {note && <Text size={200} className={styles.note}>{note}</Text>}
                  </div>
                ))}
              </div>
            )}
            {m.role === 'assistant' && speech.canPlay && <ListenButton message={m} character={store.character} />}
          </Fragment>
        );
      })}
      {sending && <Spinner className={styles.thinking} size="tiny" label={t('chat.thinking', { context: store.character })} />}
      {error && (
        <MessageBar intent="error" layout="multiline" className={styles.error}>
          <MessageBarBody>{error} <Link as="button" inline onClick={store.retry}>{t('common.tryAgain')}</Link></MessageBarBody>
        </MessageBar>
      )}
    </div>
  );
});

/**
 * Floating AI chat: a button that opens the chat panel. Used by StoreChat.jsx and ItemChat.jsx.
 * @param {{ store: import('./ChatStore.js').default, hint: string,
 *   helper: { name: string, ask: string, color: string, avatar: (className: string) => import('react').ReactElement },
 *   actionsOf: (reply: object) => { key: string, label: import('react').ReactNode, icon: import('react').ReactElement,
 *     note?: import('react').ReactNode, onClick: () => void }[], hideButton?: boolean }} props
 *   helper = the character who answers (`ask` = the text of the button that opens the chat);
 *   hint = shown while the conversation is empty; actionsOf = the buttons under a reply, each with an optional note below it;
 *   hideButton = the page shows its own button that opens the chat
 */
const Chat = observer(function Chat({ store, helper, hint, actionsOf, hideButton = false }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { speech } = useRootStore();

  if (!store.isOpen) {
    if (hideButton) return null;
    return (
      <Button
        className={mergeClasses(styles.corner, styles.openButton)}
        appearance="primary" shape="circular" size="large" icon={{ className: styles.buttonAvatar, children: helper.avatar(styles.buttonAvatar) }} onClick={store.open}
      >
        {helper.ask}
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
    <section className={mergeClasses(styles.corner, styles.panel)} aria-label={t('chat.panel')}>
      <header className={styles.header} style={{ backgroundColor: helper.color }}>
        {helper.avatar(styles.avatar)}
        <div className={styles.titles}>
          <h2 className={styles.title}>{helper.name}</h2>
          <Text size={200}>{t('chat.panel')}</Text>
        </div>
        {speech.mode !== 'off' && (
          <Tooltip content={t(speech.muted ? 'chat.speech.unmute' : 'chat.speech.mute')} relationship="label">
            <Button className={styles.headerButton} appearance="transparent"
              icon={speech.muted ? <SpeakerMuteRegular /> : <Speaker2Regular />} onClick={speech.toggleMuted} />
          </Tooltip>
        )}
        <Tooltip content={t('chat.clear')} relationship="label">
          <Button className={styles.headerButton} appearance="transparent" icon={<DeleteRegular />} disabled={!store.messages.length} onClick={store.clear} />
        </Tooltip>
        <Tooltip content={t('common.close')} relationship="label">
          <Button className={styles.headerButton} appearance="transparent" icon={<DismissRegular />} onClick={store.close} />
        </Tooltip>
      </header>
      <Messages store={store} hint={hint} actionsOf={actionsOf} />
      <div className={styles.form}>
        <Textarea
          className={styles.input}
          textarea={{ dir: 'auto', autoFocus: true }}
          aria-label={t('chat.message')}
          placeholder={t('chat.placeholder')}
          rows={2}
          maxLength={MAX_MESSAGE_LENGTH}
          value={store.draft}
          onChange={(_, d) => store.setDraft(d.value)}
          onKeyDown={onKeyDown}
        />
        {store.sending ? (
          <Tooltip content={t('chat.stop')} relationship="label">
            <Button icon={<StopRegular />} onClick={store.stop} />
          </Tooltip>
        ) : (
          <Tooltip content={t('chat.send')} relationship="label">
            <Button appearance="primary" icon={<SendRegular />} disabled={!store.canSend} onClick={store.send} />
          </Tooltip>
        )}
      </div>
      <Text size={100} className={styles.counter}><bdi dir="ltr">{store.draft.length} / {MAX_MESSAGE_LENGTH}</bdi></Text>
    </section>
  );
});

export default Chat;
