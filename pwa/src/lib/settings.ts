export type Theme = 'system' | 'light' | 'dark'

export interface SettingsData {
  apiBaseUrl: string
  apiKey: string
  model: string
  botUsername: string
  botPassword: string
  theme: Theme
  ollamaMode: boolean
}

const DEFAULTS: SettingsData = {
  apiBaseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  botUsername: '',
  botPassword: '',
  theme: 'system',
  ollamaMode: false,
}

const PREFIX = 'wiki_pwa_'

export const Settings = {
  get<K extends keyof SettingsData>(key: K): SettingsData[K] {
    try {
      const val = localStorage.getItem(PREFIX + key)
      return val !== null ? JSON.parse(val) : DEFAULTS[key]
    } catch {
      return DEFAULTS[key]
    }
  },

  set<K extends keyof SettingsData>(key: K, value: SettingsData[K]): void {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  },

  getAll(): SettingsData {
    const s = {} as Record<keyof SettingsData, unknown>
    for (const key of Object.keys(DEFAULTS) as (keyof SettingsData)[]) {
      s[key] = Settings.get(key)
    }
    return s as SettingsData
  },

  saveAll(data: Partial<SettingsData>): void {
    for (const key of Object.keys(DEFAULTS) as (keyof SettingsData)[]) {
      if (key in data) Settings.set(key, data[key]!)
    }
  },

  hasApiKey(): boolean {
    return !!Settings.get('apiKey')
  },

  hasBotCredentials(): boolean {
    return !!Settings.get('botUsername') && !!Settings.get('botPassword')
  },

  getTheme(): 'light' | 'dark' {
    const t = Settings.get('theme')
    if (t === 'dark') return 'dark'
    if (t === 'light') return 'light'
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  },
}
