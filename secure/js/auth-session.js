import { PROJECT, PUBLISHABLE } from "./config.js";
const auth = globalThis.supabase.createClient(PROJECT,PUBLISHABLE,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}).auth;
let token=null,expiresAt=0,activeEmail="",expiryTimer=null,onReady=()=>{},onLocked=()=>{},busy=false;
const el=id=>document.getElementById(id);
const status=message=>{el("auth-status").textContent=message;};
export function accessToken(){return token&&Date.now()<expiresAt?token:null;}
function forget(){token=null;expiresAt=0;clearTimeout(expiryTimer);onLocked();}
export function showSignIn(message="Sign in to view your private tasks."){
  forget();const dialog=el("sign-in-dialog");
  if(!dialog.open){el("otp-form").hidden=true;el("login-otp").value="";dialog.showModal();}
  status(message);
}
export async function signOut(){
  forget();showSignIn("Signing out…");
  try{await auth.signOut({scope:"local"});}catch{}finally{location.reload();}
}
async function run(button,fn){if(busy)return;busy=true;button.disabled=true;try{await fn();}catch{status("Unable to complete the request. Please try again.");}finally{button.disabled=false;busy=false;}}
export function wireSignIn(ready,locked){
  onReady=ready;onLocked=locked;
  el("sign-in-dialog").addEventListener("cancel",e=>e.preventDefault());
  el("email-form").addEventListener("submit",e=>{
    e.preventDefault();run(e.submitter,async()=>{
      activeEmail=el("login-email").value.trim();
      await auth.signOut({scope:"local"}).catch(()=>{});
      const {error}=await auth.signInWithOtp({email:activeEmail,options:{shouldCreateUser:false}});
      if(error){status("Unable to send a code. Please check the email and try again later.");return;}
      el("otp-form").hidden=false;status("Check your email for the verification code.");
    });
  });
  el("otp-form").addEventListener("submit",e=>{
    e.preventDefault();run(e.submitter,async()=>{
      const code=el("login-otp").value.trim();el("login-otp").value="";
      const {data,error}=await auth.verifyOtp({email:activeEmail,token:code,type:"email"});
      const session=data?.session;
      if(error||!session?.access_token||!session.expires_at){status("Invalid or expired verification code. Please try again.");return;}
      token=session.access_token;expiresAt=session.expires_at*1000;
      expiryTimer=setTimeout(()=>showSignIn("Your session expired. Sign in again."),Math.max(0,expiresAt-Date.now()));
      el("sign-in-dialog").close();status("");await onReady();
    });
  });
}
