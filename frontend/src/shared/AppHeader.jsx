import React from 'react';
import { Button, Text, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowLeftRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '48px',
    flexShrink: 0,
    paddingInline: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
  },
  title: {
    flexGrow: 1,
    textAlign: 'start',
    color: 'inherit',
  },
  onBrand: {
    color: 'inherit',
    ':hover': { color: 'inherit', backgroundColor: tokens.colorBrandBackgroundHover },
    ':hover:active': { color: 'inherit', backgroundColor: tokens.colorBrandBackgroundPressed },
  },
});

/**
 * Top bar shared by the admin and end user apps.
 * @param {string} title
 * @param {() => void} [onBack] shows a back button when given
 * @param {React.ReactNode} [children] extra content on the right
 */
const AppHeader = ({ title, onBack, children }) => {
  const styles = useStyles();
  return (
    <header className={styles.root}>
      {onBack && (
        <Button
          appearance="transparent"
          className={styles.onBrand}
          icon={<ArrowLeftRegular />}
          aria-label="back"
          onClick={onBack}
        />
      )}
      <Text as="h1" size={500} weight="semibold" className={styles.title}>
        {title}
      </Text>
      {children}
    </header>
  );
};

export default AppHeader;
