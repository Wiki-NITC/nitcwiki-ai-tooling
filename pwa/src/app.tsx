import { useEffect, useState } from 'hono/jsx'
import Reader from './components/Reader'
import Chat from './components/Chat'
import SettingsView from './components/Settings'
import { applyTheme, navigate } from './lib/ui'

const VIEWS = [
  { key: 'chat', label: 'Chat' },
  { key: 'reader', label: 'Reader' },
  { key: 'settings', label: 'Settings' },
]

function parseHash(): string {
  const view = location.hash.slice(1).split('&')[0]
  return VIEWS.some((v) => v.key === view) ? view : 'chat'
}

export default function App() {
  const [view, setView] = useState(parseHash)

  useEffect(() => {
    applyTheme()
    const onHashChange = () => {
      setView(parseHash())
      applyTheme()
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div id="app">
      <header id="app-header">
        <h1>NITC Wiki</h1>
      </header>
      <main id="app-content">
        {view === 'reader' ? <Reader /> : view === 'settings' ? <SettingsView /> : <Chat />}
      </main>
      <nav id="app-nav">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            class={'nav-btn' + (view === v.key ? ' active' : '')}
            onClick={() => navigate(v.key)}
          >
            {v.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
