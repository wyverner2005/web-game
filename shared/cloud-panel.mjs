import {parseBundle,mergeHistory} from './cloud-core.mjs?v=1';
import config from '../7-wonders-duel/duel-cloud-config.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createCloudPanel(options){
 const {game,title,saveKey,historyKey,validateCheckpoint,isHome,onChange,onBlocked}=options;
 let session=null,client=null,message='',failure=false,open=false,applying=false;
 const empty=()=>({schema:1,game,checkpoint:null,history:[]});
 const parse=raw=>parseBundle(raw,game,validateCheckpoint);
 const data=()=>session?parse(session.raw):empty();
 const hosts=()=>[...document.querySelectorAll(`[data-cloud-host="${game}"]`)];
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./cloud-panel.css?v=1',import.meta.url);document.head.append(style);
 const badge=document.createElement('button');badge.type='button';badge.className='game-cloud-badge';badge.textContent='☁ 雲端同步';document.body.append(badge);
 const overlay=document.createElement('div');overlay.className='game-cloud-overlay';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',title+'雲端同步');document.body.append(overlay);
 const action=(id,label)=>`<button type="button" data-cloud-action="${id}">${esc(label)}</button>`;
 function html(){
  let controls=client?action('login','使用 Google 登入'):'';
  let status=failure?'雲端服務無法載入，仍可使用本機模式。':'登入後可跨裝置接續對局與同步戰績。';
  if(session){
   status=session.name+' · '+session.status;
   controls=session.conflict?action('remote','使用雲端進度')+action('device','保留此裝置的進度'):action('retry','重新同步')+(session.ready?action('import','匯入本機進度與戰績'):'');
   controls+=action('logout','登出，使用本機模式');
  }
  return `<section class="game-cloud-panel"><h3>☁ ${esc(title)}雲端同步</h3><p role="status">${esc(status)}</p>${message?`<p>${esc(message)}</p>`:''}<div>${controls}</div><p style="font-size:12px;opacity:.8">同一個 Google 帳號可跨手機、平板與電腦續玩。不同遊戲分開保存。</p></section>`;
 }
 function render(){
  const markup=html();for(const host of hosts())host.innerHTML=markup;
  badge.textContent=session?'☁ '+session.status:'☁ 雲端同步';
  if(open)overlay.innerHTML=`<div><button type="button" class="game-cloud-close" data-cloud-action="close">✕ 關閉</button>${markup}</div>`;
 }
 function announce(type){
  if(applying)return;applying=true;
  try{if(session?.conflict||session&&!session.ready)onBlocked?.();onChange?.(type);}finally{applying=false;}
  render();
 }
 const api={
  get active(){return !!session;},
  canPlay(){return !session||session.ready&&!session.conflict&&session.error!=='invalid-data';},
  getItem(key){const p=data();return key===saveKey?p.checkpoint:key===historyKey?JSON.stringify(p.history):null;},
  setItem(key,value){if(!api.canPlay())throw new Error('請先處理雲端同步狀態。');const p=data();if(key===saveKey){if(!validateCheckpoint(value))throw new Error('無法保存不完整對局。');p.checkpoint=value;}else if(key===historyKey){p.history=JSON.parse(value).slice(0,200);}else return;session.queue(JSON.stringify(p));},
  removeItem(key){if(!api.canPlay())throw new Error('請先處理雲端同步狀態。');const p=data();if(key===saveKey)p.checkpoint=null;else if(key===historyKey)p.history=[];session.queue(JSON.stringify(p));},
  refresh(){session?.reconcile();render();},
  show(){open=true;overlay.hidden=false;render();},
  warn(){message='另一台裝置已有新進度，請先選擇要接續的對局。';api.show();}
 };
 async function handle(id){
  message='';
  try{
   if(id==='close'){open=false;overlay.hidden=true;return;}
   if(id==='login'){
    if(!isHome()){message='請先回到遊戲首頁再登入；目前對局已保留。';render();return;}
    await client.signIn();
   }else if(id==='logout'){
    if(!isHome()){message='請先回到遊戲首頁再登出。';render();return;}
    if(session.pending){message='尚有待同步進度，請同步完成後再登出。';render();return;}
    await session.logOut();
   }else if(id==='retry')session.retry();
   else if(id==='remote'&&confirm('使用雲端進度，放棄此裝置尚未同步的變更？'))session.useCloud();
   else if(id==='device'&&confirm('確定以此裝置保存的進度取代另一台裝置的新進度？')){if(session.keepDevice(session.raw))announce('adopt');}
   else if(id==='import'){
    const p=data(),guest=localStorage.getItem(saveKey);let history=[];try{history=JSON.parse(localStorage.getItem(historyKey)||'[]');}catch{}
    if(guest&&validateCheckpoint(guest)&&(!p.checkpoint||confirm('雲端已有未完成對局，要改用這台裝置的本機對局嗎？')))p.checkpoint=guest;
    p.history=mergeHistory(p.history,Array.isArray(history)?history:[],options.historyLimit||200);
    session.queue(JSON.stringify(p));message='已加入同步佇列；本機原始紀錄仍保留。';announce('adopt');
   }
  }catch(e){message=e.code==='auth/popup-closed-by-user'?'已取消登入。':e.code==='auth/popup-blocked'?'瀏覽器阻擋登入視窗，請允許彈出視窗後重試。':e.message||'目前無法同步，請稍後重試。';}
  render();
 }
 document.addEventListener('click',e=>{const button=e.target.closest?.('[data-cloud-action]');if(button&&(overlay.contains(button)||hosts().some(h=>h.contains(button))))void handle(button.dataset.cloudAction);});
 badge.addEventListener('click',()=>api.show());overlay.addEventListener('click',e=>{if(e.target===overlay){open=false;overlay.hidden=true;}});
 void (async()=>{try{
  const {connectGameCloud}=await import('./firebase-game-cloud.mjs?v=1');
  client=connectGameCloud({config,game,isHome,validateRaw:parse,onAccount:s=>{if(!s&&!session){render();return;}session=s;message='';open=false;overlay.hidden=true;announce('account');},onChange:(type,s)=>{if(s!==session)return;render();if(type==='adopt')announce(type);else if(s.conflict)onBlocked?.();}});
 }catch{failure=true;}render();})();
 render();return api;
}
