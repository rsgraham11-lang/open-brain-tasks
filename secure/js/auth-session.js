import { PROJECT, PUBLISHABLE } from "./config.js";
// Only the explicitly trusted browser stores the rotating, revocable Supabase session.
const KEY="openBrainTasks.auth.v2", TRUST=KEY+".trustedUntil", MAX_AGE=14*24*60*60*1000;
const memory=new Map();
function readTrust(){
  try{const until=Number(localStorage.getItem(TRUST));return Number.isFinite(until)&&until>Date.now()&&until<=Date.now()+MAX_AGE?until:0;}catch{return 0;}
}
function removePersistent(){
  try{localStorage.removeItem(TRUST);for(const key of Object.keys(localStorage))if(key===KEY||key.startsWith(KEY+"-"))localStorage.removeItem(key);}catch{}
}
if(!readTrust())removePersistent();
const sessionStorageAdapter={
  getItem(key){if(readTrust()){try{return localStorage.getItem(key);}catch{}}return memory.get(key)??null;},
  setItem(key,value){if(readTrust()){try{localStorage.setItem(key,value);memory.delete(key);return;}catch{removePersistent();}}memory.set(key,value);},
  removeItem(key){memory.delete(key);try{localStorage.removeItem(key);}catch{}}
};
const auth=globalThis.supabase.createClient(PROJECT,PUBLISHABLE,{auth:{persistSession:true,storage:sessionStorageAdapter,storageKey:KEY,autoRefreshToken:true,detectSessionInUrl:false}}).auth;
let activeEmail="",onReady=()=>{},onLocked=()=>{},busy=false,blocked=false,revoking=null;
const el=id=>document.getElementById(id);
const status=message=>{el("auth-status").textContent=message;};
function locallyLock(){blocked=true;onLocked();}
function openDialog(message){
  const dialog=el("sign-in-dialog");
  if(!dialog.open){el("otp-form").hidden=true;el("login-otp").value="";dialog.showModal();}
  status(message);
}
function revokeLocal(){
  if(!revoking){revoking=(async()=>{try{await auth.signOut({scope:"local"});}catch{}finally{removePersistent();memory.clear();}})().finally(()=>{revoking=null;});}
  return revoking;
}
export async function accessToken(){
  if(blocked)return null;
  try{const {data,error}=await auth.getSession();const session=data?.session;
    return !error&&session?.access_token&&session.expires_at*1000>Date.now()?session.access_token:null;
  }catch{return null;}
}
export function showSignIn(message="Sign in to view your private tasks."){
  if(busy)return;
  if(!blocked){locallyLock();void revokeLocal();}
  openDialog(message);
}
export async function signOut(){
  locallyLock();openDialog("Signing out…");await revokeLocal();location.reload();
}
async function run(button,fn){if(busy)return;busy=true;button.disabled=true;try{await fn();}catch{status("Unable to complete the request. Please try again.");}finally{button.disabled=false;busy=false;}}
export function wireSignIn(ready,locked){
  onReady=ready;onLocked=locked;
  el("sign-in-dialog").addEventListener("cancel",e=>e.preventDefault());
  auth.onAuthStateChange((event)=>{if(event==="SIGNED_OUT"&&!busy&&!blocked){locallyLock();removePersistent();memory.clear();openDialog("You signed out. Sign in again.");}});
  el("email-form").addEventListener("submit",e=>{
    e.preventDefault();run(e.submitter,async()=>{
      activeEmail=el("login-email").value.trim();
      await revokeLocal();
      const {error}=await auth.signInWithOtp({email:activeEmail,options:{shouldCreateUser:false}});
      if(error){status("Unable to send a code. Please check the email and try again later.");return;}
      el("otp-form").hidden=false;status("Check your email for the verification code.");
    });
  });
  el("otp-form").addEventListener("submit",e=>{
    e.preventDefault();run(e.submitter,async()=>{
      if(revoking)await revoking;
      const code=el("login-otp").value.trim();el("login-otp").value="";
      removePersistent();memory.clear();
      if(el("trust-device").checked){try{localStorage.setItem(TRUST,String(Date.now()+MAX_AGE));}catch{}}
      const {data,error}=await auth.verifyOtp({email:activeEmail,token:code,type:"email"});
      const session=data?.session;
      if(error||!session?.access_token||!session.expires_at){removePersistent();memory.clear();status("Invalid or expired verification code. Please try again.");return;}
      blocked=false;el("sign-in-dialog").close();status("");
      // Let the submit handler exit before a failed API authorization can reopen the dialog.
      setTimeout(()=>void onReady(),0);
    });
  });
}
