import test from 'node:test';
import assert from 'node:assert/strict';
import {setCloudStorage,createMatchState,defaultSetupConfig,saveState,loadState,clearSavedState,loadMatchHistory,clearMatchHistory,savePrefs} from '../js/state.js';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
globalThis.localStorage=memory();
test('Age checkpoints and history follow the active account; preferences remain device-local',()=>{
 const guest=createMatchState(defaultSetupConfig());guest.round=2;saveState(guest);
 const cloud={...memory(),active:true};setCloudStorage(cloud);assert.equal(loadState(),null);const remote=createMatchState(defaultSetupConfig());remote.round=3;saveState(remote);assert.equal(loadState().round,3);cloud.setItem('astral_frontier_history_v1','[{"matchId":"remote"}]');assert.equal(loadMatchHistory()[0].matchId,'remote');savePrefs({sound:false});assert(localStorage.getItem('astral_frontier_prefs_v1'));assert.equal(cloud.getItem('astral_frontier_prefs_v1'),null);
 clearSavedState();clearMatchHistory();assert.equal(loadState(),null);setCloudStorage(null);assert.equal(loadState().round,2);assert.equal(loadMatchHistory().length,0);
});

test('all five solo checkpoints replace an old normal match and resume through cloud bundle validation',async()=>{
 const {validateCheckpoint}=await import('../js/state.js');
 const {SOLO_SCENARIOS,createSoloScenarioState}=await import('../js/solo.js');
 const {parseBundle,createCloudSession}=await import('../../shared/cloud-core.mjs');
 const guest=localStorage.getItem('age_of_galaxy_official_save_v2');
 for(const scenario of SOLO_SCENARIOS){
  const old=JSON.stringify(createMatchState(defaultSetupConfig()));
  let remote={revision:1,raw:JSON.stringify({schema:1,game:'age-of-galaxy',checkpoint:old,history:[]})};
  const session=createCloudSession({game:'age-of-galaxy',uid:scenario.id,storage:memory(),transport:{async compareAndSet(base,raw){assert.equal(base,remote.revision);parseBundle(raw,'age-of-galaxy',validateCheckpoint);return remote={revision:base+1,raw};}}});
  session.receive(remote);
  const cloud={active:true,getItem:()=>parseBundle(session.raw,'age-of-galaxy',validateCheckpoint).checkpoint,setItem:(key,raw)=>{assert(validateCheckpoint(raw));const bundle=parseBundle(session.raw,'age-of-galaxy',validateCheckpoint);bundle.checkpoint=raw;assert(session.queue(JSON.stringify(bundle)));}};
  setCloudStorage(cloud);
  const solo=createSoloScenarioState(scenario.id);solo.round=2;saveState(solo);
  assert.equal(loadState().soloScenario.id,scenario.id);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(session.pending,false);
  const restored=parseBundle(remote.raw,'age-of-galaxy',validateCheckpoint);
  assert.equal(JSON.parse(restored.checkpoint).round,2);
  assert.equal(JSON.parse(restored.checkpoint).soloScenario.id,scenario.id);
  session.close();setCloudStorage(null);
 }
 assert.equal(localStorage.getItem('age_of_galaxy_official_save_v2'),guest,'cloud solo must not overwrite guest checkpoint');
});

test('checkpoint validator rejects malformed solo saves and keeps normal matches compatible',async()=>{
 const {validateCheckpoint}=await import('../js/state.js');
 const normal=createMatchState(defaultSetupConfig());assert(validateCheckpoint(JSON.stringify(normal)));
 const single={...normal,players:[normal.players[0]]};assert.equal(validateCheckpoint(JSON.stringify(single)),false);
 single.soloScenario={id:'unknown'};assert.equal(validateCheckpoint(JSON.stringify(single)),false);
 assert.equal(validateCheckpoint('broken'),false);
});
