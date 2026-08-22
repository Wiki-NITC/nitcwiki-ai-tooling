import { Settings } from './settings'

export function applyTheme(): void {
  document.documentElement.dataset.theme = Settings.getTheme()
}

export function navigate(view: string): void {
  location.hash = '#' + view
}

export function showToast(msg: string, duration = 3000): void {
  let t = document.getElementById('toast')
  if (!t) {
    t = document.createElement('div')
    t.id = 'toast'
    t.className = 'toast'
    document.body.appendChild(t)
  }
  t.textContent = msg
  t.classList.add('visible')
  setTimeout(() => t.classList.remove('visible'), duration)
}

/** Parses hash params like "#reader&title=Some%20Page" */
export function getHashParam(key: string): string | null {
  const m = location.hash.match(new RegExp(key + '=([^&]*)'))
  return m ? decodeURIComponent(m[1]) : null
}
