import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FluentProvider, webLightTheme } from '@fluentui/react-components'
import './index.css'

/** Mounts an app (admin or end user) into #root inside the Fluent theme. */
export default function renderApp(element) {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <FluentProvider theme={webLightTheme} style={{ height: '100%' }}>
        {element}
      </FluentProvider>
    </StrictMode>,
  )
}
