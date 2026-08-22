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
]

async function callTool(name: string, args: any): Promise<any> {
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

Available tools: wiki_search, get_page, get_page_wikitext, get_page_history, get_links_here, get_recent_changes, get_site_info, get_file_info, parse_wikitext, cargo_query, list_category, edit_page, create_page, delete_page, move_page. Use ONLY these exact tool names.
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
        msgs.push({ role: 'assistant', content: null, tool_calls: m.toolCalls })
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
