const DEFAULTS = {
  apiBaseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  botUsername: '',
  botPassword: '',
  proxyUrl: '',
  theme: 'system',
  ollamaMode: false,
};

const Settings = {
  get(key) {
    try {
      const val = localStorage.getItem('wiki_pwa_' + key);
      return val !== null ? JSON.parse(val) : DEFAULTS[key];
    } catch {
      return DEFAULTS[key];
    }
  },

  set(key, value) {
    localStorage.setItem('wiki_pwa_' + key, JSON.stringify(value));
  },

  getAll() {
    const s = {};
    for (const key in DEFAULTS) s[key] = Settings.get(key);
    return s;
  },

  saveAll(data) {
    for (const key in DEFAULTS) {
      if (key in data) Settings.set(key, data[key]);
    }
  },

  hasApiKey() {
    return !!Settings.get('apiKey');
  },

  getTheme() {
    const t = Settings.get('theme');
    if (t === 'dark') return 'dark';
    if (t === 'light') return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  },
};
