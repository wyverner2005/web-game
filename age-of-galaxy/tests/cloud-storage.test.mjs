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
