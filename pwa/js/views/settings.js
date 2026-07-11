function renderSettings() {
  const s = Settings.getAll();
  return `
    <div class="settings-page">
      <h2>Settings</h2>

      <section>
        <h3>AI Provider</h3>
        <label>
          <span>API Base URL</span>
          <input type="url" id="s-api-base" value="${escHtml(s.apiBaseUrl)}"
                 placeholder="https://openrouter.ai/api/v1">
        </label>
        <label>
          <span>API Key</span>
          <input type="password" id="s-api-key" value="${escHtml(s.apiKey)}"
                 placeholder="sk-...">
        </label>
        <label>
          <span>Model</span>
          <input type="text" id="s-model" value="${escHtml(s.model)}"
                 placeholder="openai/gpt-4o-mini">
        </label>
        <label class="checkbox-label">
          <input type="checkbox" id="s-ollama" ${s.ollamaMode ? 'checked' : ''}>
          <span>Ollama mode (use /api/chat instead of /v1)</span>
        </label>
        <label>
          <span>CORS Proxy <span class="badge-optional">if API blocks browser</span></span>
          <input type="url" id="s-proxy-url" value="${escHtml(s.proxyUrl)}"
                 placeholder="https://your-worker.workers.dev">
        </label>
        <p class="hint">NVIDIA blocks browser CORS. Use a Cloudflare Worker (see deploy/).
          Leave blank for OpenRouter/Groq/local Ollama (no key needed).</p>
      </section>

      <section>
        <h3>Wiki Editing <span class="badge-optional">optional</span></h3>
        <label>
          <span>Bot Username</span>
          <input type="text" id="s-bot-user" value="${escHtml(s.botUsername)}"
                 placeholder="e.g. MyBot@my-bot-password">
        </label>
        <label>
          <span>Bot Password</span>
          <input type="password" id="s-bot-pass" value="${escHtml(s.botPassword)}"
                 placeholder="from Special:BotPasswords">
        </label>
        <p class="hint">Get a bot password at
          <a href="https://wiki.fosscell.org/Special:BotPasswords" target="_blank" rel="noopener">
            wiki.fosscell.org/Special:BotPasswords</a>. Needs a Cloudflare Worker (see deploy/).</p>
      </section>

      <section>
        <h3>Appearance</h3>
        <label>
          <span>Theme</span>
          <select id="s-theme">
            <option value="system" ${s.theme === 'system' ? 'selected' : ''}>System</option>
            <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light</option>
            <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark</option>
          </select>
        </label>
      </section>

      <button id="s-save" class="btn-primary">Save Settings</button>
    </div>
  `;
}

function setupSettings() {
  document.getElementById('s-save').onclick = () => {
    const data = {
      apiBaseUrl: document.getElementById('s-api-base').value.trim(),
      apiKey: document.getElementById('s-api-key').value.trim(),
      model: document.getElementById('s-model').value.trim(),
      botUsername: document.getElementById('s-bot-user').value.trim(),
      botPassword: document.getElementById('s-bot-pass').value.trim(),
      proxyUrl: document.getElementById('s-proxy-url').value.trim(),
      ollamaMode: document.getElementById('s-ollama').checked,
      theme: document.getElementById('s-theme').value,
    };
    Settings.saveAll(data);
    applyTheme();
    showToast('Settings saved');
  };
}
