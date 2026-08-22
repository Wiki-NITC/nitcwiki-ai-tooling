import { useState } from 'hono/jsx'
import { Settings, type SettingsData } from '../lib/settings'
import { applyTheme, showToast } from '../lib/ui'

export default function SettingsView() {
  const [s, setS] = useState<SettingsData>(() => Settings.getAll())

  function update<K extends keyof SettingsData>(key: K, value: SettingsData[K]) {
    setS((prev) => ({ ...prev, [key]: value }))
  }

  function save() {
    Settings.saveAll(s)
    applyTheme()
    showToast('Settings saved')
  }

  return (
    <div class="settings-page">
      <h2>Settings</h2>

      <section>
        <h3>AI Provider</h3>
        <label>
          <span>API Base URL</span>
          <input
            type="url"
            value={s.apiBaseUrl}
            placeholder="https://openrouter.ai/api/v1"
            onInput={(e) => update('apiBaseUrl', (e.currentTarget as HTMLInputElement).value.trim())}
          />
        </label>
        <label>
          <span>API Key</span>
          <input
            type="password"
            value={s.apiKey}
            placeholder="sk-..."
            onInput={(e) => update('apiKey', (e.currentTarget as HTMLInputElement).value.trim())}
          />
        </label>
        <label>
          <span>Model</span>
          <input
            type="text"
            value={s.model}
            placeholder="openai/gpt-4o-mini"
            onInput={(e) => update('model', (e.currentTarget as HTMLInputElement).value.trim())}
          />
        </label>
        <label class="checkbox-label">
          <input
            type="checkbox"
            checked={s.ollamaMode}
            onChange={(e) => update('ollamaMode', (e.currentTarget as HTMLInputElement).checked)}
          />
          <span>Ollama mode (use /api/chat instead of /v1)</span>
        </label>
        <p class="hint">
          OpenRouter, Groq, and local Ollama work directly from the browser. Providers
          without CORS support (e.g. NVIDIA NIM) aren't usable in this build — requests go
          straight from your browser to the provider.
        </p>
      </section>

      <section>
        <h3>Wiki Editing <span class="badge-optional">optional</span></h3>
        <label>
          <span>Bot Username</span>
          <input
            type="text"
            value={s.botUsername}
            placeholder="e.g. MyBot@my-bot-password"
            onInput={(e) => update('botUsername', (e.currentTarget as HTMLInputElement).value.trim())}
          />
        </label>
        <label>
          <span>Bot Password</span>
          <input
            type="password"
            value={s.botPassword}
            placeholder="from Special:BotPasswords"
            onInput={(e) => update('botPassword', (e.currentTarget as HTMLInputElement).value.trim())}
          />
        </label>
        <p class="hint">
          Get a bot password at{' '}
          <a href="https://wiki.fosscell.org/Special:BotPasswords" target="_blank" rel="noopener">
            wiki.fosscell.org/Special:BotPasswords
          </a>. Login happens automatically when the AI first writes to the wiki.
        </p>
      </section>

      <section>
        <h3>Appearance</h3>
        <label>
          <span>Theme</span>
          <select value={s.theme} onChange={(e) => update('theme', (e.currentTarget as HTMLSelectElement).value as SettingsData["theme"])}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </section>

      <button class="btn-primary" onClick={save}>Save Settings</button>
    </div>
  )
}
