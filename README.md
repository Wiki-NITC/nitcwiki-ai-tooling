# NITC Wiki PWA

A Progressive Web App for interacting with the [NITC Wiki](https://wiki.fosscell.org) through AI chat, search, and direct editing — all from your browser, no backend required.

## Features

- **AI Chat** — Ask questions in natural language. The AI has 15 tools to read, search, and edit the wiki.
- **Wiki Reader** — Search and browse wiki pages in a mobile-optimized view.
- **Write support** — Create, edit, delete, and rename pages through AI or manually.
- **Installable** — Add to home screen, works offline (cached assets).

## AI Tools

The PWA exposes the following tools to the AI model via OpenAI-compatible function calling:

### Read tools
| Tool | Description |
|---|---|
| `wiki_search` | Full-text search across wiki pages |
| `get_page` | Rendered text content of a page |
| `get_page_wikitext` | Raw wikitext with templates and tables |
| `get_page_history` | Revision history with editors and timestamps |
| `get_links_here` | Pages that link to a given page |
| `get_recent_changes` | Recent edits across the entire wiki |
| `get_site_info` | Wiki metadata, statistics, and extensions |
| `get_file_info` | File metadata (images, PDFs, etc.) |
| `parse_wikitext` | Preview wikitext as rendered HTML |
| `cargo_query` | Query structured Cargo database tables |
| `list_category` | List pages in a wiki category |

### Write tools
| Tool | Description |
|---|---|
| `edit_page` | Update an existing wiki page |
| `create_page` | Create a new wiki page |
| `delete_page` | Delete a wiki page |
| `move_page` | Rename a wiki page |

## Quick Start

1. Open the hosted PWA
2. Tap **Settings** and enter your AI API credentials:
   - **API Base URL** — any OpenAI-compatible endpoint (e.g. `https://api.openai.com/v1`, `https://openrouter.ai/api/v1`, `https://api.groq.com/openai/v1`)
   - **API Key** — your key for that provider
   - **Model** — any model ID (try `openrouter/free` for auto-routing to available free models on OpenRouter)
3. Start asking questions!
4. (Optional) Set bot credentials in Settings to enable editing

### Local models (Ollama)

Run a model locally and point the PWA at it:

```bash
ollama pull gemma4:e4b     # 10 GB — decent function calling
ollama pull llama3.2:3b    # 2 GB — lightweight
ollama pull qwen2.5:7b     # 4.7 GB — good general purpose
```

Then set **API Base URL** to `http://localhost:11434/v1`, turn **Ollama Mode OFF**, and set the model name.

## Deploy

### Option 1: GitHub Pages

```bash
# Settings → Pages → Deploy from branch → main, folder /mobile/pwa
```

### Option 2: Cloudflare Pages

```bash
# Connect repo → Framework: None → Root directory: mobile/pwa
```

### Option 3: Any static host

Serve the `mobile/pwa/` directory. No server-side processing needed.

## CORS Proxy

Some AI providers block browser CORS requests. If you get a CORS error, deploy the included Cloudflare Worker:

```bash
cd mobile/pwa/deploy
npx wrangler deploy
```

Then in **Settings → Proxy URL**, set it to your worker URL.

The proxy handles:
- **AI API calls** — adds CORS headers to forwarded requests
- **Wiki edits** — forwards POST requests for page writing

## How it works

The PWA is a static site. It calls the MediaWiki API directly from your browser:

- **Reads**: JSONP (`format=json&callback=fn`) — works from any origin, no CORS needed
- **Edits**: POST via proxy (Cloudflare Worker) — the wiki doesn't set CORS headers
- **AI**: Your API key stays in `localStorage`, sent directly to your chosen provider
- **Tool loop**: The AI model calls tools, the browser executes them, and results are fed back to the model — all client-side

## File Structure

```
mobile/pwa/
├── index.html            # App shell
├── manifest.json          # PWA manifest
├── sw.js                  # Service worker (caches assets)
├── icons/                 # App icons
├── css/style.css          # Mobile-first dark-mode styles
├── js/
│   ├── app.js             # Hash-based router + theme
│   ├── wiki-api.js        # MediaWiki API client (JSONP reads, POST writes)
│   ├── ai-orchestrator.js # Function-calling loop with 15 tool definitions
│   ├── settings.js        # localStorage-backed settings
│   └── views/
│       ├── chat.js        # Chat UI with streaming, tool result display
│       ├── reader.js      # Wiki reader view
│       └── settings.js    # Settings form
└── deploy/
    ├── worker.js          # Cloudflare Worker for CORS proxy
    └── wrangler.toml      # Worker configuration
```

## Tech Stack

- **HTML/CSS/JS** — no build tools, no frameworks
- **Marked.js** (CDN) — markdown rendering
- **MediaWiki API** — JSONP for reads, POST (via proxy) for writes
- **OpenAI-compatible API** — any provider that speaks the chat completions format
