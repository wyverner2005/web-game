import test from 'node:test';
import assert from 'node:assert/strict';
import {createMatchState,defaultSetupConfig} from '../js/state.js';
import {applyAction,getNewHumanImpactLogs,getConquerableTargets} from '../js/rules.js';
import {renderLogList} from '../js/ui.js';

function fixture(){
 const config=defaultSetupConfig();config.seatCount=3;
 const s=createMatchState(config);s.phase='action';s.round=1;s.activePlayerIdx=1;s.activeTurnPos=1;s.pendingHandoffPlayerIdx=null;
 for(const p of s.players)Object.assign(p,{alliance:[],fleet:0,ap:2,draftDone:true,freeCardUsedThisTurn:false});
 const pl=s.systems[0].planets[0];Object.assign(pl,{owner:0,level:1,type:'verdant'});
 return {s,pl};
}
function act(s,a){const r=applyAction(s,{playerIdx:1,...a});assert(r.ok,r.error);}
test('R1 surprise logs actual source, owner, cost and location; survives serialization',()=>{
 const {s,pl}=fixture();s.players[1].hand=['shrynix'];
 act(s,{type:'recruit_faction',factionId:'shrynix'});
 assert.equal(s.pendingChoice.type,'surprise');
 const mark=s.nextLogId;act(s,{type:'surprise_conquer',sysIdx:0,planetIdx:0});
 assert.equal(pl.conqueredBy,1);assert.equal(pl.owner,null);assert.equal(s.players[1].fleet,1);
 const impacts=getNewHumanImpactLogs(s,mark);assert.equal(impacts.length,1);
 assert.equal(impacts[0].actor,s.players[1].name);
 assert.match(impacts[0].text,/突襲.*1 艘戰艦.*溫帶.*據點/);
 assert.equal(impacts[0].impact.targetSeat,0);
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(getNewHumanImpactLogs(restored,mark),impacts);
 assert.equal(getNewHumanImpactLogs(restored,restored.nextLogId).length,0);
 assert.match(renderLogList(restored),/impact-log-entry/);
});
test('swarm uses 3 ships, logs once, and never conquers a protected planet',()=>{
 const {s,pl}=fixture();s.players[1].alliance=['scythe'];s.players[1].fleet=4;s.players[0].fleet=1;
 assert.equal(getConquerableTargets(s,1).some(t=>t.sysIdx===0&&t.planetIdx===0),false);
 assert.equal(applyAction(s,{type:'swarm',playerIdx:1,sysIdx:0,planetIdx:0}).ok,false);
 assert.equal(pl.owner,0);s.players[0].fleet=0;
 const mark=s.nextLogId;act(s,{type:'swarm',sysIdx:0,planetIdx:0});
 assert.equal(s.players[1].fleet,1);
 assert.match(getNewHumanImpactLogs(s,mark)[0].text,/群湧.*2 艘戰艦.*1 艘戰艦/);
});
test('unoccupied and AI-controlled planets log the effect but do not interrupt human play',()=>{
 for(const owner of [null,2]){
  const {s,pl}=fixture();pl.owner=owner;pl.level=owner===null?0:1;
  s.players[1].alliance=['scythe'];s.players[1].fleet=3;
  const mark=s.nextLogId;act(s,{type:'swarm',sysIdx:0,planetIdx:0});
  assert.equal(getNewHumanImpactLogs(s,mark).length,0);assert.match(s.log[0].text,/群湧/);
 }
});
test('enemy faction resource losses record actual values, zero-loss effects do not interrupt',()=>{
 for(const [id,key,ability] of [['quowen','fleet','陰謀'],['ichorpion','influence','心靈控制']]){
  const {s}=fixture();s.players[1].hand=[id];s.players[0][key]=1;
  const mark=s.nextLogId;act(s,{type:'recruit_faction',factionId:id});
  assert.equal(s.players[0][key],0);const logs=getNewHumanImpactLogs(s,mark);assert.equal(logs.length,1);
  assert.equal(logs[0].impact.ability,ability);assert.match(logs[0].text,/1 → 0/);
  assert.equal(getNewHumanImpactLogs(s,s.nextLogId).length,0);
 }
});
