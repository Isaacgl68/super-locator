import { Body1, Link, Title2, makeStyles, tokens } from '@fluentui/react-components'
import AppHeader from '../../shared/AppHeader.jsx'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'

const useStyles = makeStyles({
  body: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    rowGap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalXXL,
  },
})

/** End user app (default entry point): item search on the floor plan. Placeholder for now. */
export default function UserApp() {
  const styles = useStyles()
  return (
    <div className="app-root">
      <AppHeader title="Super" />
      <main className={styles.body}>
        <Title2 as="h2">Find an item in the store</Title2>
        <Body1>The item search is coming soon.</Body1>
        <Link href="/admin/">Go to the admin app</Link>
      </main>
      <DemoDisclaimer />
    </div>
  )
}
