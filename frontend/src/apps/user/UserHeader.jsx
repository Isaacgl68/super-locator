import { Button, Text, makeStyles, mergeClasses, tokens } from '@fluentui/react-components'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRegular, ArrowRightRegular } from '@fluentui/react-icons'
import DataLangSwitch from '../../shared/DataLangSwitch.jsx'
import { C } from '../../shared/characters/palette.js'
import { DISPLAY_FONT } from '../../shared/userTheme.js'

const WIDE = '@media (min-width: 961px)'
const NARROW = '@media (max-width: 960px)'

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
  // Of a page: as low as possible, the rest is for the page. One row; on a narrow screen the tools are in a second one.
  page: {
    height: 'auto',
    borderBottomWidth: '5px',
    borderBottomStyle: 'solid',
    borderBottomColor: C.green, // the edge of a shelf
    paddingInline: '12px',
    [NARROW]: { flexWrap: 'wrap' },
    '@media (max-width: 640px)': { paddingInline: '10px', columnGap: tokens.spacingHorizontalS },
  },
  tools: {
    display: 'flex',
    [WIDE]: { flex: '0 1 600px', minWidth: 0, height: '56px' },
    [NARROW]: { order: 1, flexBasis: '100%', minWidth: 0, height: '46px' },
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
    margin: 0,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontFamily: DISPLAY_FONT,
    fontSize: '30px',
    lineHeight: '48px',
    flex: '1 1 0', // no width of its own, so a long name is cut and doesn't wrap the row
    [WIDE]: { minWidth: '120px' },
    [NARROW]: { fontSize: '26px' },
  },
  space: { flex: 1 },
  back: { color: 'inherit' },
})

/**
 * Top bar of the user app.
 * @param {string} [title] of the page; without it, the app's name is shown
 * @param {() => void} [onBack] shows a back button when given
 * @param {React.ReactNode} [tools] of the page, in the middle (narrow screen: in a second row)
 * @param {React.ReactNode} [children] extra content at the end, before the language flags
 */
export default function UserHeader({ title, onBack, tools, children }) {
  const styles = useStyles()
  const { t, i18n } = useTranslation()
  return (
    <header className={mergeClasses(styles.root, title && styles.page)}>
      {onBack && (
        <Button className={styles.back} appearance="transparent" size="large" aria-label={t('common.back')} onClick={onBack}
          icon={i18n.dir() === 'rtl' ? <ArrowRightRegular /> : <ArrowLeftRegular />} />
      )}
      {title
        ? <Text as="h1" weight="bold" className={styles.title}>{title}</Text>
        : <><span className={styles.logo}>{t('app.title')}</span><span className={styles.space} /></>}
      {tools && <div className={styles.tools}>{tools}</div>}
      {children}
      <DataLangSwitch />
    </header>
  )
}
