import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FluentProvider, webLightTheme } from '@fluentui/react-components'
import i18n from '../i18n'
import trackVisibleArea from './visibleArea.js'
import './index.css'

/** Mounts an app (admin or end user) into #root inside a Fluent theme, in the direction of its language (call initI18n() first). */
export default function renderApp(element, theme = webLightTheme) {
  trackVisibleArea()
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <FluentProvider theme={theme} dir={i18n.dir()} style={{ height: '100%' }}>
        {element}
      </FluentProvider>
    </StrictMode>,
  )
}
