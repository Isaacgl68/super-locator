import { Button, Text, makeStyles, tokens } from '@fluentui/react-components'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRegular, ArrowRightRegular } from '@fluentui/react-icons'
import DataLangSwitch from '../../shared/DataLangSwitch.jsx'
import { C } from '../../shared/characters/palette.js'
import { DISPLAY_FONT } from '../../shared/userTheme.js'

const useStyles = makeStyles({
  root: {
    display: 'flex',
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalM,
    height: '64px',
    flexShrink: 0,
    paddingInline: '24px',
    backgroundColor: C.yellow,
    color: C.ink,
    '@media (max-width: 640px)': { paddingInline: '16px', columnGap: tokens.spacingHorizontalS },
  },
  // The app's name on a price label
  logo: {
    flexShrink: 0,
    paddingBlock: '4px',
    paddingInline: '12px',
    backgroundColor: C.green,
    color: C.white,
    borderRadius: '4px',
    fontFamily: DISPLAY_FONT,
    fontWeight: 700,
    fontSize: '30px',
    lineHeight: '32px',
  },
  title: {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: DISPLAY_FONT,
    fontSize: '30px',
    lineHeight: '36px',
  },
  space: { flex: 1 },
  back: { color: 'inherit' },
})

/**
 * Top bar of the user app.
 * @param {string} [title] of the page; without it, the app's name is shown
 * @param {() => void} [onBack] shows a back button when given
 * @param {React.ReactNode} [children] extra content at the end, before the language flags
 */
export default function UserHeader({ title, onBack, children }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  return (
    <header className={styles.root}>
      {onBack && (
        <Button className={styles.back} appearance="transparent" size="large" aria-label={t('common.back')} onClick={onBack}
          icon={i18n.dir() === 'rtl' ? <ArrowRightRegular /> : <ArrowLeftRegular />} />
      )}
      {title
        ? <Text as="h1" weight="bold" className={styles.title}>{title}</Text>
        : <span className={styles.logo}>{t('app.title')}</span>}
      <span className={styles.space} />
      {children}
      <DataLangSwitch />
    </header>
  )
}
