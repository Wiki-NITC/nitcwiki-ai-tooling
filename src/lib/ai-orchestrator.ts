import { Settings } from './settings'
import { WikiAPI } from './wiki-api'

interface ToolDef {
  name: string
  description: string
  parameters: {
    type: string
    properties: Record<string, { type: string; description: string; default?: number }>
    required?: string[]
  }
}

export interface ToolCall {
  id: string
  function: { name: string; arguments: string }
}

export type StreamEvent =
  | { type: 'text'; content: string }
  | { type: 'tool_calls_complete'; tool_calls: ToolCall[] }

export type HistoryMsg =
  | { role: 'user'; content: string }
  | { role: 'assistant'; content?: string | null; toolCalls?: ToolCall[] }
  | { role: 'tool'; toolCallId: string; content: string }

const TOOLS: ToolDef[] = [
  {
    name: 'wiki_search',
    description: 'Search the NITC wiki for pages matching a query. Returns page titles with short descriptions.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search terms to find on the wiki' },
        limit: { type: 'number', description: 'Maximum results (1-50)', default: 10 },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_page',
    description: 'Get the rendered text content of a wiki page by its title.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Exact wiki page title' },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_page_wikitext',
    description: 'Get the raw wikitext source of a wiki page. Contains templates, infoboxes, tables, and structured data markup.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Exact wiki page title' },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_page_history',
    description: 'Get the revision history of a wiki page. Returns timestamps, editors, and comments.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Exact wiki page title' },
        limit: { type: 'number', description: 'Maximum revisions', default: 20 },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_links_here',
    description: 'List wiki pages that link to a given page.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Wiki page title to find backlinks for' },
        limit: { type: 'number', description: 'Maximum results', default: 50 },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_recent_changes',
    description: 'Get recent wiki edits and changes across the entire wiki.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Maximum changes', default: 20 },
      },
    },
  },
  {
    name: 'get_site_info',
    description: 'Get wiki metadata, statistics, and installed extensions.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'get_file_info',
    description: 'Get metadata about an uploaded file (image, PDF, etc.) on the wiki.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'File title (with or without File: prefix)' },
      },
      required: ['title'],
    },
  },
  {
    name: 'search_page_by_prefix',
    description: 'Find wiki pages whose titles begin with a given prefix.',
    parameters: {
      type: 'object',
      properties: {
        prefix: { type: 'string', description: 'Title prefix to search for' },
        limit: { type: 'number', description: 'Maximum results', default: 50 },
      },
      required: ['prefix'],
    },
  },
  {
    name: 'get_pages',
    description: 'Fetch multiple wiki pages (up to 50) in one call. Returns intro extracts per page.',
    parameters: {
      type: 'object',
      properties: {
        titles: { type: 'string', description: 'Comma-separated page titles' },
      },
      required: ['titles'],
    },
  },
  {
    name: 'get_revision',
    description: 'Fetch a specific page revision by its revision ID, including the wikitext content of that revision.',
    parameters: {
      type: 'object',
      properties: {
        rev_id: { type: 'number', description: 'Numeric revision ID' },
      },
      required: ['rev_id'],
    },
  },
  {
    name: 'compare_pages',
    description: 'Diff two revisions (by revision IDs) or two pages (by titles). Returns the difference.',
    parameters: {
      type: 'object',
      properties: {
        from_rev: { type: 'number', description: 'Base revision ID' },
        to_rev: { type: 'number', description: 'Target revision ID' },
        from_title: { type: 'string', description: 'Base page title (used when revisions are not given)' },
        to_title: { type: 'string', description: 'Target page title (used when revisions are not given)' },
      },
    },
  },
  {
    name: 'whoami',
    description: 'Report the identity the app is authenticated as on the wiki — username, groups, and rights. Reports anonymous if login is not configured or failed.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'parse_wikitext',
    description: 'Preview wikitext by rendering it to HTML. Useful for testing templates or formatting before saving.',
    parameters: {
      type: 'object',
      properties: {
        wikitext: { type: 'string', description: 'Wikitext to render' },
      },
      required: ['wikitext'],
    },
  },
  {
    name: 'cargo_list_tables',
    description: 'List Cargo database tables defined on the wiki.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'cargo_describe_table',
    description: 'Describe a Cargo table — its fields and their types. Use before cargo_query to learn the schema.',
    parameters: {
      type: 'object',
      properties: {
        table: { type: 'string', description: 'Cargo table name' },
      },
      required: ['table'],
    },
  },
  {
    name: 'cargo_query',
    description: 'Query structured data from Cargo database tables on the wiki. Used for events, people, courses, etc.',
    parameters: {
      type: 'object',
      properties: {
        tables: { type: 'string', description: 'Cargo table names (comma-separated)' },
        fields: { type: 'string', description: 'Fields to return (comma-separated)' },
        where_clause: { type: 'string', description: 'Filter conditions (e.g. "year=2026")' },
        order_by: { type: 'string', description: 'Sort field (e.g. "date ASC")' },
      },
      required: ['tables'],
    },
  },
  {
    name: 'list_category',
    description: 'List pages in a wiki category.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Category name (without the Category: prefix)' },
        limit: { type: 'number', description: 'Maximum results', default: 50 },
      },
      required: ['category'],
    },
  },
  {
    name: 'edit_page',
    description: 'Edit an existing wiki page. Requires bot credentials configured in settings.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Wiki page title to edit' },
        text: { type: 'string', description: 'New wikitext content for the page' },
        summary: { type: 'string', description: 'Edit summary describing the change' },
      },
      required: ['title', 'text'],
    },
  },
  {
    name: 'create_page',
    description: 'Create a new wiki page. Fails if the page already exists. Requires bot credentials configured in settings.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Wiki page title to create' },
        text: { type: 'string', description: 'Wikitext content for the new page' },
        summary: { type: 'string', description: 'Edit summary' },
      },
      required: ['title', 'text'],
    },
  },
  {
    name: 'delete_page',
    description: 'Delete a wiki page. Requires bot credentials with delete permission configured in settings.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Wiki page title to delete' },
        reason: { type: 'string', description: 'Reason for deletion' },
      },
      required: ['title'],
    },
  },
  {
    name: 'move_page',
    description: 'Rename (move) a wiki page to a new title. Requires bot credentials configured in settings.',
    parameters: {
      type: 'object',
      properties: {
        from_title: { type: 'string', description: 'Current wiki page title' },
        to_title: { type: 'string', description: 'New wiki page title' },
        reason: { type: 'string', description: 'Reason for moving' },
      },
      required: ['from_title', 'to_title'],
    },
  },
  {
    name: 'smw_query',
    description: 'Run a Semantic MediaWiki #ask query against the wiki (e.g. [[Category:Events]][[Year::2026]]|?Has date).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'SMW query string with conditions and printouts' },
        limit: { type: 'number', description: 'Maximum results', default: 20 },
      },
      required: ['query'],
    },
  },
  {
    name: 'undelete_page',
    description: 'Restore a deleted wiki page. Requires undelete permission on the bot account configured in settings.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Wiki page title to restore' },
        reason: { type: 'string', description: 'Reason for restoring the page' },
      },
      required: ['title'],
    },
  },
]

async function callTool(rawName: string, args: any): Promise<any> {
  // Accept MCP-style hyphenated names (compare-pages) as well as snake_case.
  const name = rawName.replace(/-/g, '_')
  switch (name) {
    case 'wiki_search':
    case 'search_wiki': {
      const results = await WikiAPI.searchPages(args.query, args.limit || 10)
      if (results.length > 0) {
        const wt = await WikiAPI.getPageWikitext(results[0].title).catch(() => null)
        if (wt) {
          results[0]._pageContent = wt
        }
      }
      return results
    }
    case 'get_page':
      return await WikiAPI.getPage(args.title)
    case 'get_page_wikitext':
      return await WikiAPI.getPageWikitext(args.title)
    case 'get_page_history':
      return await WikiAPI.getPageHistory(args.title, args.limit || 20)
    case 'get_links_here':
      return await WikiAPI.getLinksHere(args.title, args.limit || 50)
    case 'get_recent_changes':
      return await WikiAPI.getRecentChanges(args.limit || 20)
    case 'get_site_info':
      return await WikiAPI.getSiteInfo()
    case 'get_file_info':
      return await WikiAPI.getFileInfo(args.title)
    case 'parse_wikitext':
      return await WikiAPI.parseWikitext(args.wikitext)
    case 'search_page_by_prefix':
      return await WikiAPI.searchPagesByPrefix(args.prefix, args.limit || 50)
    case 'get_pages':
      return await WikiAPI.getPages(
        String(args.titles).split(',').map((t: string) => t.trim()).filter(Boolean),
      )
    case 'get_revision':
      return await WikiAPI.getRevision(args.rev_id ?? args.revid)
    case 'compare_pages':
      return await WikiAPI.comparePages(args.from_rev, args.to_rev, args.from_title, args.to_title)
    case 'whoami':
      return await WikiAPI.whoami()
    case 'cargo_list_tables':
      return await WikiAPI.cargoListTables()
    case 'cargo_describe_table':
      return await WikiAPI.cargoDescribeTable(args.table)
    case 'smw_query':
      return await WikiAPI.smwQuery(args.query, args.limit || 20)
    case 'undelete_page':
      return await WikiAPI.undeletePage(args.title, args.reason)
    case 'cargo_query':
      return await WikiAPI.cargoQuery(args.tables, args.fields, args.where_clause, args.order_by)
    case 'list_category':
      return await WikiAPI.categoryMembers(args.category, args.limit || 50)
    case 'edit_page':
      return await WikiAPI.editPage(args.title, args.text, args.summary)
    case 'create_page':
      return await WikiAPI.createPage(args.title, args.text, args.summary)
    case 'delete_page':
      return await WikiAPI.deletePage(args.title, args.reason)
    case 'move_page':
      return await WikiAPI.movePage(args.from_title, args.to_title, args.reason)
    default:
      throw new Error('Unknown tool: ' + name)
  }
}

const SYSTEM_PROMPT = `You are a helpful assistant for the NITC Wiki (National Institute of Technology Calicut wiki).
You help students, faculty, and staff find information about:
- Events (FOSSMeet, Ragam, Tathva)
- Clubs and teams (FOSSCell, coding clubs, etc.)
- People (faculty, students)
- Courses and academics
- Campus places (hostels, buildings, labs)
- How-to guides and policies

Available tools: wiki_search, get_page, get_pages, get_page_wikitext, get_revision, get_page_history, compare_pages, get_links_here, get_recent_changes, get_site_info, get_file_info, whoami, parse_wikitext, search_page_by_prefix, list_category, cargo_list_tables, cargo_describe_table, cargo_query, smw_query, edit_page, create_page, delete_page, move_page, undelete_page. Use ONLY these exact tool names.
Before a cargo_query, use cargo_list_tables and cargo_describe_table to learn the table schema. Use smw_query for Semantic MediaWiki data.
For reads: search, then call get_page or get_page_wikitext on the most relevant page to read its full content before answering.
For writes (edit_page, create_page, delete_page, move_page): first read the page, make your change, then call the write tool. Confirm the result.
Always cite the wiki page title as your source. If a search returns no results, try different terms. If you cannot find information, say so honestly.`

function buildMessages(history: HistoryMsg[], isOllama: boolean) {
  const prompt = isOllama
    ? 'You are a helpful assistant for the NITC Wiki (National Institute of Technology Calicut). Answer questions concisely from your knowledge.'
    : SYSTEM_PROMPT
  const msgs: any[] = [{ role: 'system', content: prompt }]
  for (const m of history) {
    if (m.role === 'user') msgs.push({ role: 'user', content: m.content })
    else if (m.role === 'assistant') {
      if (m.toolCalls) {
        msgs.push({
          role: 'assistant',
          content: null,
          tool_calls: m.toolCalls.map((tc) => ({ ...tc, type: 'function' })),
        })
      } else {
        msgs.push({ role: 'assistant', content: m.content })
      }
    } else if (m.role === 'tool') {
      msgs.push({ role: 'tool', tool_call_id: m.toolCallId, content: m.content })
    }
  }
  return msgs
}

async function* ask(history: HistoryMsg[], settings: ReturnType<typeof Settings.getAll>): AsyncGenerator<StreamEvent> {
  const isOllama = settings.ollamaMode
  const messages = buildMessages(history, isOllama)

  let targetUrl: string
  let body: Record<string, unknown>
  let headers: Record<string, string>

  if (isOllama) {
    const base = settings.apiBaseUrl.replace(/\/+$/, '').replace(/\/v1$/, '')
    targetUrl = base + '/api/chat'
    body = {
      model: settings.model || 'gemma4:e4b',
      messages,
      stream: true,
    }
    headers = { 'Content-Type': 'application/json' }
  } else {
    body = {
      model: settings.model || 'openai/gpt-4o-mini',
      messages,
      tools: TOOLS.map((t) => ({ type: 'function', function: t })),
      tool_choice: 'auto',
      stream: true,
    }

    // Direct fetch to the provider — providers that block browser CORS are
    // unsupported in this build (no relay exists anymore).
    targetUrl = settings.apiBaseUrl.replace(/\/+$/, '') + '/chat/completions'

    headers = { 'Content-Type': 'application/json' }
    if (settings.apiKey) headers['Authorization'] = 'Bearer ' + settings.apiKey
  }

  const res = await fetch(targetUrl, { method: 'POST', headers, body: JSON.stringify(body) })

  if (!res.ok) {
    const text = await res.text()
    throw new Error('API error ' + res.status + ': ' + text.slice(0, 200))
  }

  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const toolCallsAccum: Record<number, ToolCall> = {}
  let finishedToolCalls = false

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      // Parse line — OpenAI uses "data: " prefix, Ollama sends raw JSON
      let payload: string
      if (isOllama) {
        payload = trimmed
      } else {
        if (!trimmed.startsWith('data: ')) continue
        payload = trimmed.slice(6).trim()
        if (payload === '[DONE]') {
          if (finishedToolCalls) {
            yield { type: 'tool_calls_complete', tool_calls: Object.values(toolCallsAccum) }
          }
          return
        }
      }

      try {
        const chunk = JSON.parse(payload)

        if (isOllama) {
          // Ollama format: { message: { role, content }, done }
          if (chunk.message?.content) {
            yield { type: 'text', content: chunk.message.content }
          }
          if (chunk.done) return
        } else {
          // OpenAI format
          const delta = chunk.choices?.[0]?.delta
          if (!delta) continue

          if (delta.tool_calls) {
            for (const tc of delta.tool_calls) {
              const idx = tc.index as number
              if (!toolCallsAccum[idx]) {
                toolCallsAccum[idx] = { id: '', function: { name: '', arguments: '' } }
              }
              if (tc.id) toolCallsAccum[idx].id = tc.id
              if (tc.function) {
                if (tc.function.name) toolCallsAccum[idx].function.name += tc.function.name
                if (tc.function.arguments) toolCallsAccum[idx].function.arguments += tc.function.arguments
              }
            }
          }
          if (delta.content) {
            yield { type: 'text', content: delta.content }
          }
          if (chunk.choices?.[0]?.finish_reason === 'tool_calls') {
            finishedToolCalls = true
          }
        }
      } catch {
        // skip malformed chunks
      }
    }
  }

  if (finishedToolCalls) {
    yield { type: 'tool_calls_complete', tool_calls: Object.values(toolCallsAccum) }
  }
}

interface ToolResult {
  id: string
  name: string
  result: any
  error: string | null
}

async function executeToolCalls(
  events: StreamEvent[],
  history: HistoryMsg[],
): Promise<ToolResult[]> {
  let toolCalls: ToolCall[] = []
  for (const e of events) {
    if (e.type === 'tool_calls_complete') {
      toolCalls = e.tool_calls
    }
  }

  if (toolCalls.length === 0) return []

  history.push({
    role: 'assistant',
    toolCalls: toolCalls.map((tc) => ({
      id: tc.id,
      function: { name: tc.function.name, arguments: tc.function.arguments },
    })),
  })

  const results: ToolResult[] = []
  for (const tc of toolCalls) {
    try {
      const args = JSON.parse(tc.function.arguments || '{}')
      const result = await callTool(tc.function.name, args)
      const content = JSON.stringify(result)
      history.push({ role: 'tool', toolCallId: tc.id, content })
      results.push({ id: tc.id, name: tc.function.name, result, error: null })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      history.push({ role: 'tool', toolCallId: tc.id, content: 'Error: ' + msg })
      results.push({ id: tc.id, name: tc.function.name, result: null, error: msg })
    }
  }

  return results
}

export const AIOrchestrator = { ask, executeToolCalls, TOOLS }
