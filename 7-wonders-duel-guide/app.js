"use strict";

const $ = id => document.getElementById(id);
const defaults = ["玩家一","玩家二"];
const scoreExtras = [
  ["divinities","神祇","神祇本身提供的終局分，例如阿斯塔特牌上剩餘金幣","☀"],
  ["temples","大神殿","填已建成的座數，1／2／3 座各得 5／12／21 分","⌂"]
];
const expansionLabels = {leaders:"Leaders", pantheon:"萬神殿", agora:"Agora"};
const scoreTitles = Object.fromEntries([...categories,...scoreExtras].map(([id,title]) => [id,title]));
Object.assign(scoreTitles,{military:"軍事優勢",leaders:"領袖",senate:"元老院議席"});
const draftKey = "duel-archive.draft.v1";
const historyKey = "duel-archive.history.v1";
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
};
const saveLocal = (key,value) => localStorage.setItem(key,JSON.stringify(value));
const esc = value => String(value).replace(/[&<>"']/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[character]);
const nameOf = (side,game = draft) => game.players[side].name.trim() || defaults[side];
const leaderById = id => leaders.find(leader => leader.id === id);
const trimmed = (value,max) => typeof value === "string" ? value.slice(0,max).trim() : "";

function cleanGame(raw) {
  if (!raw || !Array.isArray(raw.players) || raw.players.length !== 2 || !raw.players.every(p => p && typeof p === "object")) return null;
  const game = newDraft(Object.fromEntries(Object.keys(expansionLabels).map(mode => [mode,raw.modes?.[mode] === true])));
  game.result = Object.hasOwn(types,raw.result) && (raw.result !== "political" || game.modes.agora) ? raw.result : "civil";
  game.winner = raw.winner === 1 ? 1 : 0;
  game.military = [-10,-5,-2,0,2,5,10].includes(raw.military) ? raw.military : 0;
  game.chambers = senateValues.map((_,index) => [0,1].includes(raw.chambers?.[index]) ? raw.chambers[index] : null);
  game.note = trimmed(raw.note,400);
  const taken = new Set();
  game.players = raw.players.map(input => {
    const player = emptyPlayer();
    player.name = trimmed(input.name,30);
    for (const [id] of [...categories,...scoreExtras]) player.scores[id] = number(input.scores?.[id],id === "temples" ? 3 : 999);
    for (const id of Array.isArray(input.selected) ? input.selected : []) {
      const leader = leaderById(id);
      if (!leader || taken.has(id)) continue;
      player.selected.push(id);
      taken.add(id);
      player.counts[id] = (fields[leader.rule] ?? []).map((_,i) => number(input.counts?.[id]?.[i],bounds[leader.rule] ?? 99));
    }
    player.rome = input.rome === true;
    player.burial = input.burial === true;
    player.buried = player.selected.includes(input.buried) ? input.buried : "";
    player.cost = number(input.cost,99);
    return player;
  });
  return game;
}
function cleanRecord(raw) {
  const game = cleanGame(raw?.game);
  if (!game || typeof raw.id !== "string" || !/^[a-zA-Z0-9-]{1,100}$/.test(raw.id) || typeof raw.date !== "string" || !Number.isFinite(Date.parse(raw.date))) return null;
  if (game.modes.leaders && game.result === "civil" && game.players.some(p => p.burial && !p.buried)) return null;
  return {id:raw.id,date:raw.date,game};
}
const stored = read(draftKey,{});
let draft = cleanGame(stored.game) ?? newDraft();
const historyData = read(historyKey,[]);
let history = (Array.isArray(historyData) ? historyData : []).map(cleanRecord).filter(Boolean);
let editId = history.some(record => record.id === stored.editId) ? stored.editId : null;
let saved = stored.saved === true && !!editId;
let activeLetter = "";
let toastTimer;

function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {$("toast").hidden = true;},3500);
}
function persistDraft() {
  try { saveLocal(draftKey,{game:draft,editId,saved}); }
  catch { /* Saving a result reports any storage failure separately. */ }
}
function change() {
  saved = false;
  persistDraft();
  renderSummary();
}
function tab() {
  const id = location.hash.slice(1);
  const current = ["score","history","rules","cards","leaders"].includes(id) ? id : "score";
  for (const section of document.querySelectorAll("main .page")) section.hidden = section.id !== current;
  for (const link of document.querySelectorAll("[data-tab]")) {
    if (link.dataset.tab === current) link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  if (current === "history") renderHistory();
  if (current === "leaders") renderCatalog();
  window.scrollTo(0,0);
}
window.addEventListener("hashchange",tab);

const ruleButtons = [...document.querySelectorAll("[data-rule]")];
for (const button of ruleButtons) button.addEventListener("click",() => {
  for (const option of ruleButtons) {
    const active = option === button;
    option.setAttribute("aria-pressed",String(active));
    $("rule-" + option.dataset.rule).hidden = !active;
  }
});

function renderFields() {
  const rows = draft.modes.pantheon ? [...categories,...scoreExtras] : categories;
  $("score-fields").innerHTML = rows.map(([id,title,help,icon]) => `
    <tr><td><span class="row-title"><span class="row-icon ${id}" aria-hidden="true">${icon}</span>${title}</span><small class="row-help">${help}</small></td>
    ${draft.players.map((p,i) => `<td><input class="score-num" data-score="${id}" data-side="${i}" type="number" inputmode="numeric" min="0" max="${id === "temples" ? 3 : 999}" step="1" aria-label="${defaults[i]} ${title}" value="${p.scores[id] || ""}" placeholder="0">${id === "coins" || id === "temples" ? `<small id="converted-${id}-${i}" class="converted"></small>` : ""}</td>`).join("")}</tr>`).join("");
}
function renderNames() {
  for (const i of [0,1]) {
    for (const id of ["total-name","column","winner","leader-name"]) {
      const item = $(id + "-" + i);
      if (item) item.textContent = nameOf(i);
    }
  }
  $("military").innerHTML = [[0,"中央／雙方 0 分"],[2,""],[5,""],[10,""],[-2,""],[-5,""],[-10,""]]
    .map(([value,caption]) => `<option value="${value}">${caption || esc(nameOf(value > 0 ? 0 : 1)) + " +" + Math.abs(value) + " 分"}</option>`).join("");
  $("military").value = draft.military;
  renderSenate();
}
function renderSenate() {
  $("senate-panel").hidden = !draft.modes.agora;
  if (!draft.modes.agora) return;
  const seats = ["左區外側","左區內側","中央左側","中央右側","右區內側","右區外側"];
  $("chambers").innerHTML = senateValues.map((points,index) =>
    `<label>${seats[index]} <strong>${points} 分</strong><select data-chamber="${index}"><option value="">無人控制</option>${draft.players.map((_,side) =>
      `<option value="${side}" ${draft.chambers[index] === side ? "selected" : ""}>${esc(nameOf(side))}</option>`).join("")}</select></label>`).join("");
}
function renderLeaders() {
  $("leader-panel").hidden = !draft.modes.leaders;
  if (!draft.modes.leaders) return;
  const taken = new Set(draft.players.flatMap(player => player.selected));
  $("leader-panel").innerHTML = `<div class="leader-zone"><h3>領袖與新增奇蹟</h3><p class="muted">加入所有已招募的領袖，包括阿布辛貝埋葬的那位。填寫卡牌張數時，每張牌只算一張。</p>
    ${draft.players.map((p,side) => `<div class="leader-side" data-side="${side}">
      <div class="leader-side-head"><span id="leader-name-${side}">${esc(nameOf(side))}</span><span id="leaders-points-${side}"></span></div>
      <select data-add aria-label="${defaults[side]} 加入領袖"><option value="">＋ 加入已招募領袖</option>${leaders.filter(l => !taken.has(l.id)).map(l => `<option value="${l.id}">${l.id} · ${l.name}${l.rule ? " ◆" : ""}</option>`).join("")}</select>
      ${p.selected.map(id => {
        const l = leaderById(id);
        const buried = p.burial && p.buried === id;
        return `<div class="leader-entry"><b class="entry-title">${l.name}<small>${l.id}</small></b><span data-points="${id}"></span><button type="button" class="quiet" data-remove="${id}" aria-label="移除 ${l.name}">移除</button>
        ${!buried && fields[l.rule] ? `<div class="count-grid">${fields[l.rule].map((label,i) => `<label>${label}<input type="number" inputmode="numeric" min="0" max="${bounds[l.rule] ?? 99}" step="1" placeholder="0" value="${p.counts[id]?.[i] || ""}" data-count="${id}" data-index="${i}"></label>`).join("")}</div>` : ""}
        ${!buried && l.rule === "coins" ? '<small class="muted">沿用本局的剩餘金幣</small>' : ""}</div>`;
      }).join("")}
      <div class="wonder-controls">
        <label><input type="checkbox" data-wonder="rome" ${p.rome ? "checked" : ""}> 羅馬（+2 分）</label>
        <label><input type="checkbox" data-wonder="burial" ${p.burial ? "checked" : ""}> 阿布辛貝 <span id="burial-points-${side}"></span></label>
        ${p.burial ? `<div class="burial-controls"><label>埋葬領袖<select data-buried><option value="">選擇一位已招募領袖</option>${p.selected.map(id => `<option value="${id}" ${p.buried === id ? "selected" : ""}>${leaderById(id).name}</option>`).join("")}</select></label>
        <label>牌面費用<input type="number" min="0" max="99" step="1" inputmode="numeric" data-cost value="${p.cost}"></label></div>` : ""}
      </div></div>`).join("")}</div>`;
}
function renderSummary() {
  const result = outcome(draft);
  for (const i of [0,1]) {
    const p = draft.players[i];
    const points = result.scores?.[i].points;
    $("total-" + i).textContent = result.scores?.[i].total ?? "—";
    for (const key of ["coins","temples"]) {
      const converted = $("converted-" + key + "-" + i);
      if (converted && points) converted.textContent = points[key] + " 分";
    }
    if ($("leaders-points-" + i) && points && draft.modes.leaders) {
      $("leaders-points-" + i).textContent = "領袖 " + points.leaders + " 分";
      $("burial-points-" + i).textContent = p.burial ? "(+" + 2 * p.cost + " 分)" : "";
      for (const item of document.querySelectorAll(`.leader-side[data-side="${i}"] [data-points]`)) {
        const l = leaderById(item.dataset.points);
        item.textContent = p.burial && p.buried === l.id ? "已埋葬" : l.rule ? "+" + leaderScore(l,p) + " 分" : "能力";
      }
    }
  }
  $("verdict").textContent = result.winner === null ? "雙方並列" :
    nameOf(result.winner) + (draft.result === "civil" ? (result.tiebreak ? "以藍牌分勝出" : "領先") : " · " + types[draft.result]);
  if (draft.modes.agora) {
    const side = senateWinner(draft);
    $("senate-totals").textContent = side === null ?
      nameOf(0) + " " + senateScore(draft,0) + " 分 · " + nameOf(1) + " " + senateScore(draft,1) + " 分" :
      nameOf(side) + "控制全部六席。請改選政治霸權，並確認獲勝玩家。";
  }
  $("mobile-score").textContent = result.scores ? result.scores.map(side => side.total).join("  :  ") : types[draft.result];
  $("save").disabled = saved;
  $("save").firstChild.textContent = saved ? "已儲存本局 " : editId ? "更新本局戰績 " : "儲存本局戰績 ";
  $("saved-link").hidden = !saved;
  document.querySelector(".summary-foot").hidden = draft.result !== "civil";
}
function renderResult() {
  $("political-option").hidden = !draft.modes.agora;
  document.querySelector(`[name=result][value="${draft.result}"]`).checked = true;
  document.querySelector(`[name=winner][value="${draft.winner}"]`).checked = true;
  $("civil").hidden = draft.result !== "civil";
  $("instant").hidden = draft.result === "civil";
}
function renderForm() {
  for (const key of Object.keys(expansionLabels)) $("mode-" + key).checked = draft.modes[key];
  for (const side of [0,1]) $("player-" + side).value = draft.players[side].name;
  renderResult();
  $("note").value = draft.note;
  renderFields();
  renderLeaders();
  renderNames();
  renderSummary();
}

for (const key of Object.keys(expansionLabels)) $("mode-" + key).addEventListener("change",event => {
  draft.modes[key] = event.target.checked;
  if (!draft.modes.agora && draft.result === "political") draft.result = "civil";
  renderResult();
  renderSenate();
  renderFields();
  renderLeaders();
  change();
});
for (const side of [0,1]) $("player-" + side).addEventListener("input",event => {
  draft.players[side].name = event.target.value;
  renderNames();
  change();
});
for (const input of document.querySelectorAll("[name=result]")) input.addEventListener("change",() => {
  draft.result = input.value;
  if (draft.result === "political") draft.winner = senateWinner(draft) ?? draft.winner;
  renderResult();
  change();
});
for (const input of document.querySelectorAll("[name=winner]")) input.addEventListener("change",() => {
  draft.winner = Number(input.value);
  change();
});
$("mobile-total").addEventListener("click",() => {
  $("summary").focus({preventScroll:true});
  $("summary").scrollIntoView({block:"center"});
});
$("note").addEventListener("input",event => {draft.note = event.target.value; change();});
$("military").addEventListener("change",event => {draft.military = Number(event.target.value); change();});
$("chambers").addEventListener("change",event => {
  const {dataset,value} = event.target;
  draft.chambers[dataset.chamber] = value === "" ? null : Number(value);
  change();
});
$("score-fields").addEventListener("input",event => {
  const input = event.target;
  if (!input.matches("[data-score]")) return;
  draft.players[input.dataset.side].scores[input.dataset.score] = number(input.value,Number(input.max));
  change();
});
$("leader-panel").addEventListener("change",event => {
  const input = event.target;
  const side = input.closest("[data-side]")?.dataset.side;
  const player = draft.players[side];
  if (!player) return;
  if (input.matches("[data-add]") && leaderById(input.value)) player.selected.push(input.value);
  else if (input.matches("[data-wonder]")) player[input.dataset.wonder] = input.checked;
  else if (input.matches("[data-buried]")) {
    if (player.buried !== input.value) player.cost = 0;
    player.buried = input.value;
  } else return;
  renderLeaders();
  change();
  const current = document.querySelector(`.leader-side[data-side="${side}"]`);
  if (input.matches("[data-buried]")) current.querySelector("[data-cost]")?.focus();
  else if (input.matches("[data-add]")) current.querySelector("[data-add]")?.focus();
  else current.querySelector(`[data-wonder="${input.dataset.wonder}"]`)?.focus();
});
$("leader-panel").addEventListener("input",event => {
  const input = event.target;
  const player = draft.players[input.closest("[data-side]")?.dataset.side];
  if (!player) return;
  if (input.matches("[data-count]")) {
    const id = input.dataset.count;
    player.counts[id] ??= [];
    player.counts[id][input.dataset.index] = number(input.value,Number(input.max));
  } else if (input.matches("[data-cost]")) player.cost = number(input.value,99);
  else return;
  change();
});
$("leader-panel").addEventListener("click",event => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  const side = button.closest("[data-side]").dataset.side;
  const player = draft.players[side];
  const id = button.dataset.remove;
  player.selected = player.selected.filter(selected => selected !== id);
  delete player.counts[id];
  if (player.buried === id) {
    player.buried = "";
    player.cost = 0;
  }
  renderLeaders();
  change();
  document.querySelector(`.leader-side[data-side="${side}"] [data-add]`)?.focus();
});
$("score").addEventListener("focusout",event => {
  const input = event.target;
  if (input.matches("input[type=number]") && input.value !== "") input.value = number(input.value,Number(input.max));
});
function hasDraftContent(game) {
  return game.note || game.military || game.result !== "civil" || game.chambers.some(side => side !== null) ||
    game.players.some(p => Object.values(p.scores).some(Boolean) || p.selected.length || p.rome || p.burial);
}
$("reset").addEventListener("click",() => {
  const hasProgress = hasDraftContent(draft);
  if (!saved && hasProgress && !window.confirm("捨棄目前未儲存的內容，開始新局？")) return;
  draft = newDraft(draft.modes,draft.players.map(p => p.name));
  editId = null;
  saved = false;
  persistDraft();
  renderForm();
  $("player-0").focus();
});

function writeHistory(next) {
  try { saveLocal(historyKey,next); history = next; return true; }
  catch { toast("無法寫入瀏覽器儲存空間，請檢查權限或可用空間。"); return false; }
}
$("save").addEventListener("click",() => {
  if (saved) return;
  if (draft.result === "civil" && senateWinner(draft) !== null) {
    toast("同時控制六席即為政治霸權，請切換結束方式。");
    document.querySelector("[name=result][value=political]").focus();
    return;
  }
  if (nameOf(0) === nameOf(1)) {
    toast("請用不同的玩家名稱，戰績才能正確歸類。");
    $("player-1").focus();
    return;
  }
  if (draft.modes.leaders && draft.result === "civil" && draft.players.some(p => p.burial && !p.buried)) {
    toast("請為阿布辛貝選擇埋葬的領袖，或取消勾選。");
    document.querySelector(`.leader-side[data-side="${draft.players.findIndex(p => p.burial && !p.buried)}"] [data-buried]`)?.focus();
    return;
  }
  const previous = history.find(item => item.id === editId);
  const id = previous?.id ?? (crypto.randomUUID?.() || "game-" + Date.now() + "-" + Math.random().toString(36).slice(2));
  const game = cleanGame(draft);
  const item = {id,date:previous?.date ?? new Date().toISOString(),game};
  if (!writeHistory([item,...history.filter(record => record.id !== id)])) return;
  draft = game;
  editId = id;
  saved = true;
  persistDraft();
  renderSummary();
  toast(previous ? "已更新本局戰績。" : "已儲存本局戰績。");
});

function recordMode(game) {
  return ["基本版",...Object.entries(expansionLabels).filter(([mode]) => game.modes[mode]).map(([,label]) => label)].join(" ＋ ");
}
const matchMode = (game,mode) => !mode || (mode === "base" ? !Object.keys(expansionLabels).some(key => game.modes[key]) : game.modes[mode]);
const formatDate = date => new Intl.DateTimeFormat("zh-TW",{dateStyle:"medium",timeStyle:"short"}).format(new Date(date));
function stat(title,value) {return `<div class="stat panel"><strong>${value}</strong><span>${title}</span></div>`;}

function renderHistory() {
  const playerSelect = $("history-player");
  const selected = playerSelect.value;
  const mode = $("history-mode").value;
  const allNames = [...new Set(history.flatMap(({game}) => [nameOf(0,game),nameOf(1,game)]))].sort((a,b) => a.localeCompare(b,"zh-Hant"));
  playerSelect.innerHTML = '<option value="">所有玩家</option>' + allNames.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join("");
  if (allNames.includes(selected)) playerSelect.value = selected;
  const playerFilter = playerSelect.value;
  const matches = history.filter(({game}) => matchMode(game,mode) && (!playerFilter || [0,1].some(side => nameOf(side,game) === playerFilter)))
    .sort((a,b) => Date.parse(b.date) - Date.parse(a.date));
  const counts = {civil:0,military:0,science:0,political:0};
  const stats = new Map();
  const records = matches.map(record => {
    const {game} = record;
    const result = outcome(game);
    counts[game.result]++;
    for (const side of [0,1]) {
      const name = nameOf(side,game);
      if (playerFilter && name !== playerFilter) continue;
      const row = stats.get(name) ?? {games:0,wins:0,ties:0,points:[]};
      row.games++;
      if (result.winner === side) row.wins++;
      if (result.winner === null) row.ties++;
      if (result.scores) row.points.push(result.scores[side].total);
      stats.set(name,row);
    }
    return {record,result};
  });
  $("stats").innerHTML = stat("對局總數",matches.length) + stat("文明計分局",counts.civil) +
    stat("軍事霸權",counts.military) + stat("科技霸權",counts.science) + stat("政治霸權",counts.political) +
    (stats.size ? `<div class="stats-block panel"><h3>玩家統計</h3><table class="stat-table"><thead><tr><th>玩家</th><th>場次</th><th>勝</th><th>和</th><th>勝率</th><th>均分</th><th>最高</th></tr></thead><tbody>${[...stats].sort((a,b) => b[1].wins - a[1].wins || a[0].localeCompare(b[0],"zh-Hant")).map(([name,row]) =>
      `<tr><th scope="row">${esc(name)}</th><td>${row.games}</td><td>${row.wins}</td><td>${row.ties}</td><td>${Math.round(100*row.wins/row.games)}%</td><td>${row.points.length ? (row.points.reduce((a,b) => a+b,0)/row.points.length).toFixed(1) : "—"}</td><td>${row.points.length ? Math.max(...row.points) : "—"}</td></tr>`).join("")}</tbody></table><p class="muted">勝率為勝場 ÷ 出賽場次。均分與最高分只統計文明計分局。</p></div>` : "");
  $("history-list").innerHTML = records.length ? records.map(({record,result}) => {
    const {game} = record;
    const names = [0,1].map(side => esc(nameOf(side,game)));
    const victory = result.winner === null ? "並列" : names[result.winner] + " 獲勝";
    const scoreline = result.scores ? result.scores.map(player => player.total).join(" : ") : types[game.result];
    return `<details class="record panel"><summary><strong>${names[0]} vs ${names[1]} · ${scoreline}</strong><br><small>${formatDate(record.date)} · ${recordMode(game)} · ${victory}${result.tiebreak ? "（藍牌分）" : ""}</small></summary>
      <div class="record-content">${result.scores ? `<table class="stat-table"><thead><tr><th>計分類別</th><th>${names[0]}</th><th>${names[1]}</th></tr></thead><tbody>${Object.entries(result.scores[0].points).map(([key,value]) => `<tr><th scope="row">${scoreTitles[key]}</th><td>${value}</td><td>${result.scores[1].points[key]}</td></tr>`).join("")}</tbody></table>` : ""}
      ${game.modes.leaders && result.scores ? game.players.map((p,i) => p.selected.length ? `<p class="muted">${names[i]}的領袖 · ${p.selected.map(id => leaderById(id).name + (p.burial && p.buried === id ? "（埋葬）" : "")).join("、")}</p>` : "").join("") : ""}
      ${game.note ? `<p class="record-note">${esc(game.note).replaceAll("\n","<br>")}</p>` : ""}
      <div style="margin-top:10px"><button class="secondary" data-edit="${record.id}">編輯本局</button><button class="quiet" data-delete="${record.id}">刪除</button></div></div></details>`;
  }).join("") : `<div class="panel empty"><h3>${history.length ? "沒有符合條件的戰績" : "還沒有戰績"}</h3><p>${history.length ? "試著更換篩選條件。" : '在<a href="#score">對決計分</a>儲存第一局後，這裡就會出現紀錄。'}</p></div>`;
}
for (const id of ["history-player","history-mode"]) $(id).addEventListener("change",renderHistory);
$("history-list").addEventListener("click",event => {
  const button = event.target.closest("[data-edit],[data-delete]");
  if (!button) return;
  const id = button.dataset.edit ?? button.dataset.delete;
  const record = history.find(item => item.id === id);
  if (!record) return;
  if (button.dataset.delete) {
    if (!window.confirm("確定刪除這筆戰績？")) return;
    if (writeHistory(history.filter(item => item.id !== id))) {
      if (editId === id) {
        editId = null;
        saved = false;
        persistDraft();
        renderSummary();
      }
      renderHistory();
      toast("已刪除戰績。");
    }
    return;
  }
  const hasDraft = hasDraftContent(draft);
  if (!saved && hasDraft && !window.confirm("開啟歷史對局會取代目前未儲存的計分內容，繼續？")) return;
  draft = cleanGame(record.game);
  editId = id;
  saved = true;
  persistDraft();
  renderForm();
  location.hash = "score";
});
$("export").addEventListener("click",() => {
  const file = new Blob([JSON.stringify({version:1,records:history},null,2)],{type:"application/json"});
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "duel-archive-backup.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
});
$("import").addEventListener("click",() => $("backup-file").click());
$("backup-file").addEventListener("change",async event => {
  const input = event.target;
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  try {
    if (file.size > 10_000_000) throw new Error("size");
    const payload = JSON.parse(await file.text());
    if (payload?.version !== 1 || !Array.isArray(payload.records)) throw new Error("format");
    const records = payload.records.map(cleanRecord);
    if (records.some(record => !record)) throw new Error("record");
    const merged = new Map(history.map(record => [record.id,record]));
    for (const record of records) if (!merged.has(record.id)) merged.set(record.id,record);
    const added = merged.size - history.length;
    if (added && !writeHistory([...merged.values()])) return;
    renderHistory();
    toast(added ? `已匯入 ${added} 筆新戰績。` : "備份中沒有新的戰績。");
  } catch {toast("無法匯入，請選擇有效的七大奇蹟・對決 JSON 備份。");}
});

const letters = [...new Set(leaders.map(l => l.id[0]))];
$("leader-type").insertAdjacentHTML("beforeend",[...new Set(leaders.map(l => l.type))].map(type => `<option>${type}</option>`).join(""));
$("alphabet").innerHTML = ["",...letters].map(letter => `<button type="button" data-letter="${letter}">${letter || "全部"}</button>`).join("");
function renderCatalog() {
  const keyword = $("leader-search").value.trim().toLowerCase();
  const type = $("leader-type").value;
  const matches = leaders.filter(l => (!activeLetter || l.id.startsWith(activeLetter)) && (!type || l.type === type) &&
    (!keyword || [l.id,l.name,l.effect,l.type].some(value => value.toLowerCase().includes(keyword))));
  for (const button of $("alphabet").querySelectorAll("button")) button.setAttribute("aria-pressed",String(button.dataset.letter === activeLetter));
  $("leader-count").textContent = `${matches.length}／${leaders.length} 位領袖`;
  $("catalog").innerHTML = matches.length ? matches.map(l => `<article class="panel catalog-card"><span class="letter" aria-hidden="true">${l.id[0]}</span><div><h3>${l.id} <small>${l.name}</small></h3><span class="type-tag">${l.type}</span><p>${l.effect}</p></div></article>`).join("") : '<div class="panel empty">沒有符合的領袖。</div>';
}
$("alphabet").addEventListener("click",event => {
  const button = event.target.closest("[data-letter]");
  if (button) {activeLetter = button.dataset.letter; renderCatalog();}
});
$("leader-search").addEventListener("input",renderCatalog);
$("leader-type").addEventListener("change",renderCatalog);

renderForm();
tab();
