const initialTitles = [
  'Sekiro Shadows Die Twice', 'Tekken 5: Dark Resurrection', 'Resident Evil 6', 'Resident Evil 5',
  'Resident Evil (1996)', 'Resident Evil 2 (1998)', 'Resident Evil 3 Nemesis (1999)', 'Plants VS Zombies',
  'Manhunt', 'Killer Bean', 'Grand Theft Auto: Vice City', 'Grand Theft Auto IV',
  'Grand Theft Auto: San Andreas', 'Dead Island', 'Detroit Become Human', 'Prince of Persia The Two Thrones',
  "Assassin's Creed", "Assassin's Creed II", "Assassin's Creed Brotherhood", "Assassin's Creed III Remastered",
  "Assassin's Creed Revelations", 'Grand Theft Auto III', 'Resident Evil 4', 'Far Cry'
];
const storageKey = 'savepoint-games-v1';
const allowedImage = value => {
  if (!value) return '';
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
  catch { return ''; }
};
function normalize(game, index = 0) {
  return {
    title: String(game.title || '').trim().slice(0, 160),
    completed: Boolean(game.completed),
    genre: String(game.genre || '').trim().slice(0, 40),
    platform: String(game.platform || '').trim().slice(0, 60),
    completedAt: /^\d{4}-\d{2}-\d{2}$/.test(game.completedAt || '') ? game.completedAt : '',
    playtime: Math.max(0, Math.min(99999, Number(game.playtime) || 0)),
    rating: Math.max(0, Math.min(5, Number(game.rating) || 0)),
    notes: String(game.notes || '').slice(0, 1500),
    cover: allowedImage(String(game.cover || '')),
    addedAt: Number(game.addedAt) || Date.now() - index
  };
}
let games;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  games = Array.isArray(saved) ? saved.map(normalize).filter(game => game.title) : null;
} catch { games = null; }
if (!games) games = initialTitles.map((title, index) => normalize({ title, completed: true, addedAt: Date.now() - index }));

const list = document.querySelector('#game-list');
const search = document.querySelector('#search');
const empty = document.querySelector('#empty-state');
const form = document.querySelector('#add-form');
const importPanel = document.querySelector('#import-panel');
let filter = 'all';
let pendingImport = [];

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(games)); }
  catch { announce('Browser storage is full or unavailable. Export a backup to preserve changes.'); }
}
function announce(message) { document.querySelector('#import-message').textContent = message; }
function plural(n, word) { return `${n} ${word}${n === 1 ? '' : 's'}`; }
function updateOptions(id, values, label) {
  const select = document.querySelector(id), current = select.value;
  const sorted = [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(new Option(`All ${label}`, 'all'), ...sorted.map(value => new Option(value, value)));
  if (sorted.includes(current)) select.value = current;
}
function drawFilters() {
  updateOptions('#genre-filter', games.map(game => game.genre), 'genres');
  updateOptions('#platform-filter', games.map(game => game.platform), 'platforms');
}
function visibleGames() {
  const query = search.value.trim().toLocaleLowerCase();
  const genre = document.querySelector('#genre-filter').value;
  const platform = document.querySelector('#platform-filter').value;
  const sort = document.querySelector('#sort-by').value;
  const result = games.map((game, index) => ({ ...game, index })).filter(game =>
    game.title.toLocaleLowerCase().includes(query) &&
    (filter === 'all' || (filter === 'completed' ? game.completed : !game.completed)) &&
    (genre === 'all' || game.genre === genre) && (platform === 'all' || game.platform === platform)
  );
  const comparators = {
    added: (a,b) => b.addedAt - a.addedAt,
    'title-asc': (a,b) => a.title.localeCompare(b.title),
    'title-desc': (a,b) => b.title.localeCompare(a.title),
    'completed-new': (a,b) => (b.completedAt || '').localeCompare(a.completedAt || '') || b.addedAt - a.addedAt,
    rating: (a,b) => b.rating - a.rating || a.title.localeCompare(b.title),
    playtime: (a,b) => b.playtime - a.playtime || a.title.localeCompare(b.title)
  };
  return result.sort(comparators[sort]);
}
function editField(game, index, key, label, type = 'text', options = {}) {
  const wrap = document.createElement('label'); wrap.className = `detail-field ${key}`; wrap.textContent = label;
  const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') input.type = type;
  input.value = game[key] ?? '';
  if (options.max) input.maxLength = options.max;
  if (options.step) input.step = options.step;
  if (options.min !== undefined) input.min = options.min;
  if (options.maxNum !== undefined) input.max = options.maxNum;
  if (options.placeholder) input.placeholder = options.placeholder;
  if (type === 'url') input.placeholder = 'https://…';
  input.addEventListener('change', () => {
    let value = input.value.trim();
    if (key === 'cover') {
      value = allowedImage(value);
      if (input.value && !value) { input.setCustomValidity('Use an http or https image address.'); input.reportValidity(); return; }
      input.setCustomValidity('');
    }
    if (key === 'playtime' || key === 'rating') value = Number(value) || 0;
    games[index][key] = value; save(); render();
  });
  wrap.append(input); return wrap;
}
function render() {
  drawFilters();
  const shown = visibleGames();
  list.replaceChildren(...shown.map(game => {
    const row = document.createElement('li'); row.className = `game-row${game.completed ? ' is-complete' : ''}`;
    const primary = document.createElement('div'); primary.className = 'game-primary';
    const titleLine = document.createElement('div'); titleLine.className = 'game-title';
    if (game.cover) {
      const cover = document.createElement('img'); cover.className = 'game-cover'; cover.src = game.cover; cover.alt = ''; cover.loading = 'lazy';
      cover.addEventListener('error', () => cover.remove(), { once: true }); titleLine.append(cover);
    }
    const check = document.createElement('input'); check.className = 'game-check'; check.type = 'checkbox'; check.checked = game.completed;
    check.setAttribute('aria-label', `Mark ${game.title} ${game.completed ? 'in progress' : 'completed'}`);
    check.addEventListener('change', () => {
      games[game.index].completed = check.checked;
      if (check.checked && !games[game.index].completedAt) games[game.index].completedAt = new Date().toISOString().slice(0,10);
      if (!check.checked) games[game.index].completedAt = '';
      save(); render();
    });
    const name = document.createElement('span'); name.className = 'game-name'; name.textContent = game.title; titleLine.append(check, name);
    const meta = document.createElement('div'); meta.className = 'game-meta';
    [game.genre, game.platform, game.completedAt ? `Finished ${game.completedAt}` : '', game.playtime ? `${game.playtime}h played` : '', game.rating ? `★ ${game.rating}/5` : ''].filter(Boolean).forEach(text => { const chip = document.createElement('span'); chip.textContent = text; meta.append(chip); });
    primary.append(titleLine, meta);
    const status = document.createElement('span'); status.className = `game-status${game.completed ? '' : ' playing'}`; status.textContent = game.completed ? 'COMPLETED' : 'IN PROGRESS';
    const details = document.createElement('details'); details.className = 'game-details';
    const summary = document.createElement('summary'); summary.textContent = 'EDIT DETAILS';
    const fields = document.createElement('div'); fields.className = 'detail-grid';
    fields.append(editField(game, game.index, 'genre', 'Genre', 'text', { max: 40 }), editField(game, game.index, 'platform', 'Platform', 'text', { max: 60 }), editField(game, game.index, 'completedAt', 'Completion date', 'date'), editField(game, game.index, 'playtime', 'Hours played', 'number', { min: 0, maxNum: 99999, step: '0.5' }), editField(game, game.index, 'rating', 'Rating (0–5)', 'number', { min: 0, maxNum: 5, step: '0.5' }), editField(game, game.index, 'cover', 'Cover image URL', 'url'), editField(game, game.index, 'notes', 'Personal notes', 'textarea', { max: 1500, placeholder: 'Favorite moments, thoughts, or memories…' }));
    details.append(summary, fields); row.append(primary, status, details); return row;
  }));
  const completed = games.filter(game => game.completed).length, total = games.length, percent = total ? Math.round(completed / total * 100) : 0;
  document.querySelector('#complete-count').textContent = completed;
  document.querySelector('#remaining-count').textContent = total - completed;
  document.querySelector('#all-count').textContent = total;
  document.querySelector('#progress-label').textContent = `${percent}% COMPLETE`;
  document.querySelector('#progress-fill').style.width = `${percent}%`;
  document.querySelector('#showing-count').textContent = `SHOWING ${plural(shown.length, 'TITLE').toUpperCase()}`;
  empty.hidden = shown.length !== 0;
}

function csvRows(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(cells => cells.some(cell => cell.trim()));
}
function parseImport(text, fileName) {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'json' || text.trim().startsWith('[') || text.trim().startsWith('{')) {
    const parsed = JSON.parse(text); const records = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.games) ? parsed.games : null);
    if (!records) throw new Error('JSON must contain an array of game titles or game objects.');
    return records.map(item => typeof item === 'string' ? normalize({ title: item, completed: false }) : normalize(item)).filter(item => item.title);
  }
  if (ext === 'csv') {
    const rows = csvRows(text); if (!rows.length) return [];
    const headers = rows[0].map(value => value.trim().toLowerCase());
    const hasHeaders = headers.some(value => ['title','game','name'].includes(value));
    if (!hasHeaders) return rows.map(row => normalize({ title: row[0], completed: false, genre: row[1], platform: row[2] })).filter(game => game.title);
    const at = (...keys) => headers.findIndex(value => keys.includes(value));
    return rows.slice(1).map(row => normalize({
      title: row[at('title','game','name')] || '', genre: row[at('genre')] || '', platform: row[at('platform','system') ] || '',
      completed: /^(true|yes|done|completed|1|x)$/i.test(row[at('completed','status')] || ''),
      completedAt: row[at('completedat','completion date','date')] || '', playtime: row[at('playtime','hours')] || 0,
      rating: row[at('rating')] || 0, notes: row[at('notes')] || '', cover: row[at('cover','image','coverurl')] || ''
    })).filter(game => game.title);
  }
  return text.split(/\r?\n/).map(line => {
    const source = line.trim();
    const completed = /^[-*+]\s+\[[xX]\]/.test(source);
    const title = source.replace(/^[-*+]\s+\[[ xX]\]\s*/, '').replace(/^[-*+]\s+/, '').replace(/^\d+[.)]\s+/, '').replace(/^#+\s*/, '').trim();
    return { title, completed };
  }).filter(game => game.title && !/^completed games$/i.test(game.title) && !/^title\s*[,|\t]/i.test(game.title)).map(game => normalize(game));
}
function stageImport(records) {
  const existing = new Set(games.map(game => game.title.toLocaleLowerCase()));
  const staged = [], seen = new Set(existing);
  for (const game of records) {
    if (!game.title || seen.has(game.title.toLocaleLowerCase())) continue;
    seen.add(game.title.toLocaleLowerCase()); staged.push(game);
  }
  pendingImport = staged;
  const preview = document.querySelector('#import-preview'), wrap = document.querySelector('#import-preview-wrap');
  preview.replaceChildren(...staged.slice(0, 50).map(game => { const li = document.createElement('li'); li.textContent = game.title; return li; }));
  if (staged.length > 50) { const li = document.createElement('li'); li.textContent = `…and ${staged.length - 50} more`; preview.append(li); }
  wrap.hidden = staged.length === 0;
  document.querySelector('#preview-count').textContent = `${plural(staged.length, 'new title')} ready to add`;
  announce(staged.length ? 'Review the preview, then add these titles.' : 'No new titles found. Existing games and blank lines are skipped.');
}

document.querySelectorAll('.filter').forEach(button => button.addEventListener('click', () => {
  filter = button.dataset.filter; document.querySelectorAll('.filter').forEach(item => item.classList.toggle('active', item === button)); render();
}));
search.addEventListener('input', render);
['#genre-filter','#platform-filter','#sort-by'].forEach(selector => document.querySelector(selector).addEventListener('change', render));
document.querySelector('#add-toggle').addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) document.querySelector('#new-game').focus(); });
form.addEventListener('submit', event => {
  event.preventDefault(); const input = document.querySelector('#new-game'), title = input.value.trim(); if (!title) return;
  if (games.some(game => game.title.toLocaleLowerCase() === title.toLocaleLowerCase())) { input.setCustomValidity('This game is already in your list.'); input.reportValidity(); input.addEventListener('input', () => input.setCustomValidity(''), { once: true }); return; }
  games.unshift(normalize({ title, genre: document.querySelector('#new-genre').value, platform: document.querySelector('#new-platform').value, completed: false })); save(); form.reset(); form.hidden = true;
  filter = 'all'; document.querySelectorAll('.filter').forEach(button => button.classList.toggle('active', button.dataset.filter === 'all')); render();
});
document.querySelector('#import-toggle').addEventListener('click', () => { importPanel.hidden = !importPanel.hidden; if (!importPanel.hidden) importPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
document.querySelector('#close-import').addEventListener('click', () => { importPanel.hidden = true; pendingImport = []; });
document.querySelector('#file-input').addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try { if (file.size > 5 * 1024 * 1024) throw new Error('File is over the 5 MB import limit.'); stageImport(parseImport(await file.text(), file.name)); }
  catch (error) { pendingImport = []; document.querySelector('#import-preview-wrap').hidden = true; announce(error instanceof SyntaxError ? 'That file could not be read. Check the JSON or CSV formatting and try again.' : error.message || 'Could not read this file.'); }
  event.target.value = '';
});
document.querySelector('#confirm-import').addEventListener('click', () => {
  if (!pendingImport.length) return;
  games = [...pendingImport.map((game, index) => normalize({ ...game, addedAt: Date.now() - index })), ...games];
  const count = pendingImport.length; pendingImport = []; save(); filter = 'all'; importPanel.hidden = true;
  document.querySelectorAll('.filter').forEach(button => button.classList.toggle('active', button.dataset.filter === 'all')); render();
  announce(`${plural(count, 'game')} added to your collection.`);
});
document.querySelector('#export-button').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), games }, null, 2)], { type: 'application/json' });
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `savepoint-games-${new Date().toISOString().slice(0,10)}.json`; link.click(); URL.revokeObjectURL(link.href);
});
const themeKey = 'savepoint-theme-v1';
function setTheme(theme) { document.documentElement.dataset.theme = theme; document.querySelector('#theme-toggle').textContent = theme === 'dark' ? 'LIGHT THEME' : 'DARK THEME'; document.querySelector('#theme-toggle').setAttribute('aria-pressed', String(theme === 'light')); document.querySelector('#theme-color').content = theme === 'dark' ? '#10110f' : '#f2efe8'; try { localStorage.setItem(themeKey, theme); } catch {} }
let savedTheme = 'dark'; try { savedTheme = localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark'; } catch {}
setTheme(savedTheme);
document.querySelector('#theme-toggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
render();
