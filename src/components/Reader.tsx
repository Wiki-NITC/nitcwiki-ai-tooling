import { useEffect, useState } from 'hono/jsx'
import { WikiAPI } from '../lib/wiki-api'
import { getHashParam } from '../lib/ui'

interface SearchResult {
  title: string
  extract: string
}

export default function Reader() {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [page, setPage] = useState<{ title: string; html: string } | null>(null)
  const [loadingPage, setLoadingPage] = useState(false)

  async function openPage(title: string) {
    setLoadingPage(true)
    setResults(null)
    try {
      const p = await WikiAPI.getPage(title)
      if (!p) {
        setPage(null)
        return
      }
      let html: string | null = null
      try {
        html = await WikiAPI.getPageHtml(title)
      } catch {
        html = null
      }
      setPage({ title: p.title, html: html || '<p>' + (p.extract || '(no content)') + '</p>' })
    } catch {
      setPage(null)
    } finally {
      setLoadingPage(false)
    }
  }

  async function doSearch() {
    const q = query.trim()
    if (!q) return

    setSearching(true)
    setPage(null)
    try {
      const pages = await WikiAPI.searchPages(q, 20)
      setResults(pages)
    } catch {
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  // Deep link: #reader&title=Some%20Page
  // Re-checks on every hashchange so links work while Reader is already open.
  useEffect(() => {
    const onHashChange = () => {
      const title = getHashParam('title')
      if (title && title !== page?.title) openPage(title)
    }
    onHashChange()
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return (
    <div class="reader-page">
      <div class="reader-header">
        <h2>Wiki Reader</h2>
      </div>
      <div class="reader-search">
        <input
          type="search"
          placeholder="Search the wiki..."
          value={query}
          onInput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') doSearch()
          }}
        />
        <button class="btn-icon" onClick={doSearch}>🔍</button>
      </div>

      {loadingPage && <p class="loading">Loading page...</p>}

      {!loadingPage && page && (
        <div class="page-view">
          <h1>{page.title}</h1>
          <div class="page-body" dangerouslySetInnerHTML={{ __html: page.html }} />
          <a
            href={'https://wiki.fosscell.org/' + encodeURIComponent(page.title)}
            target="_blank"
            rel="noopener"
            class="btn-link"
          >
            Open on wiki ↗
          </a>
        </div>
      )}

      {!page && !loadingPage && (
        <div class="reader-results">
          {searching && <p class="loading">Searching...</p>}
          {!searching && results && results.length === 0 && <p class="empty">No results found.</p>}
          {!searching && results && results.length > 0 && (
            <ul class="page-list">
              {results.map((p) => (
                <li key={p.title}>
                  <a
                    href="#"
                    class="page-link"
                    onClick={(e) => {
                      e.preventDefault()
                      openPage(p.title)
                    }}
                  >
                    <strong>{p.title}</strong>
                    {p.extract && <span class="extract">{p.extract.slice(0, 150)}</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
