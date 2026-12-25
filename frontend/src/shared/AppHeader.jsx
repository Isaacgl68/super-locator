import React from 'react';
import { Button, Text, makeStyles, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRegular, ArrowRightRegular } from '@fluentui/react-icons';
import DataLangSwitch from './DataLangSwitch.jsx';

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
 * @param {() => boolean} [confirmLeave] asked before the data language is switched (the page reloads); false = stay
 * @param {React.ReactNode} [children] extra content at the end, before the data language flags
 */
const AppHeader = ({ title, onBack, confirmLeave, children }) => {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  return (
    <header className={styles.root}>
      {onBack && (
        <Button
          appearance="transparent"
          className={styles.onBrand}
          icon={i18n.dir() === 'rtl' ? <ArrowRightRegular /> : <ArrowLeftRegular />}
          aria-label={t('common.back')}
          onClick={onBack}
        />
      )}
      <Text as="h1" size={500} weight="semibold" className={styles.title}>
        {title}
      </Text>
      {children}
      <DataLangSwitch confirmLeave={confirmLeave} />
    </header>
  );
};

export default AppHeader;
