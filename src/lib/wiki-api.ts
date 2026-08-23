import { Settings } from './settings'

const WIKI_SERVER = 'https://wiki.fosscell.org'
const API_URL = WIKI_SERVER + '/api.php'

const APP_ORIGIN = window.location.origin

function jsonp(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const callback = 'wiki_cb_' + Math.random().toString(36).slice(2, 9)
    ;(window as any)[callback] = (data: any) => { delete (window as any)[callback]; resolve(data) }
    const fullUrl = url + '&format=json&callback=' + callback
    const s = document.createElement('script')
    s.src = fullUrl
    s.onerror = () => { delete (window as any)[callback]; reject(new Error('JSONP failed')) }
    document.head.appendChild(s)
    setTimeout(() => {
      if ((window as any)[callback]) {
        delete (window as any)[callback]
        reject(new Error('JSONP timeout'))
      }
    }, 15000)
  })
}

function api(params: Record<string, string | number>): Promise<any> {
  const qs = Object.entries(params)
    .map(([k, v]) => k + '=' + encodeURIComponent(String(v)))
    .join('&')
  return jsonp(API_URL + '?' + qs)
}

/**
 * CORS-aware request to the MediaWiki API for authenticated operations.
 * Every request carries `origin=<app origin>` in the query string and
 * `credentials: 'include'` — missing either breaks the cookie chain silently.
 * Requires the wiki to have $wgCrossSiteAJAXdomains and $wgCookieSameSite='None'
 * configured server-side.
 */
async function corsApi(params: Record<string, string>, method: 'GET' | 'POST'): Promise<any> {
  const qs = new URLSearchParams(params)
  // `origin=` must be in the query string itself (not the POST body) so the
  // server-side CORS check sees it.
  const url =
    API_URL +
    '?origin=' + encodeURIComponent(APP_ORIGIN) +
    '&format=json' +
    (method === 'GET' ? '&' + qs.toString() : '')
  const res = await fetch(url, {
    method,
    credentials: 'include',
    ...(method === 'POST' ? { body: qs } : {}),
  })
  if (!res.ok) throw new Error(`Wiki API error ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error(data.error.info || data.error.code)
  return data
}

async function getToken(type: 'login' | 'csrf'): Promise<string> {
  const data = await corsApi({ action: 'query', meta: 'tokens', type }, 'POST')
  return data.query.tokens[type + 'token']
}

export async function login(username: string, password: string): Promise<void> {
  if (!username || !password) {
    throw new Error('Bot credentials not configured in Settings')
  }

  // 1. Login token (bound to the anonymous session cookie we receive here).
  const lgtoken = await getToken('login')

  // 2. Log in; the session cookie returned now authenticates all later requests.
  const data = await corsApi(
    { action: 'login', lgname: username, lgpassword: password, lgtoken },
    'POST',
  )

  if (data.login?.result !== 'Success') {
    const result = data.login?.result || 'Unknown'
    const reason = data.login?.reason || ''
    let msg = `Wiki login failed (${result})`
    if (reason) msg += ': ' + reason
    if (result === 'WrongPass') {
      msg += '. Check your BotPasswords username (name@botname) and password.'
    } else if (result === 'NeedToken') {
      msg += '. The login token was rejected — this account may require 2FA or interactive login.'
    }
    throw new Error(msg)
  }
}

let loginPromise: Promise<void> | null = null

/** Establishes a wiki session once per app load; retries after a failure. */
export async function ensureLogin(): Promise<void> {
  if (!loginPromise) {
    const { botUsername, botPassword } = Settings.getAll()
    loginPromise = login(botUsername, botPassword).catch((err) => {
      loginPromise = null
      throw err
    })
  }
  return loginPromise
}

async function postEdit(params: Record<string, string>): Promise<any> {
  return corsApi(params, 'POST')
}

export const WikiAPI = {
  WIKI_SERVER,

  async searchPages(query: string, limit = 10) {
    const data = await api({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: limit,
      srprop: 'snippet',
    })
    const results = data.query?.search || []
    return results.map((r: any) => ({
      title: r.title,
      extract: r.snippet?.replace(/<[^>]+>/g, '') || '',
      url: WIKI_SERVER + '/' + encodeURIComponent(r.title),
    }))
  },

  async getPage(title: string) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'extracts|info',
      explaintext: '',
      inprop: 'url',
    })
    const pages = data.query.pages
    const id = Object.keys(pages)[0]
    if (id === '-1') return null
    return pages[id]
  },

  async getPageWikitext(title: string): Promise<string | null> {
    const data = await api({
      action: 'parse',
      page: title,
      prop: 'wikitext',
      disablelimitreport: '',
    })
    return data.parse?.wikitext?.['*'] || null
  },

  async getPageHtml(title: string): Promise<string | null> {
    const data = await api({
      action: 'parse',
      page: title,
      prop: 'text',
      disablelimitreport: '',
    })
    return data.parse?.text?.['*'] || null
  },

  async cargoQuery(tables: string, fields: string, whereClause = '', orderBy = '', limit = 50) {
    const params: Record<string, string | number> = { action: 'cargoquery', tables, fields, limit }
    if (whereClause) params.where = whereClause
    if (orderBy) params.order_by = orderBy
    const data = await api(params)
    return (data.cargoquery || []).map((r: any) => r.title)
  },

  async categoryMembers(category: string, limit = 50) {
    const data = await api({
      action: 'query',
      list: 'categorymembers',
      cmtitle: 'Category:' + category,
      cmlimit: limit,
      cmprop: 'title|type',
    })
    return data.query?.categorymembers || []
  },

  async getPageHistory(title: string, limit = 20) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'revisions',
      rvlimit: limit,
      rvprop: 'ids|timestamp|user|comment|size',
    })
    const pages = data.query.pages
    const id = Object.keys(pages)[0]
    if (id === '-1') return []
    return pages[id].revisions || []
  },

  async getLinksHere(title: string, limit = 50) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'linkshere',
      lhlimit: limit,
    })
    const pages = data.query.pages
    const id = Object.keys(pages)[0]
    return pages[id]?.linkshere || []
  },

  async getRecentChanges(limit = 50) {
    const data = await api({
      action: 'query',
      list: 'recentchanges',
      rclimit: limit,
      rcprop: 'title|timestamp|user|comment|ids|sizes',
    })
    return data.query?.recentchanges || []
  },

  async getSiteInfo() {
    const data = await api({
      action: 'query',
      meta: 'siteinfo',
      siprop: 'general|namespaces|statistics|extensions',
    })
    return data.query
  },

  async getFileInfo(title: string) {
    title = title.replace(/^File:/, '')
    const data = await api({
      action: 'query',
      titles: 'File:' + title,
      prop: 'imageinfo',
      iiprop: 'url|size|mime|user|timestamp|comment',
    })
    const pages = data.query.pages
    const id = Object.keys(pages)[0]
    if (id === '-1') return null
    return pages[id]
  },

  async parseWikitext(wikitext: string): Promise<string | null> {
    const data = await api({
      action: 'parse',
      text: wikitext,
      prop: 'text',
      disablelimitreport: '',
      contentmodel: 'wikitext',
    })
    return data.parse?.text?.['*'] || null
  },

  async searchPagesByPrefix(prefix: string, limit = 50) {
    const data = await api({
      action: 'query',
      list: 'allpages',
      apprefix: prefix,
      aplimit: limit,
    })
    return data.query?.allpages || []
  },

  async getPages(titles: string[]) {
    const data = await api({
      action: 'query',
      titles: titles.slice(0, 50).join('|'),
      prop: 'extracts|info',
      explaintext: '',
      exintro: '',
      inprop: 'url',
    })
    return Object.values(data.query?.pages || {})
  },

  async getRevision(revId: number) {
    const data = await api({
      action: 'query',
      revids: String(revId),
      prop: 'revisions',
      rvprop: 'ids|timestamp|user|comment|content',
    })
    const pages = data.query?.pages || {}
    const id = Object.keys(pages)[0]
    if (!id || id === '-1') return null
    return pages[id]
  },

  async comparePages(
    fromRev?: number,
    toRev?: number,
    fromTitle?: string,
    toTitle?: string,
  ) {
    const params: Record<string, string | number> = {
      action: 'compare',
      prop: 'diff|size|user|comment|timestamp',
    }
    if (fromRev != null && toRev != null) {
      params.fromrev = fromRev
      params.torev = toRev
    } else if (fromTitle && toTitle) {
      params.fromtitle = fromTitle
      params.totitle = toTitle
    } else {
      throw new Error('Provide either from_rev + to_rev or from_title + to_title')
    }
    const data = await api(params)
    if (data.error) throw new Error(data.error.info || data.error.code)
    return data.compare
  },

  async whoami() {
    // Report the session identity; log in first so bot credentials are reflected.
    try {
      await ensureLogin()
    } catch {
      // fall through — anonymous identity is still useful output
    }
    const data = await corsApi(
      { action: 'query', meta: 'userinfo', uiprop: 'groups|rights' },
      'GET',
    )
    return data.query?.userinfo
  },

  async cargoListTables() {
    const data = await api({ action: 'cargotables' })
    if (data.error) throw new Error(data.error.info || data.error.code)
    return data.cargotables || []
  },

  async cargoDescribeTable(table: string) {
    const data = await api({ action: 'cargoschema', table })
    if (data.error) throw new Error(data.error.info || data.error.code)
    return data.cargoschema || null
  },

  async smwQuery(query: string, limit = 20) {
    const data = await api({ action: 'ask', query: query + '|limit=' + limit })
    if (data.error) throw new Error(data.error.info || data.error.code)
    return data.query?.results || {}
  },

  // ---- Writes (require bot credentials + wiki-side CORS config, see §4) ----

  async editPage(title: string, text: string, summary?: string) {
    await ensureLogin()
    const token = await getToken('csrf')
    return postEdit({
      action: 'edit',
      title,
      text,
      summary: (summary ? 'Bot: ' + summary + ' — ' : '') + 'Wiki PWA',
      token,
      bot: '1',
    })
  },

  async createPage(title: string, text: string, summary?: string) {
    await ensureLogin()
    const token = await getToken('csrf')
    return postEdit({
      action: 'edit',
      title,
      text,
      summary: (summary ? 'Bot: ' + summary + ' — ' : '') + 'Wiki PWA',
      token,
      createonly: '1',
      bot: '1',
    })
  },

  async deletePage(title: string, reason?: string) {
    await ensureLogin()
    const token = await getToken('csrf')
    return postEdit({
      action: 'delete',
      title,
      reason: reason || 'No reason given',
      token,
    })
  },

  async movePage(fromTitle: string, toTitle: string, reason?: string) {
    await ensureLogin()
    const token = await getToken('csrf')
    return postEdit({
      action: 'move',
      from: fromTitle,
      to: toTitle,
      reason: reason || 'Moving page',
      token,
      movetalk: '1',
      movesubpages: '1',
    })
  },

  async undeletePage(title: string, reason?: string) {
    await ensureLogin()
    const token = await getToken('csrf')
    return postEdit({
      action: 'undelete',
      title,
      reason: reason || 'No reason given',
      token,
    })
  },
}
