import { TECHS, PLANET_TYPES, RESOURCE_META, iconImgHtml, planetSvg, formatBundleHtml } from './data.js?v=v2-14';

// Display summaries only. Full card text and all rule calculations remain in the official data.
export const COMPACT_ABILITIES = {
  zephrion: ['研發：忽略前置科技，費用照付。', '{research}3＋{prestige}2。'],
  psykrio: ['研發：少付{credits}2。', '永久{power}＋1；戰爭結束額外保留最多{fleet}2。'],
  ophrellic: ['{relics}2＋{research}1。', '每完成1項高階{adv_tech}：{influence}＋1。'],
  human: ['殖民：可付{credits}1 → {research}1。', '貿易：可付{credits}2 → {influence}1或{prestige}1。'],
  legarchaea: ['每1顆{oceanic} → {credits}2。', '永久{power}＋1；{oceanic}與{arctic}持續受保護。'],
  tekhlifa: ['殖民／發展：少付{credits}3。', '{industry}2＋{prestige}2。'],
  'inor-xelids': ['{research}1 → {fleet}2。', '發展：每2項已研發{tech}，少付{credits}1。'],
  voicavus: ['每1項已研發{tech} → {industry}1。', '{relics}2＋2枚私人探索標記，僅你可探索。'],
  collective: ['研發：可付{influence}1 → {fleet}2＋{research}1。', '每1種已控制星球類型 → {prestige}1。'],
  auralis: ['每次獲得{influence}：{credits}＋1。', '提名：少付{influence}1。'],
  celestavis: ['探索：{research}＋1。', '提名：每2項已研發{tech}，{prestige}＋1。'],
  mobesus: ['貿易：{credits}＋1。', '{relics}1 → {credits}5。'],
  vlandeur: ['{influence}2。', '每3件{relics} → {prestige}1。'],
  quowen: ['每位對手失去手邊{fleet}1。', '提名：可付{credits}5代替{influence}；仍須星港與1 AP。'],
  cheiki: ['殖民：少付{credits}2，最低0。', '{credits}5 → {influence}1＋{prestige}1。'],
  mersoma: ['每取得1顆{oceanic} → {influence}1。', '每1顆{oceanic}或{verdant} → {prestige}1。'],
  drorda: ['永久{power}＋1。', '成為霸主並放棄佔領：{credits}2＋{prestige}1。'],
  ikhnopede: ['研發增加{power}的科技：少付{credits}2。', '提名：可付{industry}1 → {fleet}3＋{prestige}1。'],
  zahaleon: ['發展：少付{credits}1。', '每1座星港 → {fleet}1。'],
  'feimur-v5': ['每次損失手邊{fleet}（1艘以上）：{credits}2；佔領不算。', '發展：可付{industry}2代替金錢；仍須1 AP。'],
  mazarfa: ['貿易：每1顆{desert}，{credits}＋2。', '{industry}1 → {credits}1。'],
  picocivis: ['可殖民{verdant}{oceanic}{desert}。', '發展：可付{research}1 → {industry}1＋{relics}1。'],
  ghusama: ['發展{desert}：少付{credits}3。', '貿易：可付{credits}2 → {relics}1。'],
  usud: ['發展{barren}：{industry}＋2。', '永久{power}＋2。'],
  kratox7: ['研發對手已完成的同項科技：少付{credits}3。', '發展：{industry}＋1、{fleet}＋2。'],
  jamaireh: ['{industry}1＋{influence}1＋{relics}1。', '須先研發銀河協定；終局：每顆據點＋1分、星港＋2分。'],
  guliee: ['{research}1 → {credits}2。', '每3{industry} → {research}1。'],
  scythe: ['拾荒：{credits}＋1，合計{credits}2。', '付{fleet}2，再用第3艘佔領可達、未保護星球；得{credits}1。'],
  gnox: ['{fleet}1 → {credits}2。', '佔領星球：{credits}3。'],
  bjordolf: ['永久{power}＋1。', '每2艘手邊{fleet} → {industry}1。'],
  haiqarim: ['每2件{relics}提供{power}1，上限3；隨文物數變動。', '發展{volcanic}：{fleet}＋1、{relics}＋1。'],
  slasher: ['每2艘手邊{fleet}提供{power}1；隨戰艦數變動。', '{industry}1 → {fleet}1。'],
  shrynix: ['可用{fleet}1佔領1顆可達、未保護星球。', '永久{power}＋1；每位對手失去最多手邊{fleet}2。'],
  mutant: ['每2種已控制星球類型提供{power}1；隨種類數變動。', '{industry}為0：{fleet}2＋{research}1。'],
  'z-qhikeox': ['每位對手失去手邊{fleet}1。', '永久{power}＋3；製造每艘{fleet}少付{credits}1。'],
  yojima: ['{verdant}與{desert}持續受保護。', '殖民：可付{fleet}2 → {relics}1＋{prestige}1。'],
  sojourner: ['殖民：可移除另一顆據點方塊，執行研發／考古，不花AP、資源照付；也可只移除。', '探索：{credits}＋3。'],
  dhafizah: ['{influence}1＋{prestige}1。', '考古：每取得1{relics}，少付{credits}1。'],
  morosol: ['每1顆{volcanic} → {industry}1。', '發展{volcanic}或{desert}：{industry}＋1、{research}＋1。'],
  wudu: ['每1顆{verdant} → {research}1。', '殖民：同星系原有你的星球，得{relics}1。'],
  ujamba: ['{relics}1＋{industry}1。', '貿易：可付{research}1或{industry}1 → {prestige}1。'],
  ichorpion: ['{influence}1；每位對手失去{influence}1。', '{research}2 → {relics}1。'],
  rt182: ['可殖民{arctic}{oceanic}{verdant}{desert}{volcanic}。', '立即{relics}1；此後探索：{relics}＋1、{research}＋1。'],
  inaam: ['每取得1顆{desert} → {relics}1。', '考古：可付{credits}3 → {influence}2。'],
  pholtar: ['每1顆據點 → {credits}1＋{research}1。', '立即{prestige}3；可重複付{influence}1 → {prestige}1。'],
};
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function compactAbilityTextHtml(text) {
  return escape(text).replace(/\{([a-z_]+)\}/g, (_,key) => {
    if (PLANET_TYPES[key]) return `<span class="compact-ability-icon" title="${escape(PLANET_TYPES[key].name)}">${planetSvg(key,18)}</span>`;
    return `<span class="compact-ability-icon" title="${escape(RESOURCE_META[key]?.label || (key==='adv_tech'?'高階科技':'科技'))}">${iconImgHtml(key,17,RESOURCE_META[key]?.label || (key==='adv_tech'?'高階科技':'科技'))}</span>`;
  });
}
export function abilityTimingHtml(timing) {
  if (timing.startsWith('專屬科技')) return `<span class="compact-ability-timing" title="專屬科技，須另花1 AP與研發資源" aria-label="專屬科技">${iconImgHtml('adv_tech',16,'專屬科技')}</span>`;
  if (timing.includes('入盟時')) return '<span class="compact-ability-timing" role="img" title="入盟時觸發一次" aria-label="入盟時觸發一次"><span style="display:inline-block;width:10px;height:10px;background:#dc2626;border:1px solid #fca5a5;border-radius:1px"></span></span>';
  const [symbol,label] = timing.includes('生產') ? ['⚙','生產階段結束時']
    : timing.includes('入盟時') ? ['↳','入盟時觸發一次']
    : timing.includes('自由') ? ['⚡','自己回合的自由行動']
    : timing==='持續'||timing.includes('入盟後') ? ['∞','持續效果'] : ['',timing];
  return symbol ? `<span class="compact-ability-timing" role="img" title="${label}" aria-label="${label}">${symbol}</span>` : '';
}
export function renderCompactFactionAbilitiesHtml(f, player=null) {
  const summaries=COMPACT_ABILITIES[f.id];
  return f.abilities.map(([name,timing,full],index)=>{
    const tech=TECHS.find(t=>t.factionId===f.id&&t.name===name);
    const status=tech&&player ? `<span class="compact-tech-state ${player.techs.includes(tech.id)?'is-owned':''}">${player.techs.includes(tech.id)?'已研發':'未研發'}</span>` : '';
    return `<div class="compact-ability-row" data-compact-ability="${f.id}:${index}"><strong>${escape(name)}${abilityTimingHtml(timing)}：</strong>${status}<span>${compactAbilityTextHtml(summaries?.[index] || full)}</span></div>`;
  }).join('');
}
export function renderCompactFactionSummaryHtml(f, player=null) {
  return `<div class="compact-faction-summary"><div><strong class="text-amber-300">登場獎勵：</strong>${formatBundleHtml(f.debut)}</div>${renderCompactFactionAbilitiesHtml(f,player?.alliance?.includes(f.id)?player:null)}<div><strong class="text-emerald-300">一次性支援：</strong>${formatBundleHtml(f.support)}</div></div>`;
}

export function compactTechCostNoteHtml() {
  return `<p class="compact-tech-note">${iconImgHtml('adv_tech',14,'專屬科技')}研發：1 AP＋${iconImgHtml('credits',14,'金幣')}3＋${iconImgHtml('research',14,'發現')}1，或${iconImgHtml('research',14,'發現')}2。</p>`;
}
