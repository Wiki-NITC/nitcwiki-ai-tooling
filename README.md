# NITC Wiki PWA — Mobile App

A mobile-friendly Progressive Web App for the [NITC Wiki](https://wiki.fosscell.org).

Ask questions about the wiki using AI, search pages, browse content — all from your phone.

## Features

- **AI Chat** — Ask questions in natural language. The AI searches and reads the wiki to answer.
- **Wiki Reader** — Search and browse wiki pages in a mobile-optimized view.
- **Settings** — Configure your AI provider (OpenRouter, Groq, OpenAI, etc.) and bot password for editing.
- **Installable** — Add to home screen, works offline (cached assets).

## Quick Start (for users)

1. Open **https://fosscell.github.io/wiki-mcp/mobile/pwa/** (or wherever it's hosted)
2. Tap **Settings** and enter your AI API key
   - Get a free key from [OpenRouter](https://openrouter.ai) ($1 free credit, no phone required)
   - Or use [Groq](https://console.groq.com) (free tier, fast)
   - Or any OpenAI-compatible API (OpenAI, Together, DeepSeek, etc.)
3. Start asking questions!
4. (Optional) Add a bot password in Settings to enable editing
5. Install to home screen: share menu → "Add to Home Screen"

## Deploy (for admins)

### Option 1: GitHub Pages (free, recommended)

```bash
# Push the repo, then in GitHub repo Settings → Pages:
# Source: Deploy from branch
# Branch: main
# Folder: /mobile/pwa
```

Your PWA will be live at `https://<username>.github.io/<repo>/mobile/pwa/`.

### Option 2: Cloudflare Pages (free)

```bash
# Connect your repo → Framework: None → Root directory: mobile/pwa
```

### Option 3: Any static host

Just serve the `mobile/pwa/` directory. No server-side processing needed.

## CORS Proxy (for NVIDIA API users)

Some AI providers (like NVIDIA) block browser CORS requests. If you get a CORS error, deploy the included Cloudflare Worker:

```bash
cd mobile/pwa/deploy
npm install -g wrangler
wrangler deploy
```

Then in PWA **Settings → CORS Proxy**, set it to: `https://nitc-wiki-api.<your-name>.workers.dev`

This single proxy handles:
- **AI API calls** — routes through the worker to add CORS headers
- **Wiki edits** — forwards POST requests for page editing

Without the proxy, OpenRouter and Groq work directly. NVIDIA needs the proxy.

## How it works

The PWA is a static site. It calls the MediaWiki API directly from your browser:

- **Reads**: JSONP (`format=json&callback=fn`) — works from any origin, no CORS needed
- **Edits**: Optional Cloudflare Worker proxy — forwards POST requests with CORS headers
- **AI**: Your API key stored in `localStorage`, sent directly to your chosen provider
- **No backend**: The PWA has zero server-side code. It's just HTML/CSS/JS.

## File Structure

```
mobile/pwa/
├── index.html         # App shell
├── manifest.json       # PWA manifest
├── sw.js               # Service worker
├── icons/              # App icons
├── css/style.css       # Mobile-first styles
├── js/
│   ├── app.js          # Router and init
│   ├── wiki-api.js     # MediaWiki API client (JSONP)
│   ├── ai-orchestrator.js  # AI function-calling loop
│   ├── settings.js     # localStorage wrapper
│   └── views/
│       ├── chat.js     # Chat UI
│       ├── reader.js   # Wiki reader
│       └── settings.js # Settings form
└── deploy/
    ├── worker.js       # Optional Cloudflare Worker
    └── wrangler.toml   # Worker config
```

## Tech Stack

- **HTML/CSS/JS** — no build tools, no frameworks
- **Marked.js** (CDN) — markdown rendering
- **MediaWiki API** — JSONP for reads, POST (via proxy) for writes
- **OpenAI-compatible API** — any provider (OpenRouter, Groq, OpenAI, etc.)
