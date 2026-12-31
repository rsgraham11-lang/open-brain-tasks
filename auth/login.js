'use strict';
const PROJECT = 'https://dvneqhqogfndquvwapho.supabase.co';
const PUBLISHABLE = 'sb_publishable_CjXgPDFxxrv5hXBQHmuNrg_iFLck9gc';
// Only manually registered OAuth clients may be approved.
const APPROVED_CLIENTS = Object.freeze({'dd9a63cf-3472-4c84-b348-68426b1c4914': Object.freeze({name:'Claude',redirect:'https://claude.ai/api/mcp/auth_callback'}), 'e9fc5c8e-4c6d-4eb2-8ea6-6b117cc1db8a': Object.freeze({name:'ChatGPT Business',redirect:'https://chatgpt.com/connector/oauth/80qRTCl0RxoD'})});
const el = id => document.getElementById(id);
const status = msg => { el('status').textContent = msg; };
const show = (id, value) => { el(id).hidden = !value; };
const url = new URL(location.href);
const authorizationId = url.searchParams.get('authorization_id');
const auth = supabase.createClient(PROJECT, PUBLISHABLE, {auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:true}}).auth;
let activeEmail = '', pending = null;
const isApprovedRedirect = (candidate, registered) => {
  try { const a=new URL(candidate), b=new URL(registered); return a.protocol==='https:' && !a.username && !a.password && a.origin===b.origin && a.pathname===b.pathname; } catch { return false; }
};
async function present() {
  const {data,error} = await auth.getUser();
  if(error || !data?.user || !data.user.email_confirmed_at){
    show('login',true);show('signed-in',false);show('consent',false);status('Sign in using the email address authorized for this private account.');return;
  }
  show('login',false);show('signed-in',true);el('account').textContent='Signed in as '+data.user.email;status('Your email address is verified.');
  if(!authorizationId) return;
  const result=await auth.oauth.getAuthorizationDetails(authorizationId);
  if(result.error || !result.data){ status('The connection request is invalid or expired. Start again from your assistant.');return; }
  const d=result.data;
  // Automatic redirects are only accepted if a configured approved URL matches.
  if(d.redirect_url && !d.authorization_id){
    if(Object.values(APPROVED_CLIENTS).some(x=>isApprovedRedirect(d.redirect_url,x.redirect))) location.replace(d.redirect_url);
    else status('This assistant has not been approved. No access has been granted.');
    return;
  }
  const approved=Object.hasOwn(APPROVED_CLIENTS,d.client?.id)?APPROVED_CLIENTS[d.client.id]:null;
  if(!approved || d.user?.id!==data.user.id || !isApprovedRedirect(d.redirect_uri,approved.redirect)){ status('This assistant has not been approved. No access has been granted.');return; }
  pending={id:d.authorization_id,redirect:approved.redirect};
  el('client').textContent=approved.name;el('scopes').textContent='Requested permissions: '+String(d.scope||'not specified');show('consent',true);status('Review the connection before granting access.');
}
async function run(fn, button){button.disabled=true;try{await fn()}catch{status('Unable to complete the request. Please try again.')}finally{button.disabled=false}}
el('email-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{activeEmail=el('email').value.trim();const {error}=await auth.signInWithOtp({email:activeEmail,options:{shouldCreateUser:false}});if(error){status('Unable to send a code. Check the email address and try again later.');return;}show('otp-form',true);status('Check your email for the verification code.');},e.submitter)});
el('otp-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const {error}=await auth.verifyOtp({email:activeEmail,token:el('otp').value.trim(),type:'email'});el('otp').value='';if(error){status('The verification code is invalid or expired. Please try again.');return;}await present();},e.submitter)});
el('logout').addEventListener('click',e=>run(async()=>{await auth.signOut();pending=null;show('consent',false);show('otp-form',false);el('email').value='';await present();},e.currentTarget));
for(const [id,method] of [['approve','approveAuthorization'],['deny','denyAuthorization']]) el(id).addEventListener('click',e=>run(async()=>{if(!pending)return;const result=await auth.oauth[method](pending.id,{skipBrowserRedirect:true});if(result.error||!result.data?.redirect_url||!isApprovedRedirect(result.data.redirect_url,pending.redirect)){status('Unable to finish. Return to your assistant and retry.');return;}location.replace(result.data.redirect_url);},e.currentTarget));
present().catch(()=>{status('Unable to check your session. Please reload.');});
