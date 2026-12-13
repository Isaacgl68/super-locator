import React from 'react';
import { Button, Text, makeStyles, tokens } from '@fluentui/react-components';
import { NavigationRegular } from '@fluentui/react-icons';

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

const HeaderPanel = () => {
  const styles = useStyles();
  return (
    <header className={styles.root}>
      <Button
        appearance="transparent"
        className={styles.onBrand}
        icon={<NavigationRegular />}
        aria-label="menu"
      />
      <Text as="h1" size={500} weight="semibold" className={styles.title}>
        Super App
      </Text>
      <Button appearance="transparent" className={styles.onBrand}>Login</Button>
    </header>
  );
};

export default HeaderPanel;
