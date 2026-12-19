import React, { useRef, useState } from 'react';
import { Button, Tooltip, makeStyles, mergeClasses, tokens } from '@fluentui/react-components';
import { PanelRightContractRegular, PanelRightExpandRegular } from '@fluentui/react-icons';

/** Panel colors (slate title bar, coral selected tab). */
const PANEL_COLORS = {
  titleBar: '#8e92a8',
  titleText: '#ffffff',
  rail: '#ffffff',
  divider: '#d9dbe3',
  icon: '#2b2d38',
  iconHover: '#f4f5f8',
  selectedBg: '#fde4e1',
  selectedAccent: '#f2715f',
};

// Width of the tab rail; also the whole panel's width when collapsed.
const RAIL_WIDTH = '44px';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
    boxSizing: 'border-box',
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow16,
    textAlign: 'start',
  },
  // Only the tab rail is shown (after the caller's className, so it wins over its width).
  collapsed: { width: RAIL_WIDTH },
  titleBar: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    height: '44px',
    flexShrink: 0,
    paddingInline: tokens.spacingHorizontalM,
    backgroundColor: PANEL_COLORS.titleBar,
    color: PANEL_COLORS.titleText,
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightBold,
  },
  titleBarCollapsed: { paddingInline: 0, justifyContent: 'center' },
  titleText: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  titleIcon: { fontSize: '22px', display: 'flex' },
  collapseButton: {
    color: PANEL_COLORS.titleText,
    ':hover': { color: PANEL_COLORS.titleText, backgroundColor: 'rgba(255, 255, 255, 0.18)' },
    ':hover:active': { color: PANEL_COLORS.titleText, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  },
  body: {
    flex: 1,
    minHeight: 0,
    display: 'flex',
  },
  rail: {
    width: RAIL_WIDTH,
    boxSizing: 'border-box',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    paddingTop: tokens.spacingVerticalS,
    backgroundColor: PANEL_COLORS.rail,
    borderRight: `1px solid ${PANEL_COLORS.divider}`,
  },
  tab: {
    height: '44px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    border: 'none',
    borderLeft: '4px solid transparent',
    backgroundColor: 'transparent',
    color: PANEL_COLORS.icon,
    cursor: 'pointer',
    ':hover': { backgroundColor: PANEL_COLORS.iconHover },
    ':focus-visible': {
      outline: `${tokens.strokeWidthThick} solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '-2px',
    },
  },
  tabSelected: {
    backgroundColor: PANEL_COLORS.selectedBg,
    borderLeftColor: PANEL_COLORS.selectedAccent,
    color: PANEL_COLORS.selectedAccent,
    ':hover': { backgroundColor: PANEL_COLORS.selectedBg },
  },
  tabIcon: { fontSize: '24px', display: 'flex' },
  // A column, so a tab's content can take the remaining height (flex: 1, minHeight: 0) and scroll inside.
  content: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    overflowY: 'auto',
    paddingBlock: tokens.spacingVerticalL,
    paddingInline: tokens.spacingHorizontalL,
  },
  heading: {
    margin: `0 0 ${tokens.spacingVerticalM}`,
    fontSize: tokens.fontSizeBase400,
    lineHeight: tokens.lineHeightBase400,
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorNeutralForeground1,
  },
});

/**
 * Side panel: title bar on top, a vertical rail of icon tabs on the left and the selected tab's content.
 * @param {string} title text in the title bar
 * @param {React.ReactNode} [titleIcon]
 * @param {{ id: string, label: string, icon: React.ReactNode, content: React.ReactNode }[]} tabs
 *   `label` is the tab's tooltip and the content's heading
 * @param {string} selectedTab id of the shown tab
 * @param {(id: string) => void} onTabSelect
 * @param {string} [className] e.g. the panel's width
 * @param {boolean} [defaultCollapsed] start collapsed. The title bar has a collapse/expand button; collapsed, only
 *   the tab rail is shown, and clicking a tab expands the panel again.
 */
const TabbedPanel = ({ title, titleIcon, tabs, selectedTab, onTabSelect, className, defaultCollapsed = false }) => {
  const styles = useStyles();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const tabRefs = useRef({});
  const current = tabs.find((t) => t.id === selectedTab) ?? tabs[0];

  const selectTab = (id) => {
    setCollapsed(false);
    onTabSelect(id);
  };

  // Up/Down (and Home/End) move between tabs, as in a vertical tab list.
  const onKeyDown = (e) => {
    const index = tabs.findIndex((t) => t.id === current.id);
    const next = {
      ArrowDown: (index + 1) % tabs.length,
      ArrowUp: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    selectTab(tabs[next].id);
    tabRefs.current[tabs[next].id]?.focus();
  };

  return (
    <aside className={mergeClasses(styles.root, className, collapsed && styles.collapsed)} aria-label={title}>
      <div className={mergeClasses(styles.titleBar, collapsed && styles.titleBarCollapsed)}>
        {!collapsed && titleIcon && <span className={styles.titleIcon}>{titleIcon}</span>}
        {!collapsed && <span className={styles.titleText}>{title}</span>}
        <Tooltip content={collapsed ? 'Expand panel' : 'Collapse panel'} relationship="label" positioning="before">
          <Button
            appearance="transparent"
            className={styles.collapseButton}
            icon={collapsed ? <PanelRightExpandRegular /> : <PanelRightContractRegular />}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          />
        </Tooltip>
      </div>
      <div className={styles.body}>
        <div className={styles.rail} role="tablist" aria-orientation="vertical" onKeyDown={onKeyDown}>
          {tabs.map((tab) => {
            const isSelected = tab.id === current.id;
            return (
              <Tooltip key={tab.id} content={tab.label} relationship="label" positioning="before">
                <button
                  ref={(el) => { tabRefs.current[tab.id] = el; }}
                  type="button"
                  role="tab"
                  id={`panel-tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls="panel-tabpanel"
                  tabIndex={isSelected ? 0 : -1}
                  className={mergeClasses(styles.tab, isSelected && styles.tabSelected)}
                  onClick={() => selectTab(tab.id)}
                >
                  <span className={styles.tabIcon}>{tab.icon}</span>
                </button>
              </Tooltip>
            );
          })}
        </div>
        {!collapsed && <div
          className={styles.content}
          role="tabpanel"
          id="panel-tabpanel"
          aria-labelledby={`panel-tab-${current.id}`}
        >
          <h2 className={styles.heading}>{current.label}</h2>
          {current.content}
        </div>}
      </div>
    </aside>
  );
};

export default TabbedPanel;
