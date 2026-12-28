import { useEffect, useRef, useState } from 'react'
import { observer } from 'mobx-react'
import { useTranslation } from 'react-i18next'
import { Link, makeStyles, tokens } from '@fluentui/react-components'
import { StoreChat } from '../../modules/chat'
import { GameTeaser } from '../../modules/game'
import { HomeHero } from '../../modules/home'
import { StoreFinder, StoreSearchPanel } from '../../modules/storeFinder'
import { useRootStore } from '../../state/RootStoreContext.js'
import UserHeader from './UserHeader.jsx'

const useStyles = makeStyles({
  // The chat floats over the page, above the bottom bar.
  content: { position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
  body: {
    flex: 1,
    minHeight: 0,
    overflowY: 'auto',
    '@media (min-width: 641px)': { scrollPaddingTop: '64px' }, // the header
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: tokens.colorNeutralBackground3,
  },
  // Stays in view, but on a phone it scrolls away with the page
  header: {
    width: '100%',
    flexShrink: 0,
    '@media (min-width: 641px)': { position: 'sticky', top: 0, zIndex: 5 },
  },
  hero: { width: '100%', flexShrink: 0 },
  finder: { width: '100%', display: 'flex', justifyContent: 'center', paddingBlock: '48px 32px' },
  game: { width: '100%', flexShrink: 0, display: 'flex', justifyContent: 'center', paddingBlock: '16px 32px' },
  // Room to scroll the end of the page above the chat button. A wrapper: Fluent's Link inherits `overflow`, so directly in `body` it gets a scroll bar.
  admin: { flexShrink: 0, paddingBottom: '88px' },
})

/** Home page: the top bar, the hero with the helpers, then the stores found and the mini game; over them the popup of the AI chat or of the search. */
const HomePage = observer(function HomePage() {
  const styles = useStyles()
  const { t } = useTranslation()
  const { chat, storeFinder, navigation } = useRootStore()
  const hero = useRef(null)
  const [heroShown, setHeroShown] = useState(true)

  // The hero has its own button for the chat: the floating one comes when the hero is scrolled away.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setHeroShown(entry.isIntersecting), { rootMargin: '-160px 0px 0px' })
    observer.observe(hero.current)
    return () => observer.disconnect()
  }, [])

  // Both popups are in the same corner: one at a time
  const openChat = () => { storeFinder.close(); chat.open() }
  const openSearch = () => { chat.close(); storeFinder.open() }

  return (
    <div className={styles.content}>
      <main className={styles.body}>
        <div className={styles.header}><UserHeader /></div>
        <div ref={hero} className={styles.hero}><HomeHero onAskBar={openChat} onSearch={openSearch} calling={!chat.isOpen && !storeFinder.isOpen} /></div>
        <div className={styles.finder}><StoreFinder onSearch={openSearch} /></div>
        <div className={styles.game}><GameTeaser onPlay={navigation.openGame} /></div>
        <div className={styles.admin}><Link href="/admin/">{t('app.goToAdmin')}</Link></div>
      </main>
      <StoreSearchPanel />
      <StoreChat hideButton={heroShown || storeFinder.isOpen} />
    </div>
  )
})

export default HomePage
