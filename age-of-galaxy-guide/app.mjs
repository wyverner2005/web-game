import {rules} from './rules.mjs';
import {factions} from './factions.mjs';
import {ideologies, scoreFields, total, rank, validMatch} from './scoring.mjs';

const $ = selector => document.querySelector(selector);
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nowDate = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Taipei'}).format(new Date());
const modeName = length => length === 1 ? '單人' : `${length} 人`;
const storageKey = 'silver-crescent-matches-v1';
const views = ['home','rules','factions','score','history'];
const chapterIds = ['setup','round','actions','tech','war','end'];

$('#rule-content').innerHTML = rules;

function showView() {
  const [route, chapter] = location.hash.slice(1).split('/');
  if (route === 'main') return;
  const view = views.includes(route) ? route : 'home';
  const isChange = document.body.dataset.view !== view;
  document.body.dataset.view = view;
  document.querySelectorAll('[data-view]').forEach(panel => {
    if (panel !== document.body) panel.hidden = panel.dataset.view !== view;
  });
  document.querySelectorAll('.nav-wrap nav a').forEach(link => {
    if (link.hash === '#' + view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (view === 'history') renderHistory();
  if (view === 'rules' && chapterIds.includes(chapter)) {
    requestAnimationFrame(() => document.getElementById(chapter).scrollIntoView());
  } else if (isChange || view === 'home') window.scrollTo({top:0,behavior:'instant'});
}
window.addEventListener('hashchange', showView);

let category = 'all';
const requestedFaction = new URLSearchParams(location.search).get('faction');
if (requestedFaction) { const selected = factions.find(f => f.id === requestedFaction); if(selected) $('#faction-search').value = selected.en; }
const factionFilters = $('#faction-filters');
factionFilters.innerHTML = `<button type="button" data-category="all" aria-pressed="true">全部派系</button>` +
  Object.entries(ideologies).map(([id, item]) => `<button type="button" class="${id}" data-category="${id}" aria-pressed="false"><span aria-hidden="true">${item.emblem}</span> ${item.name}</button>`).join('');

function factionCard(f, ideology) {
  return `<article class="faction-card ${f.ideology}" aria-labelledby="faction-${f.id}">
    <header class="faction-card-head">
      <img src="img/factions/${f.id}.webp" width="96" height="80" loading="lazy" decoding="async" alt="">
      <div>
        <span class="faction-type">${ideology.emblem} ${ideology.name}${f.promo ? ' · 募資卡' : ''}</span>
        <h3 id="faction-${f.id}">${f.name}</h3>
        <small class="muted">${f.en}</small>
      </div>
    </header>
    <dl class="faction-stats">
      <div><dt>適應</dt><dd>${f.planet}</dd></div>
      <div><dt>登場</dt><dd>${f.debut}</dd></div>
      <div><dt>棄牌支援</dt><dd>${f.support}</dd></div>
    </dl>
    <dl class="faction-abilities">${f.abilities.map(([name, timing, effect]) => `<div>
      <dt><strong>${name}</strong><span class="ability-timing${timing.startsWith('專屬科技') ? ' tech-timing' : ''}">${timing}</span></dt>
      <dd>${effect}</dd>
    </div>`).join('')}</dl>
    <a class="faction-audit-link" href="audit.html#${f.id}">查看官方來源與遊戲差異</a>
  </article>`;
}

const factionSearchText = value => value.normalize('NFKC').replaceAll('’', "'").toLocaleLowerCase();

function renderFactions() {
  const query = factionSearchText($('#faction-search').value).trim();
  const matches = factions.filter(f => (category === 'all' || category === f.ideology) &&
    factionSearchText([f.en,f.name,f.planet,f.aliases,ideologies[f.ideology].name,...f.abilities.flat()].join(' ')).includes(query));
  $('#faction-count').textContent = `顯示 ${matches.length} / ${factions.length} 個派系`;
  $('#faction-grid').innerHTML = Object.entries(ideologies).map(([id, data]) => {
    const group = matches.filter(f => f.ideology === id);
    if (!group.length) return '';
    return `<h2 class="faction-group ${id}"><span aria-hidden="true">${data.emblem}</span> ${data.name} <small>${data.en}</small></h2>` +
      group.map(f => factionCard(f, data)).join('');
  }).join('') || '<p class="empty">沒有符合的派系。可試試英文名稱，或切回全部派系。</p>';
}
factionFilters.addEventListener('click', event => {
  const button = event.target.closest('button[data-category]');
  if (!button) return;
  category = button.dataset.category;
  factionFilters.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', item === button));
  renderFactions();
});
$('#faction-search').addEventListener('input', renderFactions);
const ideOptions = '<option value="none">無聯盟計分理念</option>' +
  Object.entries(ideologies).map(([key,item]) => `<option value="${key}">${item.name}｜${item.rule}</option>`).join('');
const makePlayer = index => ({
  name:'', ideology:'none', stack:index + 1,
  ...Object.fromEntries(Object.keys(scoreFields).map(key => [key,0]))
});
let draft = Array.from({length:4}, (_,i) => makePlayer(i));
let saved = false;
let editingId = null;
const playerCount = $('#player-count');
const matchDate = $('#match-date');
const matchNote = $('#match-note');
const cards = $('#score-cards');
const count = () => Number(playerCount.value);
const displayName = (p,index) => p.name.trim() || (count() === 1 ? '指揮官' : `玩家 ${index + 1}`);

function renderScore() {
  cards.innerHTML = draft.slice(0,count()).map((p,index) => `<fieldset class="score-card" data-seat="${index}">
    <legend>${count() === 1 ? '指揮官' : `玩家 ${index + 1}`}</legend>
    <div class="input-grid">
      <label>名稱<input data-field="name" maxlength="36" value="${escape(p.name)}" placeholder="${displayName(makePlayer(index),index)}"></label>
      <label${count() === 1 ? ' hidden' : ''}>同聲望時的疊放<select data-field="stack">${Array.from({length:count()}, (_,i) => `<option value="${i+1}"${i+1 === Math.min(p.stack,count()) ? ' selected' : ''}>${i+1}${i === 0 ? ' · 最上層' : ''}</option>`).join('')}</select></label>
      <label class="wide">聯盟計分理念<select data-field="ideology">${ideOptions}</select></label>
      ${Object.entries(scoreFields).map(([key,field])=>`<label${field.ideology ? ` data-ideology="${field.ideology}"` : ''}>${field.name}<input type="number" min="0" max="${field.max}" step="1" inputmode="numeric" data-field="${key}" value="${p[key]}"></label>`).join('')}
    </div>
    <p class="score-subtotal"><span>預計分數</span><output aria-label="預計分數">0 VP</output></p>
    <p class="figure-note score-breakdown"></p>
  </fieldset>`).join('');
  cards.querySelectorAll('fieldset').forEach((card,i) => {
    card.querySelector('[data-field="ideology"]').value = draft[i].ideology;
    draft[i].stack = Math.min(draft[i].stack,count());
  });
  renderRanking();
}

function renderRanking() {
  const active = draft.slice(0,count()).map((p,i) => ({...p,name:displayName(p,i)}));
  cards.querySelectorAll('fieldset').forEach((card,i) => {
    const p = active[i];
    const parts = total(p);
    card.querySelectorAll('[data-ideology]').forEach(label => {
      label.hidden = label.dataset.ideology !== p.ideology;
      label.querySelector('input').disabled = label.hidden;
    });
    card.querySelector('output').value = `${parts.points} VP`;
    card.querySelector('.score-breakdown').textContent = `聲望 ${p.prestige} ＋ 星球 ${parts.galaxy} ＋ 文物 ${p.relics} ＋ 計分理念 ${parts.ideologyPoints} ＋ 派系 ${p.bonus}`;
  });
  const ranked = rank(active);
  $('#ranking').innerHTML = ranked.map(p => `<div class="rank-row"><span>${count() === 1 ? '✦' : `${p.rank}${p.tied ? '=' : ''}`}</span><span>${escape(p.name)}</span><strong>${p.points} VP</strong></div>`).join('');
  const unresolved = ranked.some(p => p.tied);
  if (unresolved) $('#ranking').insertAdjacentHTML('beforeend','<p class="figure-note">出現同分、同聲望且疊放位置相同的玩家。可依桌上的實際位置調整。</p>');
}

function dirty() {
  saved = false;
  $('#save-match').disabled = false;
  $('#save-match').textContent = editingId ? '更新對局紀錄' : '儲存這場對局';
  $('#score-status').textContent = '';
}
cards.addEventListener('input', event => {
  const input = event.target;
  if (!input.dataset.field) return;
  const key = input.dataset.field;
  const player = draft[Number(input.closest('fieldset').dataset.seat)];
  player[key] = input.type === 'number' ? Math.min(scoreFields[key].max,Math.max(0,Math.trunc(input.valueAsNumber || 0))) :
    key === 'stack' ? Number(input.value) : input.value;
  dirty();
  renderRanking();
});
playerCount.addEventListener('change', () => { dirty(); renderScore(); });
matchDate.addEventListener('input', dirty);
matchNote.addEventListener('input', dirty);

function loadMatches() {
  try {
    const matches = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(matches) ? matches.filter(validMatch) : [];
  } catch {
    return [];
  }
}
function persist(matches) {
  try { localStorage.setItem(storageKey, JSON.stringify(matches)); return true; }
  catch { return false; }
}

$('#score-form').addEventListener('submit', event => {
  event.preventDefault();
  if (saved) return;
  const match = {id:editingId ?? crypto.randomUUID(), date:matchDate.value, note:matchNote.value.trim(),
    players:draft.slice(0,count()).map((p,i) => ({...p,name:displayName(p,i)}))};
  if (!validMatch(match)) {
    $('#score-status').textContent = '請確認日期和計分欄位。';
    return;
  }
  const matches = loadMatches();
  if (!persist([match,...matches.filter(m => m.id !== match.id)])) {
    $('#score-status').textContent = '瀏覽器無法儲存。請確認瀏覽器允許此站保存資料。';
    return;
  }
  editingId = match.id;
  saved = true;
  $('#save-match').disabled = true;
  $('#save-match').textContent = '已儲存';
  $('#score-status').innerHTML = '這場對局已儲存。<a class="text-link" href="#history">查看對局紀錄 →</a>';
});

function clearScore() {
  draft = Array.from({length:4}, (_,i) => makePlayer(i));
  matchDate.value = nowDate();
  matchNote.value = '';
  editingId = null;
  dirty();
  renderScore();
}
$('#reset-match').addEventListener('click', clearScore);
function startScore() {
  clearScore();
  location.hash = 'score';
}

const historyList = $('#history-list');
function renderHistory() {
  const matches = loadMatches().sort((a,b) => b.date.localeCompare(a.date));
  $('#export-log').disabled = matches.length === 0;
  if (matches.length === 0) {
    historyList.innerHTML = '<div class="empty"><p>航行日誌還沒有對局。</p><p>完成第一場終局計分後，按「儲存這場對局」。</p></div>';
    return;
  }
  historyList.innerHTML = matches.map(m => {
    const ranked = rank(m.players);
    const leader = ranked.filter(p => p.rank === 1).map(p => escape(p.name)).join('、');
    return `<details class="record"><summary><strong>${m.date}</strong>　${modeName(m.players.length)} · ${leader} · ${ranked[0].points} VP</summary>
    ${m.note ? `<p>${escape(m.note)}</p>` : ''}
    <div class="table-wrap"><table><thead><tr><th>名次／玩家</th><th>聲望</th><th>星球</th><th>文物</th><th>聯盟計分理念</th><th>派系加分</th><th>總分</th></tr></thead>
    <tbody>${ranked.map(p=>`<tr><td>${m.players.length === 1 ? '' : p.rank + (p.tied ? '= ' : ' ')}${escape(p.name)}</td><td>${p.prestige}</td><td>${p.galaxy} <small class="muted">(${p.colonized} / ${p.developed})</small></td><td>${p.relics}</td><td>${ideologies[p.ideology]?.name ?? '無'} +${p.ideologyPoints}</td><td>${p.bonus}</td><td><strong>${p.points}</strong></td></tr>`).join('')}</tbody>
    </table></div><div class="form-actions"><button type="button" class="button secondary" data-edit="${m.id}">編輯紀錄</button><button type="button" class="button secondary danger" data-delete="${m.id}">刪除這場</button></div></details>`;
  }).join('');
}
historyList.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const matches = loadMatches();
  if (button.dataset.edit) {
    const match = matches.find(m => m.id === button.dataset.edit);
    if (!match) return;
    editingId = match.id;
    playerCount.value = String(match.players.length);
    matchDate.value = match.date;
    matchNote.value = match.note;
    draft = Array.from({length:4}, (_,i) => match.players[i] ?? makePlayer(i));
    dirty();
    renderScore();
    location.hash = 'score';
  } else if (button.dataset.delete && confirm('刪除這場對局紀錄？')) {
    if (persist(matches.filter(m => m.id !== button.dataset.delete))) {
      if (editingId === button.dataset.delete) clearScore();
      $('#history-status').textContent = '已刪除對局。';
      renderHistory();
    } else $('#history-status').textContent = '瀏覽器無法寫入紀錄。';
  }
});
$('.history-tools a').addEventListener('click', event => { event.preventDefault(); startScore(); });
$('#export-log').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({format:'silver-crescent-v1',matches:loadMatches()},null,2)], {type:'application/json'}));
  const a = document.createElement('a');
  a.href = url; a.download = `age-of-galaxy-${nowDate()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
$('#import-log').addEventListener('click', () => $('#log-file').click());
$('#log-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error();
    const data = JSON.parse(await file.text());
    if (!data || data.format !== 'silver-crescent-v1' || !Array.isArray(data.matches) || !data.matches.every(validMatch)) throw new Error();
    const matches = new Map(loadMatches().map(m => [m.id,m]));
    let added = 0;
    for (const m of data.matches) {
      if (matches.has(m.id)) continue;
      matches.set(m.id,m);
      added++;
    }
    if (!persist([...matches.values()])) {
      $('#history-status').textContent = '瀏覽器無法寫入備份。';
      return;
    }
    renderHistory();
    $('#history-status').textContent = `匯入 ${added} 場，略過 ${data.matches.length - added} 場重複紀錄。`;
  } catch {
    $('#history-status').textContent = '無法讀取。請選擇本網站匯出的 JSON 備份。';
  }
});
window.addEventListener('storage', event => {
  if (event.key === storageKey && document.body.dataset.view === 'history') renderHistory();
});

clearScore();
renderFactions();
showView();
