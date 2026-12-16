// Run with: node age-of-galaxy/tests/modal-navigation.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createMatchState, defaultSetupConfig } from '../js/state.js';
import { applyAction } from '../js/rules.js';

// Minimal DOM event adapter; the production rendering and event handlers run unchanged.
class Element {
  constructor(attrs = {}) {
    this.attrs = attrs;
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-')).map(([k,v]) => [k.slice(5).replace(/-([a-z])/g, (_,c) => c.toUpperCase()),v]));
    this.events = {};
    this.scrollTop = 0;
    this.nodes = [];
    const classes = new Set((attrs.class || '').split(' '));
    this.classList = { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c), toggle: (c,on) => on ? classes.add(c) : classes.delete(c) };
  }
  set innerHTML(html) {
    this.html = html;
    this.nodes = [...html.matchAll(/<(\w+)\b([^>]*)>/g)].map(([,tag,raw]) => {
      const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([,key,value]) => [key,value || '']));
      const node = new Element(attrs); node.tag = tag; return node;
    });
  }
  get innerHTML() { return this.html || ''; }
  querySelectorAll(selector) {
    return this.nodes.filter(n => selector.startsWith('#') ? n.attrs.id === selector.slice(1) : selector.startsWith('.') ? n.classList.contains(selector.slice(1)) : selector.startsWith('[') ? selector.slice(1,-1) in n.attrs : false);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
  scrollIntoView(options) { this.lastScroll = options; }
  focus() { this.focused = true; }
  click() { for (const fn of this.events.click || []) fn({target:this,preventDefault(){},stopPropagation(){}}); }
}
const elements = new Map();
const document = {
  body: new Element(),
  getElementById(id) { if(!elements.has(id)) elements.set(id,new Element({id})); return elements.get(id); },
  querySelectorAll(selector) { const [,id,child] = selector.match(/^#([\w-]+) (.+)$/) || []; return id ? this.getElementById(id).querySelectorAll(child) : []; },
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
};
globalThis.document = document;
const source = fs.readFileSync(new URL('../js/main.js', import.meta.url),'utf8');
const bindings = {};
for (const [,names,file] of source.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*'\.\/([\w-]+)\.js[^']*';/g)) {
  const module = await import(new URL(`../js/${file}.js`,import.meta.url));
  for (const name of names.split(',').map(n=>n.trim()).filter(Boolean)) {
    assert(name in module,`Missing export: ${file}.${name}`);
    bindings[name]=module[name];
  }
}
bindings.renderAllianceAbilitiesOverviewHtml=(await import('../js/ui.js')).renderAllianceAbilitiesOverviewHtml;
const scope = vm.createContext({...bindings,Image:class {},document,window:{addEventListener(){},scrollTo(options){this.lastScroll=options;}},setTimeout(){},clearTimeout(){},console,playTone(){}});
vm.runInContext(source.replace(/import\s*\{[\s\S]*?\}\s*from\s*'[^']+';/g,''),scope);
vm.runInContext('var executeForCompass = executeAndRefresh;',scope);
// UI rendering is tested directly below; board refreshes need no browser in this regression.
vm.runInContext('renderApp = () => {}; scheduleAIIfNeeded = () => {}; showToast = () => {};',scope);
scope.applyAction = applyAction;
vm.runInContext('executeAndRefresh = action => applyAction(state, action).ok;',scope);
const run = code => vm.runInContext(code,scope);
const modal = document.getElementById('detail-modal');
const setMatch = () => { scope.match = createMatchState(defaultSetupConfig()); run('state = match; uiState.mulliganSelection = [];'); };
setMatch();
const originalHand = [...scope.match.players[0].hand];
run('openDraftPreviewModal()');
assert.equal(modal.querySelectorAll('[data-preview-toggle]').length,7);
assert.equal(modal.querySelectorAll('[data-preview-faction]').length,7);
assert.deepEqual(scope.match.players[0].hand,originalHand,'preview must not change hand');
for(let i=0;i<3;i++) modal.querySelectorAll('[data-preview-toggle]')[i].click();
assert.equal(run('uiState.mulliganSelection.length'),3);
modal.querySelectorAll('[data-preview-toggle]')[3].click();
assert.equal(run('uiState.mulliganSelection.length'),3,'fourth card must be rejected');
const scroller = modal.querySelector('.aog-modal-scroll');scroller.scrollTop=780;
modal.querySelectorAll('[data-preview-faction]')[0].click();
assert(modal.innerHTML.includes('返回開局全部能力'));
modal.querySelector('#btn-back-detail-modal').click();
assert.equal(modal.querySelector('.aog-modal-scroll').scrollTop,780);
assert.equal(run('uiState.mulliganSelection.length'),3,'back preserves selection');
modal.querySelector('#btn-confirm-preview-mulligan').click();
assert(scope.match.players[0].mulliganDone);
assert.equal(modal.querySelectorAll('[data-preview-chief]').length,7,'redraw automatically opens chief ability list');
assert.equal(scope.match.players[0].hand.length,7);
assert(originalHand.slice(0,3).every(fid=>!scope.match.players[0].hand.includes(fid)));
assert.equal(run('uiState.mulliganSelection.length'),0);
// Empty selection is an explicit keep-all, then choose a chief as before.
setMatch();const keptHand=[...scope.match.players[0].hand];run('openDraftPreviewModal()');modal.querySelector('#btn-confirm-preview-mulligan').click();
assert.deepEqual(scope.match.players[0].hand,keptHand);
assert(scope.match.players[0].mulliganDone);
const chief=scope.match.players[0].hand[0];scope.chief=chief;
run('openDraftPreviewModal()');
assert.equal(modal.querySelectorAll('[data-preview-chief]').length,7);
assert.equal(modal.querySelectorAll('[data-preview-toggle]').length,0,'chief preview must not allow a second redraw');
assert.equal(modal.querySelector('#btn-confirm-preview-mulligan'),null);
modal.querySelectorAll('[data-preview-faction]')[0].click();
assert(modal.innerHTML.includes('確認選定'));
modal.querySelector('#btn-back-detail-modal').click();
assert.equal(modal.querySelectorAll('[data-preview-chief]').length,7);
modal.querySelectorAll('[data-preview-chief]')[0].click();
assert.equal(scope.match.players[0].alliance[0],chief);
assert.equal(scope.match.players[0].hand.length,6);
// Complete opponents' draft to test real action-phase menus and private-hand boundaries.
const { chooseAIAction } = await import('../js/ai.js');
while(scope.match.phase==='draft') assert(applyAction(scope.match,chooseAIAction(scope.match,scope.match.activePlayerIdx)).ok);
run("handleDockOpen('mycards')");
modal.querySelector('.modal-card').scrollTop=250;
const handButton=modal.querySelectorAll('[data-open-faction-gallery]').find(n=>n.dataset.openFactionGallery.startsWith('hand:'));
handButton.click();
modal.querySelector('.aog-modal-scroll').scrollTop=510;
modal.querySelectorAll('[data-gallery-faction]')[0].click();
assert(modal.innerHTML.includes('返回全部能力'));
modal.querySelector('#btn-zoom-modal-art').click();
assert(document.getElementById('card-zoom-overlay').innerHTML.includes('返回角色詳情'));
document.getElementById('card-zoom-overlay').querySelector('#btn-close-art-zoom').click();
assert(document.getElementById('card-zoom-overlay').classList.contains('hidden'));
modal.querySelector('#btn-back-detail-modal').click();
assert.equal(modal.querySelector('.aog-modal-scroll').scrollTop,510);
modal.querySelector('#btn-back-gallery').click();
assert.equal(modal.querySelector('.modal-card').scrollTop,250);
assert(modal.innerHTML.includes('的角色卡牌'));
run("handleDockOpen('opponents')");
assert(modal.querySelectorAll('[data-inspect-faction]').every(n=>n.dataset.inspectFaction.startsWith('alliance:')),'opponent hand cards must stay private');
assert(modal.innerHTML.includes('敵方動態'));
modal.querySelectorAll('[data-open-faction-gallery]')[0].click();
modal.querySelectorAll('[data-gallery-faction]')[0].click();
modal.querySelector('#btn-back-detail-modal').click();
modal.querySelector('#btn-back-gallery').click();
assert(modal.innerHTML.includes('敵方動態'));
// Detail cards support previous/next and horizontal swipes without changing mulligan selection.
setMatch();run('openDraftPreviewModal()');modal.querySelectorAll('[data-preview-faction]')[0].click();
const hand=scope.match.players[0].hand;scope.nextFaction=hand[1];
assert(modal.querySelector('#faction-card-next'));
modal.querySelector('#faction-card-next').click();assert(modal.innerHTML.includes(run('getFactionById(nextFaction).en')));
modal.querySelector('#faction-card-prev').click();
const swipeCard=modal.querySelector('#btn-zoom-inline-card');
swipeCard.events.touchstart[0]({touches:[{clientX:250,clientY:100}]});
swipeCard.events.touchend[0]({changedTouches:[{clientX:80,clientY:110}],preventDefault(){}});
assert(modal.innerHTML.includes(run('getFactionById(nextFaction).en')),'swipe changes to next character');
swipeCard.click();assert(document.getElementById('card-zoom-overlay').classList.contains('hidden'),'a swipe must not also zoom');
assert.equal(run('uiState.mulliganSelection.length'),0);
// Enemy paging only traverses public Alliance cards, and portrait zoom keeps the AI reveal paused.
scope.match.players[1].alliance=scope.match.players[1].hand.splice(0,2);scope.enemyFaction=scope.match.players[1].alliance[0];scope.secondEnemy=scope.match.players[1].alliance[1];
run("openFactionModal('alliance',1,enemyFaction)");modal.querySelector('#faction-card-next').click();
assert(modal.innerHTML.includes(run('getFactionById(secondEnemy).en')));
run('aiPausedByReveal=true;openEnemyRecruitSpotlight(1,enemyFaction,false)');
modal.querySelector('#btn-zoom-enemy-portrait').click();assert(!document.getElementById('card-zoom-overlay').classList.contains('hidden'));
assert.equal(run('aiPausedByReveal'),true);
document.getElementById('card-zoom-overlay').querySelector('#btn-close-art-zoom').click();
assert.equal(run('aiPausedByReveal'),true,'returning from portrait zoom must keep the reveal paused');
assert(modal.querySelector('#btn-dismiss-enemy-recruit'));
// Draft preview must refuse opponent turns and hotseat privacy handoffs.
setMatch();scope.match.pendingHandoffPlayerIdx=0;modal.innerHTML='unchanged';run('openDraftPreviewModal()');assert.equal(modal.innerHTML,'unchanged');
scope.match.pendingHandoffPlayerIdx=null;scope.match.activePlayerIdx=1;run('openDraftPreviewModal()');assert.equal(modal.innerHTML,'unchanged');
// Every functional modal can return to the pinned compass; browsing never clears a choice.
setMatch(); scope.match.phase='action'; scope.match.pendingHandoffPlayerIdx=null; scope.match.activePlayerIdx=0;
scope.match.players[0].ap=3;scope.match.players[0].fleet=0;scope.match.players[0].credits=12;
scope.match.players[0].draftDone=true;
run("handleDockOpen('free')");assert(modal.innerHTML.includes('行動階段'));
assert(modal.innerHTML.includes('前往行動九宮格'),'show primary actions before completion');
run('returnToTop()');
assert(modal.classList.contains('hidden'));
assert(document.getElementById('section-galaxy-map').lastScroll);
run("handleDockOpen('tech')");assert.equal(modal.querySelector('[data-return-compass]'),null);
run('returnToTop()');assert(modal.classList.contains('hidden'));
run("handleDockOpen('congress')");assert.equal(modal.querySelector('[data-return-compass]'),null);
run('returnToTop()');assert(modal.classList.contains('hidden'));
scope.match.pendingChoice={type:'afterAction',playerIdx:0,resume:'turn'};
const pending=scope.match.pendingChoice;
run("handleDockOpen('free')");assert(!modal.innerHTML.includes('前往行動九宮格'));
assert(modal.innerHTML.includes('使用角色能力'));
const abilityButton=modal.querySelectorAll('[data-modal-action]').find(b=>b.dataset.modalAction==='0');
abilityButton.click();assert(modal.innerHTML.includes('手牌角色能力'));
assert.equal(modal.querySelectorAll('[data-gallery-faction]').length,scope.match.players[0].hand.length);
assert(modal.querySelectorAll('[data-gallery-faction]').every(n=>!scope.match.players[0].alliance.includes(n.dataset.galleryFaction)),'ability picker must omit recruited character cards');
modal.querySelector('#btn-back-gallery').click();assert(modal.innerHTML.includes('結束此回合'));
run('returnToTop()');
assert.equal(scope.match.pendingChoice,pending,'return must preserve unfinished action');
scope.match.pendingChoice={type:'surprise',playerIdx:0,resume:'post'};
run("handleDockOpen('free')");assert(!modal.innerHTML.includes('前往行動九宮格'));
assert(!modal.innerHTML.includes('使用角色能力'),'resolve triggered effect before other abilities');
scope.match.pendingChoice=null;
scope.saveState=()=>{};scope.triggerActionFx=()=>{};
document.getElementById('player-hud-card').lastScroll=null;
run("executeForCompass({type:'manufacture',playerIdx:0,qty:1})");
assert(document.getElementById('player-hud-card').lastScroll,'completed human action returns to compass');
// Phase-specific compass reports and actionable controls replace the separate phase panels.
scope.match.pendingChoice={type:'afterAction',playerIdx:0,resume:'turn'};
scope.match.players[0].freeCardUsedThisTurn=true;
run('openOfficialChoices()');assert(!modal.innerHTML.includes('使用角色能力'));
assert(!modal.innerHTML.includes('前往行動九宮格'));
scope.match.players[0].freeCardUsedThisTurn=false;
const board=new Element();scope.board=board;
scope.handlers=new Proxy({}, {get:()=>()=>{}});
run('renderGameBoard(board,state,uiState,handlers)');
const nine=board.querySelector('#nine-action-board');
assert.equal(nine.attrs.open,undefined,'completed action collapses nine action grid');
assert(nine.attrs.class.includes('actions-locked'));
assert.equal(board.querySelectorAll('[data-nine-action]').filter(b=>'disabled' in b.attrs).length,9);
assert(!board.innerHTML.includes('其他玩家公開資訊'));
assert(!board.querySelector('#phase-stepper'));
scope.match.pendingChoice=null;scope.match.phase='production';
scope.match.phaseReport={type:'production',round:1,items:[{name:'生產測試',ap:3,creditGain:4,industryDecayed:true}]};
run('openOfficialChoices()');assert(modal.innerHTML.includes('生產階段'));
assert(modal.innerHTML.includes('生產 +4'));assert(modal.innerHTML.includes('查看手牌（行動階段可招募）'));
scope.match.phase='war_summary';scope.match.phaseReport={type:'war',round:2,ranked:[{name:'戰爭測試',fleet:3,power:2,reward:1}],conquerNote:'已佔領 S1'};
run('openOfficialChoices()');assert(modal.innerHTML.includes('戰爭階段'));assert(modal.innerHTML.includes('已佔領 S1'));assert(modal.innerHTML.includes('確認戰爭結算'));
scope.match.phase='galactic_summary';scope.match.phaseReport={type:'galactic',completedRound:2,nextRound:3,goldenAges:[{contractName:'黃金測試',returns:[{name:'玩家',ap:2}]}],retired:[],transferred:[],nextTurnOrder:[]};
run('openOfficialChoices()');assert(modal.innerHTML.includes('星際階段'));assert(modal.innerHTML.includes('黃金測試'));assert(modal.innerHTML.includes('確認星際結算'));
const uiSource=fs.readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');
assert(uiSource.indexOf('id="action-compass"')>uiSource.indexOf('data-dock-open="log"'));
assert(!source.includes('official-choice-panel'),'remove separate ability panel');
assert(!uiSource.includes('data-return-compass'),'no repeated inline return controls');
assert(uiSource.includes('compass-small-btn'),'use compact prestige-sized compass');
console.log('PASS: 7-card preview, 3-card limit, redraw/keep-all, chief selection, nested back routes, scroll restoration, previous/next, touch swipes, enemy portrait zoom and opponent privacy');

const indexHtml=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert(indexHtml.indexOf('id="return-actions-pill"')>indexHtml.indexOf('id="detail-modal"'),'floating return must share the body stacking context with overlays');

// Public planet details retain ownership, protection and hidden-information boundaries without zoom.
setMatch();scope.match.phase='action';scope.match.activePlayerIdx=0;scope.match.pendingHandoffPlayerIdx=null;
scope.match.players[0].alliance=[];scope.match.players[0].fleet=0;scope.match.players[1].alliance=[];scope.match.players[1].fleet=0;
scope.match.players[0].techs=[];scope.match.players[1].techs=['aegis_citadel'];
scope.match.systems=[
 {index:0,id:'test',code:'Z1',name:'測試星系',revealed:true,nebula:'#111',planets:[{type:'verdant',owner:0,level:1,label:'我方測試'},{type:'oceanic',owner:1,level:2,label:'敵方星港測試'}],anomalies:[]},
 {index:1,id:'test',code:'Z2',name:'佔領星系',revealed:true,nebula:'#222',planets:[{type:'desert',owner:null,conqueredBy:1,level:0,label:'佔領測試'}],anomalies:[]},
 {index:2,id:'test',code:'Z3',name:'隱藏星系',revealed:false,planets:[{type:'arctic',owner:1,level:2,label:'HIDDEN_SECRET'}],anomalies:[]}
];scope.match.fleetPos=0;
const galaxyHtml=run('renderPlanetControlOverviewHtml(state,0)');
assert(galaxyHtml.includes('我方 ·')&&galaxyHtml.includes('敵方 ·'));
assert(galaxyHtml.includes('未受保護')&&galaxyHtml.includes('行星護盾'));
assert(galaxyHtml.includes('已發展星港')&&galaxyHtml.includes('戰艦佔領'));
assert(!galaxyHtml.includes('HIDDEN_SECRET'),'unrevealed systems reveal no planet contents');
assert(!source.includes('openGalaxyZoomModal'));
run('openPlanetModal(0,1)');assert(modal.innerHTML.includes('保護狀態'));
run('returnToTop()');assert(document.getElementById('section-galaxy-map').lastScroll);
console.log('PASS: planet ownership, starports, protection, hidden systems, direct details and map anchor');

// Enemy activity uses the same public planet states, including our own holdings.
run("handleDockOpen('opponents')");
assert(modal.innerHTML.includes('敵我星球控制'));
assert(modal.innerHTML.includes('我方 ·')&&modal.innerHTML.includes('敵方 ·'));
assert(modal.innerHTML.includes('據點 1 · 星港 0 · 戰艦佔領 0'));
assert(modal.innerHTML.includes('據點 0 · 星港 1 · 戰艦佔領 1'));
assert(modal.innerHTML.includes('行星護盾')&&modal.innerHTML.includes('未受保護'));
assert(!modal.innerHTML.includes('HIDDEN_SECRET'));
assert.equal(modal.querySelectorAll('[data-control-planet]').length,3);
modal.querySelectorAll('[data-control-planet]')[0].click();assert(modal.innerHTML.includes('據點、星港與保護狀態'));
modal.querySelector('#btn-back-detail-modal').click();assert(modal.innerHTML.includes('敵我星球控制'));
console.log('PASS: enemy activity planet counts, controller icons, protection, hidden information and nested return');

// All devices inspect planets directly; no removed zoom callback is invoked.
const taps=[];scope.handlers=new Proxy({}, {get:(_,name)=>name==='onInspectPlanet'?(si,pi)=>taps.push(['planet',si,pi]):name==='onInspectSystemBack'?si=>taps.push(['back',si]):()=>{}});
for(const width of [390,768,1366]){
 globalThis.window={innerWidth:width,matchMedia:()=>({matches:width<=1024})};
 run('renderGameBoard(board,state,uiState,handlers)');
 board.querySelectorAll('[data-inspect-planet]')[0].click();assert.deepEqual(taps.pop(),['planet',0,0]);
 board.querySelectorAll('[data-inspect-system-back]')[0].click();assert.deepEqual(taps.pop(),['back',2]);
 assert.equal(board.querySelectorAll('[data-open-system-zoom]').length,0);
 assert.equal(board.querySelectorAll('[data-open-galaxy-zoom]').length,0);
}
delete globalThis.window;
console.log('PASS: phone, tablet and desktop direct planet details; no galaxy zoom controls');

// Desktop and mobile share the exact public enemy sections; desktop controls stay interactive.
scope.match.players[1].techs=['aegis_citadel'];
scope.handlers=new Proxy({}, {get:(_,name)=>name==='onInspectPlanet'?(si,pi)=>taps.push(['planet',si,pi]):()=>{}});
run('renderGameBoard(board,state,uiState,handlers)');
assert(board.querySelector('#desktop-enemy-activity'));
for(const row of run('getEnemyActivityRows(state,0)')) assert(board.innerHTML.includes(row.html),'desktop sidebar shares mobile content');
assert(board.innerHTML.includes('行星護盾'));
assert(!board.innerHTML.includes('HIDDEN_SECRET'));
board.querySelectorAll('[data-control-planet]')[0].click();assert.deepEqual(taps.pop(),['planet',0,0]);
console.log('PASS: shared desktop/mobile enemy sections, researched technology, public privacy and sidebar planet inspection');

// The public ability overview includes every alliance and exactly the researched technology state.
setMatch();scope.match.phase='action';scope.match.players[0].alliance=['legarchaea'];scope.match.players[0].techs=['water_dome'];scope.match.players[1].alliance=['psykrio'];scope.match.players[1].techs=[];
scope.match.players[1].hand=['usud'];
const overview=run('renderAllianceAbilitiesOverviewHtml(state,0)');
assert(overview.includes('水穹護盾')&&overview.includes('能量護盾'));
assert(overview.includes('已研發')&&overview.includes('未研發'));
assert(!overview.includes('離子砲'),'hidden enemy hand must not contribute abilities');
run("handleDockOpen('mycards')");assert(modal.innerHTML.includes('我方已招募角色能力'));assert(modal.innerHTML.includes('水穹護盾'));assert(!modal.innerHTML.includes('能量護盾'));
const rows=run('getEnemyActivityRows(state,0)');assert.deepEqual(Array.from(rows.slice(0,5),r=>r.label),['對手資源','戰力預覽','本紀元敵方動態','對手已公開的角色與科技','已招募角色能力']);assert(!rows[4].html.includes('水穹護盾'));assert(rows[4].html.includes('能量護盾'));
run("handleDockOpen('opponents')");assert(modal.innerHTML.includes('已招募角色能力'));assert(!modal.innerHTML.includes('水穹護盾'));
const overviewCard=modal.querySelectorAll('[data-inspect-faction]').find(n=>n.dataset.inspectFaction==='alliance:1:psykrio');overviewCard.click();assert(modal.innerHTML.includes('能量護盾'));modal.querySelector('#btn-back-detail-modal').click();assert(modal.innerHTML.includes('已招募角色能力'));
run('renderGameBoard(board,state,uiState,handlers)');assert(board.innerHTML.includes('我方已招募角色能力'));assert(board.innerHTML.includes('水穹護盾'));
setMatch();run("handleDockOpen('free')");assert.equal(modal.querySelectorAll('[data-preview-toggle]').length,7,'yellow draft compass opens the full ability list');
console.log('PASS: public alliance abilities, researched/unresearched badges, nested return, desktop/mobile parity and draft compass');

// Opponent sidebar collapses without losing the chosen state on a board refresh.
scope.handlers=new Proxy({}, {get:(_,name)=>name==='onEnemyActivityToggle'?open=>run('uiState.enemyActivityOpen='+open):()=>{}});
run('uiState.enemyActivityOpen=true;renderGameBoard(board,state,uiState,handlers)');
let enemyPanel=board.querySelector('#desktop-enemy-activity');assert.equal(enemyPanel.tag,'details');assert('open' in enemyPanel.attrs);
enemyPanel.events.toggle[0]({target:{open:false}});assert.equal(run('uiState.enemyActivityOpen'),false);
run('renderGameBoard(board,state,uiState,handlers)');assert(!('open' in board.querySelector('#desktop-enemy-activity').attrs));
console.log('PASS: collapsible opponent sidebar retains state across renders');
// War preview shares live protection rules and exposes only revealed planet details.
setMatch();scope.match.phase='action';scope.match.pendingHandoffPlayerIdx=null;scope.match.activePlayerIdx=0;
Object.assign(scope.match.players[0],{alliance:[],techs:[],fleet:1,power:0,basePower:0});
Object.assign(scope.match.players[1],{alliance:[],techs:['aegis_citadel','energy_shields'],fleet:0,power:0,basePower:0});
scope.match.systems=[
 {index:0,code:'Z1',name:'保護測試',revealed:true,nebula:'#111',planets:[{type:'verdant',owner:0,level:1},{type:'oceanic',owner:0,level:2},{type:'arctic',owner:1,level:2}],anomalies:[]},
 {index:1,code:'Z2',name:'未知',revealed:false,planets:[{type:'desert',owner:1,level:1,label:'HIDDEN_SECRET'}],anomalies:[]}
];
let protection=run('renderWarProtectionOverviewHtml(state,0)');
assert(protection.includes('重要概念 · 保護星球（第一版）'));
assert(protection.includes('未保護 2 顆')&&protection.includes('已保護 1 顆'));
assert(!protection.includes('HIDDEN_SECRET'));assert(protection.includes('據點＋星港'));
run('openWarPreviewModal()');assert(modal.innerHTML.includes('最多 0 艘')&&modal.innerHTML.includes('最多 2 艘'),'retirement preview includes zero strength and energy shields');
assert.equal(modal.querySelectorAll('[data-war-planet]').length,3);
modal.querySelectorAll('[data-war-planet]')[0].click();assert(modal.innerHTML.includes('返回戰力預覽'));modal.querySelector('#btn-back-detail-modal').click();assert.equal(modal.querySelectorAll('[data-war-planet]').length,3);
scope.match.players[0].fleet=2;protection=run('renderWarProtectionOverviewHtml(state,0)');assert(protection.includes('已保護 2 顆'));assert(!protection.includes('未保護 2 顆'));
run("handleDockOpen('opponents')");assert.equal(modal.querySelectorAll('[data-war-planet]').length,3);modal.querySelectorAll('[data-war-planet]')[0].click();modal.querySelector('#btn-back-detail-modal').click();assert(modal.innerHTML.includes('敵方動態'));
console.log('PASS: war protection counts, first-edition shield rules, hidden information, retirement limits and planet detail return');

// HUD shortcuts share the score modal and preserve the private-hand boundary.
setMatch();scope.match.phase='action';scope.match.players[0].hand=['legarchaea','human'];
run("handleDockOpen('abilities')");
assert.equal(modal.querySelectorAll('[data-gallery-faction]').length,2);
assert(modal.innerHTML.includes('水生作物'));
run("openResourceDetailModal('prestige')");
assert(modal.innerHTML.includes('即時戰績')&&modal.innerHTML.includes('官方聲望軌'));
assert(modal.innerHTML.includes('<table'));
const beforePrivate=modal.innerHTML;scope.match.pendingHandoffPlayerIdx=1;
run("handleDockOpen('abilities')");assert.equal(modal.innerHTML,beforePrivate,'handoff must not expose abilities or hand');
const defaultAi=defaultSetupConfig().seats.filter(p=>p.type==='ai');
assert(defaultAi.length&&defaultAi.every(p=>p.difficulty==='expert'));
const protectionHtml=run('renderWarProtectionOverviewHtml(state,0)');
const ruleTag=protectionHtml.match(/<details[^>]*data-war-protection-rules[^>]*>/)?.[0];
assert(ruleTag&&!/\bopen\b/.test(ruleTag),'protection explanation starts collapsed');
console.log('PASS: prestige includes live standings, ability shortcut/private boundary, collapsed protection rules and hard AI defaults');

// Critical effect modal is a separate layer: it neither closes a pending recruit nor replays a prior event.
setMatch();scope.match.phase='action';scope.match.pendingHandoffPlayerIdx=null;scope.match.activePlayerIdx=0;
const impactedPlanet=scope.match.systems[0].planets[0];
Object.assign(impactedPlanet,{owner:null,level:0,conqueredBy:1});
run('renderGameBoard(board,state,uiState,handlers)');
assert(board.innerHTML.includes('AI-2 佔領'));
assert(board.innerHTML.includes('box-shadow: 0 0 0 2.5px '+scope.match.players[1].colorHex));
run("openEnemyRecruitSpotlight(1,state.players[1].hand[0],false)");
const recruitHtml=modal.innerHTML;
scope.impactFixture=[{actor:scope.match.players[1].name,colorHex:scope.match.players[1].colorHex,round:1,text:'【突襲】S3 溫帶據點遭佔領',impact:{title:'我方據點遭佔領'}}];
run('var scheduledAfterImpact=0; scheduleAIIfNeeded=()=>scheduledAfterImpact++; showImpactDialog(impactFixture)');
const impactModal=document.getElementById('impact-modal');
assert(!impactModal.classList.contains('hidden'));assert(impactModal.innerHTML.includes('S3 溫帶據點遭佔領'));
assert.equal(modal.innerHTML,recruitHtml);assert(impactModal.querySelector('#impact-acknowledge').focused);
impactModal.querySelector('#impact-acknowledge').click();
assert(impactModal.classList.contains('hidden'));assert.equal(modal.innerHTML,recruitHtml);assert.equal(run('scheduledAfterImpact'),1);
console.log('PASS: real owner color and AI number; critical effect acknowledgement preserves recruit modal');
