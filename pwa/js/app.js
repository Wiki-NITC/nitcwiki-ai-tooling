const VIEWS = {
  chat: { render: renderChat, setup: setupChat, label: 'Chat' },
  reader: { render: renderReader, setup: setupReader, label: 'Reader' },
  settings: { render: renderSettings, setup: setupSettings, label: 'Settings' },
};

function escHtml(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function getHashParam(key) {
  const m = location.hash.match(new RegExp(key + '=([^&]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function applyTheme() {
  document.documentElement.dataset.theme = Settings.getTheme();
}

function showToast(msg, duration) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    t.className = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add('visible');
  setTimeout(() => t.classList.remove('visible'), duration || 3000);
}

function navigate(view) {
  location.hash = '#' + view;
}

function render() {
  const hash = location.hash.slice(1) || 'chat';
  const view = VIEWS[hash] || VIEWS.chat;

  document.getElementById('app-content').innerHTML = view.render();
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === hash);
  });
  view.setup();
  applyTheme();
}

window.onhashchange = render;

document.addEventListener('DOMContentLoaded', () => {
  const navHtml = Object.entries(VIEWS).map(([key, v]) =>
    `<button class="nav-btn" data-view="${key}" onclick="navigate('${key}')">${v.label}</button>`
  ).join('');
  document.getElementById('app-nav').innerHTML = navHtml;
  render();
});
