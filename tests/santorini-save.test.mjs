import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../santorini.html',import.meta.url),'utf8');
const script=html.split('<script>').at(-1).split('</script>')[0].replace(/\}\)\(\);\s*$/,`globalThis.gameTest={run:code=>eval(code)};})();`);
const map=new Map(),nodes=new Map();
function element(){const classes=new Set(['hidden']);return {classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,v){v?classes.add(k):classes.delete(k);}},style:{},dataset:{},value:'',innerHTML:'',textContent:'',querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},appendChild(){},getContext:()=>({setTransform(){}}),parentElement:{getBoundingClientRect:()=>({width:800,height:600})},getBoundingClientRect:()=>({width:800,height:600}),clientWidth:800,clientHeight:600};}
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);},querySelectorAll:()=>[],createElement:element};
const context=vm.createContext({document,window:{devicePixelRatio:1,innerWidth:1200},performance:{now:()=>0},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},setTimeout:()=>1,clearTimeout(){},console,confirm:()=>true,Image:class{},TextEncoder});
vm.runInContext(script,context);const run=code=>context.gameTest.run(code);
test('Santorini checkpoints preserve board, gods, optional power state, undo and mode',()=>{
 run(`state=newGameState();gameStarted=true;config.mode='pvp';config.p1God='31';state.phase='MOVE_EXTRA';state.workers=[{id:'p1a',player:1,r:0,c:0}];state.usedOnce[1]=true;state.board[0][0].level=2;historyStack=[cloneState(state)];saveCheckpoint()`);
 const raw=map.get('santorini_checkpoint_v1');assert(raw);assert.equal(Boolean(run(`validCheckpoint(gameStorage().getItem(SAVE_KEY))`)),true);
 const p=JSON.parse(raw);assert.equal(p.config.p1God,'31');assert.equal(p.state.phase,'MOVE_EXTRA');assert.equal(p.state.usedOnce[1],true);assert.equal(p.historyStack[0].board[0][0].level,2);
 run(`state=newGameState();historyStack=[];resumeSavedGame()`);
 assert.equal(run('state.phase'),'MOVE_EXTRA');assert.equal(run('state.board[0][0].level'),2);assert.equal(run('historyStack.length'),1);assert.equal(run('config.mode'),'pvp');
});
test('initial demo never creates a save; completed games clear the checkpoint',()=>{run('gameStarted=false;gameStorage().removeItem(SAVE_KEY);saveCheckpoint()');assert.equal(map.has('santorini_checkpoint_v1'),false);run(`gameStarted=true;state=newGameState();saveCheckpoint();state.phase='GAMEOVER';saveCheckpoint()`);assert.equal(map.has('santorini_checkpoint_v1'),false);});
test('cloud mode routes saves separately and rejects actions during conflict',()=>{run(`cloudPanel={active:true,canPlay:()=>true,setItem:(k,v)=>globalThis.cloudRaw=v,removeItem:()=>{},getItem:()=>null};gameStarted=true;state=newGameState();saveCheckpoint()`);assert(context.cloudRaw);assert.equal(map.has('santorini_checkpoint_v1'),false);run(`cloudPanel={active:true,canPlay:()=>false,warn:()=>{}};handleTileClick(0,0)`);assert.equal(run('state.workers.length'),0);});
