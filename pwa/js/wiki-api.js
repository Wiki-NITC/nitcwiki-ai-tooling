const WIKI_SERVER = 'https://wiki.fosscell.org';
const API_URL = WIKI_SERVER + '/api.php';

function jsonp(url) {
  return new Promise((resolve, reject) => {
    const callback = 'wiki_cb_' + Math.random().toString(36).slice(2, 9);
    const fullUrl = url + '&format=json&callback=' + callback;
    window[callback] = (data) => { delete window[callback]; resolve(data); };
    const s = document.createElement('script');
    s.src = fullUrl;
    s.onerror = () => { delete window[callback]; reject(new Error('JSONP failed')); };
    document.head.appendChild(s);
    setTimeout(() => {
      if (window[callback]) { delete window[callback]; reject(new Error('JSONP timeout')); }
    }, 15000);
  });
}

function api(params) {
  const qs = Object.entries(params)
    .map(([k, v]) => k + '=' + encodeURIComponent(String(v)))
    .join('&');
  return jsonp(API_URL + '?' + qs);
}

async function postApi(params) {
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, v);
  const r = await fetch(API_URL, { method: 'POST', body: form });
  return r.json();
}

const WikiAPI = {
  WIKI_SERVER,

  async searchPages(query, limit = 10) {
    const data = await api({
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: limit,
      srprop: 'snippet',
    });
    const results = data.query?.search || [];
    return results.map(r => ({
      title: r.title,
      extract: r.snippet?.replace(/<[^>]+>/g, '') || '',
      url: WIKI_SERVER + '/' + encodeURIComponent(r.title),
    }));
  },

  async getPage(title) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'extracts|info',
      explaintext: '',
      inprop: 'url',
    });
    const pages = data.query.pages;
    const id = Object.keys(pages)[0];
    if (id === '-1') return null;
    return pages[id];
  },

  async getPageWikitext(title) {
    const data = await api({
      action: 'parse',
      page: title,
      prop: 'wikitext',
      disablelimitreport: '',
    });
    return data.parse?.wikitext?.['*'] || null;
  },

  async getPageHtml(title) {
    const data = await api({
      action: 'parse',
      page: title,
      prop: 'text',
      disablelimitreport: '',
    });
    return data.parse?.text?.['*'] || null;
  },

  async cargoQuery(tables, fields, whereClause = '', orderBy = '', limit = 50) {
    const params = { action: 'cargoquery', tables, fields, limit };
    if (whereClause) params.where = whereClause;
    if (orderBy) params.order_by = orderBy;
    const data = await api(params);
    return (data.cargoquery || []).map(r => r.title);
  },

  async categoryMembers(category, limit = 50) {
    const data = await api({
      action: 'query',
      list: 'categorymembers',
      cmtitle: 'Category:' + category,
      cmlimit: limit,
      cmprop: 'title|type',
    });
    return data.query?.categorymembers || [];
  },

  async getCsrfToken() {
    const data = await api({ action: 'query', meta: 'tokens', type: 'csrf' });
    return data.query.tokens.csrftoken;
  },

  async getPageHistory(title, limit = 20) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'revisions',
      rvlimit: limit,
      rvprop: 'ids|timestamp|user|comment|size',
    });
    const pages = data.query.pages;
    const id = Object.keys(pages)[0];
    if (id === '-1') return [];
    return pages[id].revisions || [];
  },

  async getLinksHere(title, limit = 50) {
    const data = await api({
      action: 'query',
      titles: title,
      prop: 'linkshere',
      lhlimit: limit,
    });
    const pages = data.query.pages;
    const id = Object.keys(pages)[0];
    return pages[id]?.linkshere || [];
  },

  async getRecentChanges(limit = 50) {
    const data = await api({
      action: 'query',
      list: 'recentchanges',
      rclimit: limit,
      rcprop: 'title|timestamp|user|comment|ids|sizes',
    });
    return data.query?.recentchanges || [];
  },

  async getSiteInfo() {
    const data = await api({
      action: 'query',
      meta: 'siteinfo',
      siprop: 'general|namespaces|statistics|extensions',
    });
    return data.query;
  },

  async getFileInfo(title) {
    title = title.replace(/^File:/, '');
    const data = await api({
      action: 'query',
      titles: 'File:' + title,
      prop: 'imageinfo',
      iiprop: 'url|size|mime|user|timestamp|comment',
    });
    const pages = data.query.pages;
    const id = Object.keys(pages)[0];
    if (id === '-1') return null;
    return pages[id];
  },

  async parseWikitext(wikitext) {
    const data = await api({
      action: 'parse',
      text: wikitext,
      prop: 'text',
      disablelimitreport: '',
      contentmodel: 'wikitext',
    });
    return data.parse?.text?.['*'] || null;
  },

  async postEdit(params) {
    const body = new URLSearchParams({ ...params, format: 'json' });
    const proxyUrl = Settings.get('proxyUrl');
    const url = proxyUrl ? proxyUrl.replace(/\/+$/, '') + '/wiki' : API_URL;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error.info);
    return data;
  },

  async editPage(title, text, summary, botUsername, botPassword) {
    const token = await WikiAPI.getCsrfToken();
    const params = {
      action: 'edit',
      title,
      text,
      summary: (summary ? 'Bot: ' + summary + ' — ' : '') + 'Wiki PWA',
      token,
      bot: '1',
    };
    if (botUsername && botPassword) {
      params.lgusername = botUsername;
      params.lgpassword = botPassword;
    }
    return WikiAPI.postEdit(params);
  },

  async createPage(title, text, summary, botUsername, botPassword) {
    const token = await WikiAPI.getCsrfToken();
    const params = {
      action: 'edit',
      title,
      text,
      summary: (summary ? 'Bot: ' + summary + ' — ' : '') + 'Wiki PWA',
      token,
      createonly: '1',
      bot: '1',
    };
    if (botUsername && botPassword) {
      params.lgusername = botUsername;
      params.lgpassword = botPassword;
    }
    return WikiAPI.postEdit(params);
  },

  async deletePage(title, reason, botUsername, botPassword) {
    const token = await WikiAPI.getCsrfToken();
    const params = {
      action: 'delete',
      title,
      reason: reason || 'No reason given',
      token,
    };
    if (botUsername && botPassword) {
      params.lgusername = botUsername;
      params.lgpassword = botPassword;
    }
    return WikiAPI.postEdit(params);
  },

  async movePage(fromTitle, toTitle, reason, botUsername, botPassword) {
    const token = await WikiAPI.getCsrfToken();
    const params = {
      action: 'move',
      from: fromTitle,
      to: toTitle,
      reason: reason || 'Moving page',
      token,
      movetalk: '1',
      movesubpages: '1',
    };
    if (botUsername && botPassword) {
      params.lgusername = botUsername;
      params.lgpassword = botPassword;
    }
    return WikiAPI.postEdit(params);
  },

};
