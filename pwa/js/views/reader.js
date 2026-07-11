function renderReader() {
  return `
    <div class="reader-page">
      <div class="reader-header">
        <h2>Wiki Reader</h2>
      </div>
      <div class="reader-search">
        <input type="search" id="reader-search-input" placeholder="Search the wiki...">
        <button id="reader-search-btn" class="btn-icon">🔍</button>
      </div>
      <div id="reader-results" class="reader-results"></div>
      <div id="reader-content" class="reader-content"></div>
    </div>
  `;
}

function setupReader() {
  const searchInput = document.getElementById('reader-search-input');
  const searchBtn = document.getElementById('reader-search-btn');
  const results = document.getElementById('reader-results');
  const content = document.getElementById('reader-content');

  async function doSearch() {
    const query = searchInput.value.trim();
    if (!query) return;

    results.innerHTML = '<p class="loading">Searching...</p>';
    content.innerHTML = '';

    try {
      const pages = await WikiAPI.searchPages(query, 20);
      if (pages.length === 0) {
        results.innerHTML = '<p class="empty">No results found.</p>';
        return;
      }

      results.innerHTML = '<ul class="page-list">' +
        pages.map(p => `
          <li>
            <a href="#" class="page-link" data-title="${escHtml(p.title)}">
              <strong>${escHtml(p.title)}</strong>
              ${p.extract ? '<span class="extract">' + escHtml(p.extract.slice(0, 150)) + '</span>' : ''}
            </a>
          </li>
        `).join('') +
      '</ul>';

      results.querySelectorAll('.page-link').forEach(a => {
        a.onclick = async (e) => {
          e.preventDefault();
          await openPage(a.dataset.title);
        };
      });
    } catch (err) {
      results.innerHTML = '<p class="error">Error: ' + escHtml(err.message) + '</p>';
    }
  }

  searchBtn.onclick = doSearch;
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch();
  });

  // Check for ?title= param in hash
  const title = getHashParam('title');
  if (title) openPage(title);
}

async function openPage(title) {
  const results = document.getElementById('reader-results');
  const content = document.getElementById('reader-content');

  content.innerHTML = '<p class="loading">Loading page...</p>';
  results.innerHTML = '';

  try {
    const page = await WikiAPI.getPage(title);
    if (!page) {
      content.innerHTML = '<p class="empty">Page not found: ' + escHtml(title) + '</p>';
      return;
    }

    // Get full HTML for proper rendering
    let html = '';
    try {
      html = await WikiAPI.getPageHtml(title);
    } catch {
      html = '<p>' + escHtml(page.extract || '(no content)') + '</p>';
    }

    content.innerHTML = `
      <div class="page-view">
        <h1>${escHtml(page.title)}</h1>
        <div class="page-body">${html}</div>
        <a href="https://wiki.fosscell.org/${encodeURIComponent(page.title)}" target="_blank" class="btn-link">
          Open on wiki ↗
        </a>
      </div>
    `;
  } catch (err) {
    content.innerHTML = '<p class="error">Error: ' + escHtml(err.message) + '</p>';
  }
}
