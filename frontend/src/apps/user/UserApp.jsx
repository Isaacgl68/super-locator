import { Link, makeStyles, tokens } from '@fluentui/react-components'
import AppHeader from '../../shared/AppHeader.jsx'
import DemoDisclaimer from '../../shared/DemoDisclaimer.jsx'
import { Chat } from '../../modules/chat'
import { StoreFinder } from '../../modules/storeFinder'

const useStyles = makeStyles({
  // The chat floats over the page, above the bottom bar.
  content: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    rowGap: tokens.spacingVerticalXXL,
    padding: tokens.spacingHorizontalXXL,
    paddingBottom: '80px', // room to scroll the end of the page above the chat button
  },
})

/** End user app (default entry point): find a store. The item search on its floor plan comes later. */
export default function UserApp() {
  const styles = useStyles()
  return (
    <div className="app-root">
      <AppHeader title="Super" />
      <div className={styles.content}>
        <main className={styles.body}>
          <StoreFinder />
          <Link href="/admin/">Go to the admin app</Link>
        </main>
        <Chat />
      </div>
      <DemoDisclaimer />
    </div>
  )
}
