import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatchState,defaultSetupConfig} from '../js/state.js';
import {applyAction} from '../js/rules.js';
import {getPhaseFinishOption,renderPhaseReportHtml} from '../js/ui.js';
function begin({allAI=false}={}){
 const cfg=defaultSetupConfig();cfg.seatCount=4;if(allAI)cfg.seats.forEach(p=>p.type='ai');
 const s=createMatchState(cfg);s.phase='galactic_summary';s.activePlayerIdx=0;s.pendingHandoffPlayerIdx=null;
 for(const p of s.players){Object.assign(p,{alliance:[],fleet:3,industry:0,credits:0,draftDone:true});if(allAI)p.isAI=true;}
 s.players[1].alliance=['z-qhikeox'];s.players[1].fleet=4;
 s.players[2].alliance=['feimur-v5'];s.players[3].fleet=0;
 assert(applyAction(s,{type:'confirm_galactic',playerIdx:0}).ok);return s;
}
test('production confirmation destroys opponents held ships exactly once and logs each outcome',()=>{
 const s=begin();assert.equal(s.phase,'production');assert.equal(s.productionAbilitiesPending,s.round);
 assert.deepEqual(s.players.map(p=>p.fleet),[3,4,3,0]);assert(renderPhaseReportHtml(s).includes('待結算 · 高度侵略'));
 const restored=JSON.parse(JSON.stringify(s));
 assert(applyAction(restored,{type:getPhaseFinishOption(restored).type,playerIdx:restored.activePlayerIdx}).ok);
 assert.deepEqual(restored.players.map(p=>p.fleet),[2,4,2,0]);assert.equal(restored.players[2].credits,2,'recycling triggers on a lost ship');
 const events=restored.log.filter(l=>l.text.includes('高度侵略'));assert.equal(events.length,3);assert(events.some(l=>l.text.includes('3 → 2')));assert(events.some(l=>l.text.includes('沒有手邊戰艦')));assert(events.every(l=>l.actor===restored.players[1].name));
 assert.equal(restored.productionAbilitiesPending,null);assert.equal(applyAction(restored,{type:'confirm_production',playerIdx:0}).ok,false);assert.equal(restored.players[0].fleet,2);
});
test('AI-only matches settle production without an interactive confirmation',()=>{
 const s=begin({allAI:true});assert.equal(s.phase,'action');assert.deepEqual(s.players.map(p=>p.fleet),[2,4,2,0]);assert.equal(s.productionAbilitiesPending,null);
});
test('legacy production checkpoints do not apply already-settled effects a second time',()=>{
 const s=begin();delete s.productionAbilitiesPending;s.players[0].fleet=2;
 assert(applyAction(s,{type:'confirm_production',playerIdx:0}).ok);assert.equal(s.players[0].fleet,2);
});
test('phase shortcut permits confirmations and completed turns, but blocks unfinished actions and choices',()=>{
 const s=begin();assert.equal(getPhaseFinishOption(s).type,'confirm_production');
 s.phase='action';s.players[0].ap=3;assert.equal(getPhaseFinishOption(s).type,null);
 s.pendingChoice={type:'afterAction',playerIdx:0,resume:'turn'};assert.equal(getPhaseFinishOption(s).type,'skip_faction_choice');
 s.pendingChoice={type:'surprise',playerIdx:0,resume:'post'};assert.equal(getPhaseFinishOption(s).type,null);
 s.pendingChoice=null;
 for(const [phase,type] of [['war_summary','confirm_war'],['war_conquer','war_skip'],['galactic_summary','confirm_galactic']]){s.phase=phase;assert.equal(getPhaseFinishOption(s).type,type);}
 s.activePlayerIdx=1;assert.equal(getPhaseFinishOption(s).type,null);s.activePlayerIdx=0;s.pendingHandoffPlayerIdx=0;assert.equal(getPhaseFinishOption(s).type,null);
});
