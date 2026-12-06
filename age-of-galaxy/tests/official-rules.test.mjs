import assert from 'node:assert/strict';
import {FACTIONS,TECHS,TRADE_CONTRACTS,renderOfficialFactionCardHtml} from '../js/data.js';
import {createMatchState,defaultSetupConfig} from '../js/state.js';
import {applyAction,checkColonize,checkUpgrade,checkResearch,checkRetrieve,checkManufacture,checkNominate,getReachableMaxIndex,getFreeFactionActions,getLegalActions,syncFactionStrength,gainResources,getMajorIdeology,computeScoring,isProtected} from '../js/rules.js';
import {renderPlayerFactionsBlock} from '../js/ui.js';
import {total as guideScore} from '../../age-of-galaxy-guide/scoring.mjs';
import {chooseAIAction} from '../js/ai.js';
const covered=new Set();let assertions=0;
function eq(actual,expected,msg){assert.deepEqual(actual,expected,msg);assertions++;}
function make(ids=[],own=[]){const s=createMatchState(defaultSetupConfig());s.phase='action';s.round=2;s.activePlayerIdx=0;s.activeTurnPos=0;s.pendingHandoffPlayerIdx=null;
 for(const [i,p] of s.players.entries())Object.assign(p,{alliance:i===0?ids:[],hand:[],credits:12,industry:6,research:10,influence:8,fleet:4,basePower:3,power:3,ap:3,draftDone:true,mulliganDone:true,freeCardUsedThisTurn:false});
 s.systems=Array.from({length:5},(_,index)=>({index,code:'S'+index,name:'Test',revealed:index<2,planets:['verdant','oceanic','desert','volcanic','arctic','barren'].map((type,i)=>({id:`p${index}_${i}`,type,owner:null,level:0,reward:{},label:'',x:20,y:20})),anomalies:[{id:'a'+index,claimedBy:null,_hidden:{name:'test',reward:{credits:1},label:'1 金錢'}}]}));s.fleetPos=0;
 for(const [pi,level=1,si=0] of own){s.systems[si].planets[pi].owner=0;s.systems[si].planets[pi].level=level;}
 syncFactionStrength(s);return s;}
function act(s,a){const r=applyAction(s,{playerIdx:0,...a});assert(r.ok,JSON.stringify(a)+': '+r.error);assertions++;return r;}
function done(s){if(s.pendingChoice)act(s,{type:'skip_faction_choice'});}
function debut(fid,s=make()){s.players[0].hand=[fid];act(s,{type:'recruit_faction',factionId:fid});return s;}
function production(ids,own=[],configure=()=>{}){const s=make(ids,own);s.phase='galactic_summary';configure(s);act(s,{type:'confirm_galactic'});if(s.phase==='production')act(s,{type:'confirm_production',playerIdx:s.activePlayerIdx});return s;}
function role(id,fn){fn();covered.add(id);console.log('PASS faction:',id);}
// Core costs, reach, occupied planets and the one-card-per-turn adaptation constraint.
for(const [n,d] of [[0,0],[2,0],[2,1],[0,1]]){const own=[...Array.from({length:n},(_,i)=>[i,1]),...Array.from({length:d},(_,i)=>[n+i,2])];const s=make(['rt182'],own);eq(checkColonize(s,0,0,4).cost.credits,n);}
let s=make(['rt182']);eq(getReachableMaxIndex(s,0),0);s.players[0].techs=['warp_drive'];eq(getReachableMaxIndex(s,0),1);s.fleetPos=2;s.systems[2].revealed=true;s.systems[3].revealed=true;eq(getReachableMaxIndex(s,0),3);eq(checkColonize(s,0,4,0).ok,false);eq(checkColonize(s,0,0,5).ok,false);s.players[0].techs.push('terraforming');eq(checkColonize(s,0,0,5).ok,true);s.systems[0].planets[0].conqueredBy=0;eq(checkColonize(s,0,0,0).ok,false);
s=make();s.players[0].hand=['human'];s.players[0].freeCardUsedThisTurn=true;eq(checkColonize(s,0,0,0).ok,false);
s=make();s.players[0].credits=0;s.players[0].power=0;s.players[0].basePower=0;s.players[0].fleet=0;s=production([],[],s=>Object.assign(s.players[0],{industry:1,credits:0}));eq(s.players[0].industry,0);eq(s.players[0].credits,1);
role('zephrion',()=>{s=make(['zephrion']);eq(checkResearch(s,0,'aegis_citadel').ok,true);s.players[0].alliance=[];eq(checkResearch(s,0,'aegis_citadel').ok,false);});
role('psykrio',()=>{s=make(['psykrio']);eq(checkResearch(s,0,'terraforming').cost.credits,1);});
role('ophrellic',()=>{s=debut('ophrellic');eq(s.players[0].relics,2);eq(s.players[0].research,11);s.players[0].techs=['orbital_engineering'];act(s,{type:'research',techId:'aegis_citadel'});eq(s.players[0].influence,9);});
role('human',()=>{s=make(['human']);s.players[0].research=0;act(s,{type:'colonize',sysIdx:0,planetIdx:0,curiosity:true});eq(s.players[0].credits,11);eq(s.players[0].research,1);s=make(['human']);const c=s.activeContracts[0];s.players[0].credits=12;const before=s.players[0].prestige;act(s,{type:'trade',contractId:c,diplomatic:'prestige'});assert(s.players[0].prestige>=before+1);});
role('legarchaea',()=>{s=production(['legarchaea'],[[1]],s=>s.players[0].credits=0);eq(s.players[0].credits,8);s.players[0].techs=['water_dome'];s.players[0].fleet=0;eq(isProtected(s,s.systems[0].planets[1]),true);});
role('tekhlifa',()=>{s=make(['tekhlifa'],[[2]]);s.players[0].techs=['nanoconstruct'];eq(checkUpgrade(s,0,0,2).cost.credits,4);eq(checkColonize(s,0,0,0).ok,false);});
role('inor-xelids',()=>{s=make(['inor-xelids'],[[1]]);s.players[0].fleet=0;act(s,{type:'free_exchange',exchange:'shapeshift'});eq(s.players[0].fleet,2);s.players[0].techs=['terraforming','warp_drive','ion_cannons','deep_scanner'];eq(checkUpgrade(s,0,0,1).cost.credits,5);});
role('voicavus',()=>{s=make();s.players[0].techs=['terraforming','warp_drive'];debut('voicavus',s);eq(s.players[0].industry,8);});
role('collective',()=>{s=make(['collective']);s.players[0].fleet=0;act(s,{type:'research',techId:'warp_drive',mastermind:true});eq(s.players[0].influence,7);eq(s.players[0].fleet,2);eq(s.players[0].research,11);});
role('auralis',()=>{s=make(['auralis'],[[0,2]]);s.players[0].credits=0;gainResources(s.players[0],{influence:2});eq(s.players[0].credits,1);eq(checkNominate(s,0).cost.influence,2);});
role('celestavis',()=>{s=make(['celestavis']);const r=s.players[0].research;act(s,{type:'explore',sysIdx:0,anomIdx:0});eq(s.players[0].research,r+1);s=make(['celestavis'],[[0,2]]);s.players[0].techs=['terraforming','warp_drive'];const slot=checkNominate(s,0);act(s,{type:'nominate',slotIndex:slot.slotIndex});eq(s.players[0].prestige,slot.reward+1);});
role('mobesus',()=>{s=make(['mobesus']);s.players[0].credits=0;s.players[0].relics=1;act(s,{type:'free_exchange',exchange:'pragmatic'});eq(s.players[0].credits,5);});
role('vlandeur',()=>{s=debut('vlandeur');eq(s.players[0].influence,10);s=production(['vlandeur'],[],s=>s.players[0].relics=7);eq(s.players[0].prestige,2);});
role('quowen',()=>{s=debut('quowen');eq(s.players[1].fleet,3);s=make(['quowen'],[[0,2]]);s.players[0].influence=0;eq(checkNominate(s,0).cost,{credits:5});act(s,{type:'nominate',bribe:true});eq(s.players[0].credits,7);});
role('cheiki',()=>{s=make(['cheiki'],[[1],[2],[3]]);eq(checkColonize(s,0,0,0).cost.credits,1);s.players[0].credits=5;act(s,{type:'free_exchange',exchange:'charity'});eq(s.players[0].prestige,1);eq(s.players[0].influence,9);});
role('mersoma',()=>{s=make(['mersoma']);act(s,{type:'colonize',sysIdx:0,planetIdx:1});eq(s.players[0].influence,9);});
role('drorda',()=>{s=debut('drorda');eq(s.players[0].power,4);s.phase='war_conquer';s.players[0].credits=0;act(s,{type:'war_skip'});eq(s.players[0].credits,2);eq(s.players[0].prestige,1);});
role('ikhnopede',()=>{s=make(['ikhnopede'],[[0,2]]);eq(checkResearch(s,0,'ion_cannons').cost.credits,1);eq(checkResearch(s,0,'terraforming').cost.credits,3);s.players[0].fleet=0;const chk=checkNominate(s,0);act(s,{type:'nominate',offensive:true});eq(s.players[0].fleet,3);eq(s.players[0].industry,5);eq(s.players[0].prestige,chk.reward+1);});
role('zahaleon',()=>{s=make(['zahaleon'],[[0]]);eq(checkUpgrade(s,0,0,0).cost.credits,6);s=production(['zahaleon'],[[0,2],[1,2]],s=>s.players[0].fleet=0);eq(s.players[0].fleet,2);});
role('feimur-v5',()=>{s=make(['feimur-v5'],[[0]]);s.players[0].credits=0;eq(checkUpgrade(s,0,0,0).cost,{industry:2});act(s,{type:'upgrade',sysIdx:0,planetIdx:0,industryPayment:true,developReward:'influence'});eq(s.players[0].industry,4);s=production(['feimur-v5'],[],s=>{s.players[0].credits=0;s.players[0].industry=0;s.players[1].alliance=['z-qhikeox'];});eq(s.players[0].credits,2);});
role('mazarfa',()=>{s=make(['mazarfa']);s.players[0].credits=0;act(s,{type:'free_exchange',exchange:'mechanic'});eq(s.players[0].credits,1);});
role('picocivis',()=>{s=make(['picocivis'],[[0]]);eq(checkColonize(s,0,0,1).ok,true);eq(checkColonize(s,0,0,2).ok,true);act(s,{type:'upgrade',sysIdx:0,planetIdx:0,subterranean:true,developReward:'influence'});eq(s.players[0].relics,1);eq(s.players[0].industry,7);eq(s.players[0].research,9);});
role('ghusama',()=>{s=make(['ghusama'],[[2]]);eq(checkUpgrade(s,0,0,2).cost.credits,4);const c=s.activeContracts[0];act(s,{type:'trade',contractId:c,blackMarket:true});assert(s.players[0].relics>=1);});
role('usud',()=>{s=make(['usud'],[[5]]);act(s,{type:'upgrade',sysIdx:0,planetIdx:5,developReward:'influence'});eq(s.players[0].industry,8);});
role('kratox7',()=>{s=make(['kratox7']);s.players[1].techs=['terraforming'];eq(checkResearch(s,0,'terraforming').cost.credits,0);s=make(['kratox7'],[[0]]);s.players[0].techs=['ai_complex'];s.players[0].fleet=0;act(s,{type:'upgrade',sysIdx:0,planetIdx:0,developReward:'influence'});eq(s.players[0].fleet,2);eq(s.players[0].industry,7);});
role('jamaireh',()=>{s=make(['jamaireh'],[[0],[1,2]]);s.players[0].techs=['galactic_protocol','galactic_network'];eq(computeScoring(s).find(r=>r.seat===0).factionBonusPts,3);});
role('guliee',()=>{s=make(['guliee']);s.players[0].credits=0;act(s,{type:'free_exchange',exchange:'lithoid'});eq(s.players[0].credits,2);s=production(['guliee'],[],s=>{s.players[0].industry=7;s.players[0].research=0;});eq(s.players[0].research,2);});
role('scythe',()=>{s=make(['scythe']);s.players[0].credits=0;act(s,{type:'supply'});eq(s.players[0].credits,2);s=make(['scythe']);s.players[0].credits=0;act(s,{type:'swarm',sysIdx:0,planetIdx:0});eq(s.players[0].fleet,1);eq(s.players[0].credits,1);eq(s.systems[0].planets[0].conqueredBy,0);});
role('gnox',()=>{s=make(['gnox']);s.players[0].credits=0;act(s,{type:'free_exchange',exchange:'pirate'});eq(s.players[0].credits,2);s=make(['gnox']);s.phase='war_conquer';s.players[0].credits=0;act(s,{type:'war_conquer',sysIdx:0,planetIdx:0});eq(s.players[0].credits,3);});
role('bjordolf',()=>{s=debut('bjordolf');eq(s.players[0].power,4);s=production(['bjordolf'],[],s=>{s.players[0].industry=1;s.players[0].fleet=5;});eq(s.players[0].industry,2);});
role('haiqarim',()=>{s=make(['haiqarim'],[[3]]);s.players[0].relics=8;syncFactionStrength(s);eq(s.players[0].power,6);s.players[0].fleet=0;act(s,{type:'upgrade',sysIdx:0,planetIdx:3,developReward:'influence'});eq(s.players[0].fleet,1);eq(s.players[0].relics,9);});
role('slasher',()=>{s=make(['slasher']);eq(s.players[0].power,5);act(s,{type:'free_exchange',exchange:'matrix'});eq(s.players[0].fleet,5);s.players[0].fleet=0;syncFactionStrength(s);eq(s.players[0].power,3);});
role('shrynix',()=>{s=debut('shrynix');eq(s.pendingChoice.type,'surprise');act(s,{type:'surprise_conquer',sysIdx:0,planetIdx:0});eq(s.systems[0].planets[0].conqueredBy,0);});
role('mutant',()=>{s=make(['mutant'],[[0],[1],[2],[3]]);eq(s.players[0].power,5);s=production(['mutant'],[],s=>{s.players[0].industry=1;s.players[0].fleet=0;s.players[0].research=0;});eq(s.players[0].fleet,2);eq(s.players[0].research,1);});
role('z-qhikeox',()=>{s=production(['z-qhikeox']);eq(s.players[1].fleet,3);s=make(['z-qhikeox']);s.players[0].techs=['bioship_factories'];s.players[0].fleet=0;eq(checkManufacture(s,0,3).cost.credits,3);});
role('yojima',()=>{s=make(['yojima'],[[2]]);s.players[0].fleet=0;eq(isProtected(s,s.systems[0].planets[2]),true);s=make(['yojima']);act(s,{type:'colonize',sysIdx:0,planetIdx:0,warrior:true});eq(s.players[0].fleet,2);eq(s.players[0].relics,1);eq(s.players[0].prestige,1);});
role('sojourner',()=>{s=make(['sojourner']);s.players[0].credits=0;act(s,{type:'explore',sysIdx:0,anomIdx:0});eq(s.players[0].credits,4);s=make(['sojourner'],[[1]]);act(s,{type:'colonize',sysIdx:0,planetIdx:0});eq(s.pendingChoice.type,'nomadic');const ap=s.players[0].ap;act(s,{type:'research',techId:'warp_drive',nomadSource:{sysIdx:0,planetIdx:1}});eq(s.players[0].ap,ap);eq(s.systems[0].planets[1].owner,null);eq(s.pendingChoice.type,'afterAction');});
role('dhafizah',()=>{s=debut('dhafizah');eq(s.players[0].prestige,1);eq(s.players[0].influence,9);s=make(['dhafizah']);eq(checkRetrieve(s,0,3).cost,{credits:6,research:3});});
role('morosol',()=>{s=production(['morosol'],[[3]],s=>s.players[0].industry=1);eq(s.players[0].industry,1);s=make(['morosol'],[[2]]);act(s,{type:'upgrade',sysIdx:0,planetIdx:2,developReward:'influence'});eq(s.players[0].industry,7);eq(s.players[0].research,11);});
role('wudu',()=>{s=production(['wudu'],[[0]],s=>s.players[0].research=0);eq(s.players[0].research,1);s=make(['wudu'],[[1]]);act(s,{type:'colonize',sysIdx:0,planetIdx:0});eq(s.players[0].relics,1);});
role('ujamba',()=>{s=debut('ujamba');eq(s.players[0].relics,1);eq(s.players[0].industry,7);s=make(['ujamba']);const c=s.activeContracts[0];act(s,{type:'trade',contractId:c,crafts:'industry'});eq(s.players[0].industry,5+(TRADE_CONTRACTS.find(t=>t.id===c).gain.industry||0));assert(s.players[0].prestige>=1);});
role('ichorpion',()=>{s=debut('ichorpion');eq(s.players[0].influence,9);eq(s.players[1].influence,7);s=make(['ichorpion']);act(s,{type:'free_exchange',exchange:'resonance'});eq(s.players[0].research,8);eq(s.players[0].relics,1);});
role('rt182',()=>{s=make(['rt182']);for(let pi=0;pi<5;pi++)eq(checkColonize(s,0,0,pi).ok,true);s.players[0].techs=['subspace_sensor'];act(s,{type:'explore',sysIdx:0,anomIdx:0});eq(s.players[0].relics,1);eq(s.players[0].research,11);});
role('inaam',()=>{s=make(['inaam']);act(s,{type:'colonize',sysIdx:0,planetIdx:2});eq(s.players[0].relics,1);s=make(['inaam']);act(s,{type:'retrieve',qty:2,fanatic:true});eq(s.players[0].relics,2);eq(s.players[0].influence,10);eq(s.players[0].credits,3);});
role('pholtar',()=>{s=make([],[[0],[1],[2,2]]);s.players[0].credits=0;debut('pholtar',s);eq(s.players[0].credits,3);eq(s.players[0].research,12);});
// All 16 technologies: ownership gate, real AP/cost payment, instant bonuses, repeat rejection.
for(const t of TECHS.filter(t=>t.factionId)){
 s=make([t.factionId],[[0],[1]]);s.players[0].fleet=0;s.players[0].credits=12;if(t.prereq)s.players[0].techs=[t.prereq];
 eq(s.players[0].power,3,t.id+' does not activate on Alliance membership');
 s.players[0].ap=0;eq(checkResearch(s,0,t.id).ok,false,t.id+' requires AP');s.players[0].ap=3;
 eq(checkResearch(s,0,t.id).ok,true,t.id);const expectedCredits=12-checkResearch(s,0,t.id).cost.credits;const old=s.players[0].ap;
 act(s,{type:'research',techId:t.id,psionicSpend:t.id==='psionic_connection'?2:undefined});
 eq(s.players[0].ap,old-1,t.id+' AP');eq(s.players[0].credits,expectedCredits,t.id+' credits');eq(checkResearch(s,0,t.id).ok,false,t.id+' once');
 for(const [k,v] of Object.entries(t.instant))if(k!=='power')assert(s.players[0][k]>=v,t.id+' '+k);
 if(t.id==='bioship_factories')eq(s.players[0].power,6);
 if(t.id==='cloaking_cruiser')eq(s.players[1].fleet,2);
 if(t.id==='space_telescope'){const token=s.systems[0].anomalies.find(a=>a.privateSeat===0);assert(token);eq(s.systems[0].anomalies.filter(a=>a.privateSeat===0).length,2);}
 if(t.id==='ocean_ecology')eq(s.players[0].prestige,2);
 if(t.id==='psionic_connection')eq(s.players[0].prestige,5);
 s=make();eq(checkResearch(s,0,t.id).ok,false,t.id+' alliance gate');
}
// First edition corrections: faction technology text and exact rewards.
for(const [id,name] of [['water_dome','水穹護盾'],['energy_shields','能量護盾']]){
 const tech=TECHS.find(t=>t.id===id),f=FACTIONS.find(f=>f.id===tech.factionId);
 eq(tech.name,name);assert(tech.effectText.includes('1 軍力'));
 eq(f.abilities[1][0],name);eq(tech.effectText,f.abilities[1][2]);
}
s=make(['usud']);const beforeFleet=s.players[0].fleet,beforePower=s.players[0].power;
act(s,{type:'research',techId:'ion_cannon'});eq(s.players[0].fleet,beforeFleet,'first-edition ion cannon gives no fleet');eq(s.players[0].power,beforePower+2);
s=make([],[[0,2],[1,1]]);s.players[0].fleet=1;eq(isProtected(s,s.systems[0].planets[0]),false,'starport is not automatically protected');s.players[0].fleet=2;eq(isProtected(s,s.systems[0].planets[0]),true,'fleet must cover every controlled planet');
s.players[0].fleet=0;s.players[0].techs=['aegis_citadel'];eq(isProtected(s,s.systems[0].planets[0]),true);eq(isProtected(s,s.systems[0].planets[1]),false);
assert(TRADE_CONTRACTS.find(t=>t.id==='ancient_auction')?.desc?.includes('終局 1 分')||TRADE_CONTRACTS.some(t=>t.desc.includes('終局 1 分')));
eq(FACTIONS.find(f=>f.id==='ophrellic').debut,{});
eq([...covered].sort(),FACTIONS.map(f=>f.id).sort(),'all 45 factions exercised');
for(const f of FACTIONS){const html=renderOfficialFactionCardHtml(f);assert(html.includes(f.abilities[0][0])&&html.includes(f.abilities[1][0]),f.id+' card both abilities');}
s=make(['human','legarchaea','cheiki'],[[0],[1,2]]);eq(getMajorIdeology(s.players[0]),'science');s.players[0].techs=['warp_drive','aegis_citadel'];s.players[0].relics=3;s.players[0].prestige=4;const score=computeScoring(s).find(r=>r.seat===0);eq([score.outpostPts,score.starportPts,score.relicPts,score.techPts,score.ideologyPts,score.total],[1,2,3,0,1,11]);
// Rulebook p.34: ideology bonuses, no military-strength bonus, and public labels.
for (const [id,points] of [['science',1],['diplomacy',2],['industry',1],['military',1],['explore',2]]) {
 const x=make([],[[0],[1,2]]),p=x.players[0];
 Object.assign(p,{customIdeology:id,prestige:9,relics:5,power:12,techs:['warp_drive','aegis_citadel']});
 x.systems[0].planets[2].conqueredBy=0;
 const result=computeScoring(x).find(r=>r.seat===0);
 eq(result.ideologyPts,points,id+' official score');
 const block=renderPlayerFactionsBlock(x,p,false,false);
 assert(block.includes(`data-player-ideology="${id}"`) && block.includes('指定意識形態'));
 assertions++;
}
s=make(['human','cheiki']);eq(getMajorIdeology(s.players[0]),null);
assert(renderPlayerFactionsBlock(s,s.players[0],false,false).includes('無主流意識形態'));assertions++;
s.players[0].alliance.push('legarchaea');eq(getMajorIdeology(s.players[0]),'science');
s.players[0].customIdeology='military';eq(getMajorIdeology(s.players[0]),'military');
eq(guideScore({prestige:0,colonized:0,developed:0,relics:0,tech:0,conquered:2,strength:12,bonus:0,ideology:'mil'}).points,2);
s=make();eq(applyAction(s,{type:'research',playerIdx:0,techId:'warp_drive',mastermind:true}).ok,false,'reject unowned options');
// FAQ and lifecycle boundaries: no new-colony recycling, no extra AP, private tokens and loss timing.
s=make(['sojourner'],[[1],[2,2]]);act(s,{type:'colonize',sysIdx:0,planetIdx:0});
eq(applyAction(s,{type:'research',playerIdx:0,techId:'warp_drive',nomadSource:{sysIdx:0,planetIdx:0}}).ok,false);
eq(applyAction(s,{type:'retrieve',playerIdx:0,nomadSource:{sysIdx:0,planetIdx:2}}).ok,false);
act(s,{type:'nomadic_remove',nomadSource:{sysIdx:0,planetIdx:1}});eq(s.systems[0].planets[1].owner,null);eq(s.players[0].ap,2);
s=make(['feimur-v5']);s.players[0].credits=0;act(s,{type:'explore',sysIdx:0,anomIdx:0});eq(s.players[0].credits,3);
s=make(['feimur-v5','scythe']);s.players[0].credits=0;act(s,{type:'swarm',sysIdx:0,planetIdx:0});eq(s.players[0].credits,3);
s=make(['human']);s.players[0].ap=1;act(s,{type:'supply'});eq(s.pendingChoice.type,'afterAction');eq(s.players[0].ap,0);s.players[0].hand=['mobesus'];act(s,{type:'support_faction',factionId:'mobesus'});eq(s.players[0].freeCardUsedThisTurn,true);act(s,{type:'skip_faction_choice'});eq(s.activePlayerIdx,1);
s=make(['human','cheiki']);eq(getMajorIdeology(s.players[0]),null);s.players[0].customIdeology='military';eq(getMajorIdeology(s.players[0]),'military');
s=make();s.players[0].credits=0;gainResources(s.players[0],{credits:30,fleet:20,power:20,industry:20});eq([s.players[0].credits,s.players[0].fleet,s.players[0].power,s.players[0].industry],[12,5,12,12]);
s=make();s.players[0].basePower=0;s.players[0].power=0;s.players[0].techs=['energy_shields'];s.phase='war_summary';act(s,{type:'confirm_war'});eq(s.players[0].fleet,2);eq(s.players[1].fleet,3);
// Research prerequisites apply at every tier; Zephrion may bypass, but never bypass Alliance ownership.
s=make(['human']);eq(checkResearch(s,0,'orbital_engineering').ok,false);s.players[0].alliance=['zephrion'];eq(checkResearch(s,0,'orbital_engineering').ok,true);eq(checkResearch(s,0,'bioship_factories').ok,false);
// One-time strength gains persist through save/load, war, and the next production.
function retainStrengthAcrossPhases(g, expected) {
 g=JSON.parse(JSON.stringify(g));
 for(let n=0;n<3;n++){syncFactionStrength(g);eq(g.players[0].basePower,expected);eq(g.players[0].power,expected);}
 g.pendingChoice=null;g.phase='war_summary';act(g,{type:'confirm_war'});
 eq(g.players[0].basePower,expected);eq(g.players[0].power,expected);
 act(g,{type:'confirm_galactic'});
 if(g.phase==='production')act(g,{type:'confirm_production',playerIdx:g.activePlayerIdx});
 eq(g.players[0].basePower,expected);eq(g.players[0].power,expected);
 return g;
}
for(const id of ['drorda','bjordolf']){
 const g=debut(id);eq(g.players[0].basePower,4);
 retainStrengthAcrossPhases(g,4);
 const f=FACTIONS.find(f=>f.id===id);
 assert(renderOfficialFactionCardHtml(f).includes('永久增加'));
}
for(const t of TECHS.filter(t=>t.factionId&&t.instant.power)){
 const g=make([t.factionId]);const before=g.players[0].basePower;
 act(g,{type:'research',techId:t.id,payMode:'alt'});
 eq(g.players[0].basePower,before+t.instant.power);
 const next=retainStrengthAcrossPhases(g,before+t.instant.power);
 eq(checkResearch(next,0,t.id).ok,false,'completed technology cannot grant strength a second time');
 assert(t.effectText.includes('永久增加'));
 assert(renderOfficialFactionCardHtml(FACTIONS.find(f=>f.id===t.factionId)).includes('永久增加'));
}
console.log('PASS permanent strength: 2 alliance bonuses and 5 unique technologies survive save/load and phase changes without repeating');
// Fixed AI seed is unnecessary: each accepted action must be legal and every game must terminate.
for(let match=0;match<8;match++){
 const cfg=defaultSetupConfig();cfg.seatCount=match%3+2;const g=createMatchState(cfg);g.players.forEach(p=>p.isAI=true);let n=0;
 while(g.phase!=='finished'&&n++<1800){const a=chooseAIAction(g,g.activePlayerIdx);assert(a,'AI has legal action: '+g.phase);const r=applyAction(g,a);assert(r.ok,JSON.stringify(a)+': '+r.error);}
 assert(g.phase==='finished','AI simulation must terminate');console.log('PASS full match',match+1,n,'actions');
}
console.log(`PASS ${assertions} assertions, all 45 factions, all 16 technologies, card rendering and 8 complete AI games.`);
