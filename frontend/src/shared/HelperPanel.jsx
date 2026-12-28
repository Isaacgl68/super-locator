import React from 'react';
import { Button, Text, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { DismissRegular } from '@fluentui/react-icons';
import { C } from './characters/palette.js';
import { DISPLAY_FONT } from './userTheme.js';

// While the on-screen keyboard is open (visibleArea.js) little height is left: more of it for the content.
const KEYBOARD = ':global(html[data-keyboard])';
const KEYBOARD_HEIGHT = 'min(540px, var(--visible-height) - 16px)'; // of the panel

const useStyles = makeStyles({
  // Bottom right corner (right to left: bottom left) of the nearest positioned parent
  panel: {
    position: 'absolute',
    right: tokens.spacingHorizontalL,
    bottom: tokens.spacingVerticalL,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    boxSizing: 'border-box',
    width: '360px',
    maxWidth: `calc(100% - 2 * ${tokens.spacingHorizontalL})`,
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
  close: { color: 'inherit' },
});

/**
 * Floating panel of a helper, over the page's bottom corner: the AI chats and the store search. As high as its content.
 * @param {{ name: string, color: string, avatar: (className: string) => import('react').ReactElement }} helper the character in the header
 * @param {string} subtitle what the panel is, also its accessible name
 * @param {import('react').ReactNode} [actions] buttons in the header, before the close button
 * @param {() => void} onClose
 * @param {string} [className] e.g. for a fixed height
 */
export default function HelperPanel({ helper, subtitle, actions, onClose, className, children }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <section className={mergeClasses(styles.panel, className)} aria-label={subtitle}>
      <header className={styles.header} style={{ backgroundColor: helper.color }}>
        {helper.avatar(styles.avatar)}
        <div className={styles.titles}>
          <h2 className={styles.title}>{helper.name}</h2>
          <Text size={200}>{subtitle}</Text>
        </div>
        {actions}
        <Tooltip content={t('common.close')} relationship="label">
          <Button className={styles.close} appearance="transparent" icon={<DismissRegular />} onClick={onClose} />
        </Tooltip>
      </header>
      {children}
    </section>
  );
}
