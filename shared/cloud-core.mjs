// Transactional, account-scoped cloud checkpoint; Firebase is supplied by the transport.
export function createCloudSession({game,uid,transport,storage,isHome=()=>true,onChange=()=>{}}) {
  const key=`board_cloud_v1:${game}:${uid}`;
  let cache={base:null,raw:null,pending:null};
  try { const c=JSON.parse(storage.getItem(key)); if(c&&Number.isInteger(c.base)&&c.base>=0)cache={base:c.base,raw:c.raw??null,pending:c.pending??null}; } catch {}
  let remote=null,busy=false,closed=false,error=null,cacheFailed=false,scheduled=false,inflight=null;
  const persist=()=>{try{storage.setItem(key,JSON.stringify(cache));cacheFailed=false;}catch{cacheFailed=true;}};
  const emit=type=>{if(!closed)onChange(type,api);};
  const conflict=()=>remote!==null&&cache.base!==null&&remote.revision>cache.base&&!(busy&&inflight&&remote.revision===inflight.base+1&&remote.raw===inflight.raw);
  function adopt(){cache={base:remote.revision,raw:remote.raw,pending:null};persist();emit('adopt');}
  function reconcile(){if(closed||busy)return;if(remote&&(cache.base===null||(!cache.pending&&conflict()&&isHome())))adopt();emit('status');}
  function schedule(){if(scheduled||closed)return;scheduled=true;queueMicrotask(()=>{scheduled=false;void flush();});}
  async function flush(){
    if(closed||busy||!cache.pending||cache.base===null||conflict())return;
    const pending=cache.pending,base=cache.base;inflight={base,raw:pending.raw};busy=true;error=null;emit('status');
    try{
      const result=await transport.compareAndSet(base,pending.raw);
      if(closed)return;
      if(result.revision===base+1&&result.raw===pending.raw){
        if(!remote||result.revision>=remote.revision)remote=result;
        cache={base:result.revision,raw:pending.raw,pending:cache.pending===pending?null:cache.pending};persist();
      }else if(!remote||result.revision>=remote.revision)remote=result;
    }catch(e){if(!closed)error=e.code||'unavailable';}
    finally{busy=false;inflight=null;if(!closed){reconcile();if(cache.pending&&!error&&!conflict())schedule();}}
  }
  const api={
    get ready(){return cache.base!==null;},get raw(){return cache.pending?cache.pending.raw:cache.raw;},
    get cloudRaw(){return remote?.raw??null;},get pending(){return !!cache.pending;},get conflict(){return conflict();},
    get error(){return error;},get busy(){return busy;},
    get status(){return conflict()?'另一台裝置已有新進度':cacheFailed&&cache.pending?'無法暫存待同步進度，請保持頁面開啟':error==='permission-denied'?'此遊戲的雲端權限尚未設定':error?'離線，進度待同步':!api.ready?'正在讀取雲端進度':busy||cache.pending?'同步中':'已同步';},
    queue(raw){
      if(closed||cache.base===null||conflict())return false;
      if(typeof raw!=='string'||new TextEncoder().encode(raw).length>750000)throw new Error('存檔過大，請先匯出戰績備份。');
      if(raw===api.raw)return true;
      cache.pending={raw};persist();emit('status');schedule();return true;
    },
    useCloud(){if(busy||!remote)return false;adopt();return true;},
    keepDevice(raw){if(busy||!remote||cache.base===null)return false;cache.base=remote.revision;cache.raw=remote.raw;cache.pending={raw};persist();emit('status');schedule();return true;},
    retry(){error=null;reconcile();schedule();},
    reconcile,
    close(){closed=true;transport.close?.();},
    receive(value){
      if(closed)return;
      if(!Number.isInteger(value?.revision)||value.revision<0||!(value.raw===null||typeof value.raw==='string')){error='invalid-data';emit('status');return;}
      if(!remote||value.revision>=remote.revision)remote=value;
      error=null;reconcile();schedule();
    },
    fail(code){error=code;emit('status');}
  };
  return api;
}

export function parseBundle(raw,game,validateCheckpoint){
  if(raw===null)return {schema:1,game,checkpoint:null,history:[]};
  const p=JSON.parse(raw);
  if(p?.schema!==1||p.game!==game||!Array.isArray(p.history)||p.history.length>200||p.history.some(r=>!r||typeof r!=='object'||Array.isArray(r))||!(p.checkpoint===null||typeof p.checkpoint==='string'&&validateCheckpoint(p.checkpoint)))throw new Error('雲端存檔格式不相容，請保留本機資料。');
  return p;
}

export function mergeHistory(a,b,limit=200){
  const seen=new Set();return [...a,...b].filter(r=>{const id=String(r.matchId??r.id??JSON.stringify(r));if(seen.has(id))return false;seen.add(id);return true;}).slice(0,limit);
}
