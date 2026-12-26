import { Caption1, makeStyles, tokens } from '@fluentui/react-components';
import { useTranslation } from 'react-i18next';
import { InfoRegular } from '@fluentui/react-icons';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: tokens.spacingHorizontalS,
    flexShrink: 0,
    minHeight: '28px',
    paddingBlock: tokens.spacingVerticalXXS,
    paddingInline: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground3,
    color: tokens.colorNeutralForeground3,
    borderTopWidth: tokens.strokeWidthThin,
    borderTopStyle: 'solid',
    borderTopColor: tokens.colorNeutralStroke2,
    textAlign: 'center',
    ':global(html[data-keyboard])': { display: 'none' }, // little height is left
  },
  icon: { flexShrink: 0, fontSize: '16px' },
});

/** Bottom bar shared by the admin and end user apps: the data is demo data, not real store information. */
export default function DemoDisclaimer() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <footer className={styles.root} role="note">
      <InfoRegular className={styles.icon} aria-hidden />
      <Caption1>{t('disclaimer')}</Caption1>
    </footer>
  );
}
