import test from 'node:test';
import assert from 'node:assert/strict';
import {SOLO_SCENARIOS,LEARNER_TECHS,createSoloScenarioState,evaluateSoloOutcome,getSoloExtraFactions} from '../js/solo.js';
import {startProductionPhase,applyAction,getPendingFactionActions,checkResearch,syncFactionStrength} from '../js/rules.js';
import {saveState,loadState,setCloudStorage} from '../js/state.js';

function act(s,a){const r=applyAction(s,{playerIdx:0,...a});assert(r.ok,`${s.soloScenario.id}: ${JSON.stringify(a)} ${r.error}`);return r;}
function settle(s){startProductionPhase(s);act(s,{type:'confirm_production'});return s;}
for(const scenario of SOLO_SCENARIOS){
 test(`${scenario.name}: complete play-through, save/resume and final checks`,()=>{
  const s=createSoloScenarioState(scenario.id,'Solo test');startProductionPhase(s);
  const storage=new Map();setCloudStorage({active:true,getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)});
  saveState(s);const loaded=loadState();assert.deepEqual(loaded,s);setCloudStorage(null);
  let g=loaded,steps=0;
  while(g.phase!=='finished'&&steps++<250){
   const a=g.pendingChoice?getPendingFactionActions(g,0)[0]:({production:{type:'confirm_production'},action:{type:'supply'},war_summary:{type:'confirm_war'},war_conquer:{type:'war_skip'},galactic_summary:{type:'confirm_galactic'}})[g.phase];
   assert(a,`stalled at ${g.phase}/${g.pendingChoice?.type}`);act(g,a);
   // Every intermediate checkpoint must also survive serialization.
   g=JSON.parse(JSON.stringify(g));
  }
  assert.equal(g.phase,'finished');assert.equal(typeof g.soloScenario.outcome.won,'boolean');assert(g.soloScenario.outcome.checks.length);
  const retry=createSoloScenarioState(scenario.id);assert.equal(retry.round,1);assert.equal(retry.soloScenario.id,g.soloScenario.id);
 });
 test(`${scenario.name}: successful and failed victory conditions`,()=>{
  const s=createSoloScenarioState(scenario.id),p=s.players[0],solo=s.soloScenario;
  s.winnerSummary=[{total:100}];p.credits=12;p.prestige=100;p.relics=5;
  if(solo.id==='new_home'){const last=solo.path.at(-1);s.systems[last.sysIdx].planets[last.planetIdx].owner=0;}
  if(solo.id==='menace_swarm'){for(const pl of s.systems.flatMap(x=>x.planets))if(pl.type==='verdant'){pl.owner=0;pl.level=1;}p.fleet=5;solo.bot.fleet=0;solo.bot.prestige=0;}
  if(solo.id==='the_learner')p.techs=LEARNER_TECHS.slice(0,4).map(t=>t.id);
  assert.equal(evaluateSoloOutcome(s,true).won,true);
  s.winnerSummary=[{total:0}];p.credits=0;p.prestige=0;p.relics=0;p.techs=[];
  if(solo.id==='menace_swarm')solo.bot.prestige=100;
  assert.equal(evaluateSoloOutcome(s,true).won,false);
 });
}
test('new home has 14 valid path nodes; learner replaces the standard board with 12 technologies',()=>{
 const home=createSoloScenarioState('new_home');assert.equal(home.soloScenario.path.length,14);for(const n of home.soloScenario.path)assert(home.systems[n.sysIdx].planets[n.planetIdx]);
 const s=settle(createSoloScenarioState('the_learner'));assert.equal(LEARNER_TECHS.length,12);s.players[0].credits=12;s.players[0].research=5;
 assert.equal(checkResearch(s,0,'terraforming').ok,false);
 const t=LEARNER_TECHS.find(t=>t.id==='ln_extremely_adaptive');s.soloScenario.zephrionTechs.push(t.id);
 assert.equal(checkResearch(s,0,t.id).stdCost.credits,0,'Hacker discounts a technology learned by Zephrion');
});
test('merchant harvest is production-only and at most once; scenario 1 unlocks system abilities',()=>{
 const s=createSoloScenarioState('interstellar_merchant');startProductionPhase(s);const p=s.players[0],pl=s.systems[0].planets[0];pl.owner=0;pl.level=1;pl.reward={research:1};p.credits=12;
 act(s,{type:'solo_merchant_harvest'});assert.equal(p.research,1);const snapshot=JSON.stringify(s);assert.equal(applyAction(s,{type:'solo_merchant_harvest',playerIdx:0}).ok,false);assert.equal(JSON.stringify(s),snapshot);
 const empire=createSoloScenarioState('jamaireh_great');for(const [idx] of Object.entries(empire.soloScenario.systemBonusFactions)){const planet=empire.systems[Number(idx)].planets[0];planet.owner=0;planet.level=2;}syncFactionStrength(empire);assert.equal(getSoloExtraFactions(empire,0).length,3);
});

test('swarm occupied planets are safe to inspect; clearing a cube costs twice swarm strength',()=>{
 const s=settle(createSoloScenarioState('menace_swarm'));const p=s.players[0];p.fleet=1;
 assert.equal(applyAction(s,{playerIdx:0,type:'solo_swarm_clear_planet'}).ok,false);
 p.fleet=3;act(s,{type:'solo_swarm_clear_planet'});const target=getPendingFactionActions(s,0).find(a=>a.type==='solo_swarm_clear_exec');assert(target);act(s,target);assert.equal(p.fleet,1);
});
