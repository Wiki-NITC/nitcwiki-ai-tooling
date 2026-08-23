import { useEffect, useRef, useState } from 'hono/jsx'
import { marked } from 'marked'
import {
  AIOrchestrator,
  type HistoryMsg,
  type StreamEvent,
} from '../lib/ai-orchestrator'
import { Settings } from '../lib/settings'
import { showToast } from '../lib/ui'

interface DisplayMsg {
  role: 'user' | 'assistant' | 'tool-result'
  content: string
  toolInfo?: string
  isError?: boolean
}

const EXAMPLES = [
  'When is FOSSMeet 2026?',
  'Tell me about Tathva',
  'What clubs are at NITC?',
]

const FOLLOW_UP_PROMPT =
  'Now give a concise answer based on the tool results above. If you have the information, answer directly. If not, say so.'

function isLocalBaseUrl(url: string): boolean {
  return url.includes('localhost') || url.includes('127.0.0.1') || url.includes('192.168.')
}

function Markdown({ text }: { text: string }) {
  return <div class="markdown" dangerouslySetInnerHTML={{ __html: marked.parse(text) as string }} />
}

export default function Chat() {
  const [messages, setMessages] = useState<DisplayMsg[]>([])
  const [processing, setProcessing] = useState(false)
  const [streamingText, setStreamingText] = useState<string | null>(null)
  const [thinkingText, setThinkingText] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const historyRef = useRef<HistoryMsg[]>([])
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, streamingText, thinkingText, processing])

  function adjustInput() {
    const input = inputRef.current
    if (!input) return
    input.style.height = 'auto'
    input.style.height = Math.min(input.scrollHeight, 150) + 'px'
  }

  /** Runs one ask() pass, rendering assistant text incrementally as it streams. */
  async function streamAnswer(history: HistoryMsg[]): Promise<StreamEvent[]> {
    const settings = Settings.getAll()
    const events: StreamEvent[] = []
    let text = ''
    let reasoning = ''

    setStreamingText(null)
    setThinkingText('')
    try {
      for await (const event of AIOrchestrator.ask(history, settings)) {
        events.push(event)
        if (event.type === 'reasoning') {
          reasoning += event.content
          setThinkingText(reasoning)
        } else if (event.type === 'text') {
          // Real content started; collapse the reasoning preview.
          if (reasoning) setThinkingText(null)
          text += event.content
          setStreamingText(text)
        }
      }
    } finally {
      setStreamingText(null)
      setThinkingText(null)
    }

    if (text) {
      setMessages((m) => [...m, { role: 'assistant', content: text }])
      history.push({ role: 'assistant', content: text })
    }
    return events
  }

  async function sendMessage(rawText?: string) {
    const text = (rawText ?? inputValue).trim()
    if (!text || processing) return

    const settings = Settings.getAll()
    if (!Settings.hasApiKey() && !isLocalBaseUrl(settings.apiBaseUrl)) {
      showToast('Set your API key in Settings first')
      return
    }

    setProcessing(true)
    setInputValue('')
    adjustInput()
    setMessages((m) => [...m, { role: 'user', content: text }])
    const history = historyRef.current
    history.push({ role: 'user', content: text })

    try {
      const events = await streamAnswer(history)

      if (events.some((e) => e.type === 'tool_calls_complete')) {
        const results = await AIOrchestrator.executeToolCalls(events, history)

        setMessages((m) => [
          ...m,
          ...results.map((r): DisplayMsg => ({
            role: 'tool-result',
            content:
              typeof r.result === 'object'
                ? JSON.stringify(r.result, null, 2)
                : String(r.result),
            toolInfo: r.name + ' → ' + (r.error ? 'Error: ' + r.error : 'Done'),
          })),
        ])

        // Follow-up answer over the tool results. Pushed into the real
        // history so both the prompt and the grounded answer persist.
        history.push({ role: 'user', content: FOLLOW_UP_PROMPT })
        await streamAnswer(history)
      }
    } catch (err) {
      setStreamingText(null)
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: 'Error: ' + (err instanceof Error ? err.message : String(err)),
          isError: true,
        },
      ])
    } finally {
      setProcessing(false)
    }
  }

  function clearChat() {
    historyRef.current = []
    setMessages([])
  }

  const sendDisabled = processing || !inputValue.trim()
  const showTyping = processing && streamingText === null && thinkingText === null

  return (
    <div class="chat-page">
      <div class="chat-header">
        <h2>Ask the Wiki</h2>
        <button class="btn-icon" title="Clear chat" onClick={clearChat}>🗑️</button>
      </div>

      <div class="chat-messages" ref={scrollRef}>
        {messages.length === 0 && !processing && (
          <div class="msg msg-welcome">
            <div class="msg-content">
              <p>Ask me anything about the NITC Wiki!</p>
              <p class="examples">
                Try: <button class="example-q" onClick={() => sendMessage(EXAMPLES[0])}>{EXAMPLES[0]}</button><br />
                <button class="example-q" onClick={() => sendMessage(EXAMPLES[1])}>{EXAMPLES[1]}</button><br />
                <button class="example-q" onClick={() => sendMessage(EXAMPLES[2])}>{EXAMPLES[2]}</button>
              </p>
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} class={'msg msg-' + m.role}>
            <div class="msg-content">
              {m.role === 'user' && <p>{m.content}</p>}
              {m.role === 'assistant' && (
                m.isError
                  ? <p class="error">{m.content}</p>
                  : <Markdown text={m.content} />
              )}
              {m.role === 'tool-result' && (
                <details>
                  <summary>{m.toolInfo || 'Tool result'}</summary>
                  <pre>{m.content}</pre>
                </details>
              )}
            </div>
          </div>
        ))}

        {showTyping && (
          <div class="msg msg-assistant typing">
            <div class="msg-content">
              <span class="dots"><span>.</span><span>.</span><span>.</span></span>
            </div>
          </div>
        )}

        {thinkingText !== null && (
          <div class="msg msg-assistant">
            <div class="msg-content">
              <p class="thinking">{thinkingText}</p>
            </div>
          </div>
        )}

        {streamingText !== null && (
          <div class="msg msg-assistant">
            <div class="msg-content">
              <Markdown text={streamingText} />
            </div>
          </div>
        )}
      </div>

      <div class="chat-input-bar">
        <textarea
          ref={inputRef}
          rows={1}
          placeholder="Ask a question..."
          value={inputValue}
          onInput={(e) => {
            setInputValue((e.currentTarget as HTMLTextAreaElement).value)
            adjustInput()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (!sendDisabled) sendMessage()
            }
          }}
        />
        <button class="btn-send" disabled={sendDisabled} onClick={() => sendMessage()}>
          Send
        </button>
      </div>
    </div>
  )
}
