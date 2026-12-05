import {initializeApp,getApps} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {doc,getFirestore,onSnapshot,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import {createCloudSession} from './cloud-core.mjs?v=1';
export function connectGameCloud({config,game,isHome,onAccount,onChange,validateRaw}){
 const name='board-games-cloud';const app=getApps().find(a=>a.name===name)||initializeApp(config,name);
 const auth=getAuth(app),db=getFirestore(app);let current=null,stop=null;
 onAuthStateChanged(auth,user=>{
  stop?.();current?.close();current=null;
  if(!user){onAccount(null);return;}
  const ref=doc(db,'gameAccounts',user.uid,'games',game);
  const transport={async compareAndSet(base,raw){return runTransaction(db,async tx=>{
   const snap=await tx.get(ref);const previous=snap.exists()?snap.data():{revision:0,raw:null};
   if(previous.revision!==base)return previous;
   tx.set(ref,{revision:base+1,raw,updatedAt:serverTimestamp()});return {revision:base+1,raw};
  });}};
  current=createCloudSession({game,uid:user.uid,transport,storage:localStorage,isHome,onChange});
  current.name=user.email||user.displayName||'Google';current.logOut=()=>signOut(auth);
  onAccount(current);
  const accountSession=current;
  stop=onSnapshot(ref,{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache&&!s.metadata.hasPendingWrites){if(current!==accountSession)return;const value=s.exists()?s.data():{revision:0,raw:null};try{validateRaw(value.raw);accountSession.receive(value);}catch{accountSession.fail('invalid-data');}}},e=>accountSession.fail(e.code));
 });
 window.addEventListener('online',()=>current?.retry());
 return {signIn:()=>signInWithPopup(auth,new GoogleAuthProvider())};
}
