/* Remember the last verified portal, not credentials. Supabase owns session storage. */
(()=>{
 "use strict";
 const hintKey="oht-app-last-portal-v1";
 const storageKeys={member:"oht-member-auth-v1",board:"sb-awapebbdectaxxfwumyp-auth-token"};
 const read=key=>{try{return localStorage.getItem(key)}catch{return null}};
 const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
 const hasStored=role=>!!(storageKeys[role]&&read(storageKeys[role]));
 function remember(role){if(storageKeys[role])write(hintKey,role)}
 function forget(role){const old=read(hintKey);if(!old||old===role)write(hintKey,"none")}
 function preferred(){
  const role=read(hintKey);
  if(role==="none")return null;
  if(role==="member"||role==="board")return hasStored(role)?role:null;
  const saved=Object.keys(storageKeys).filter(hasStored);
  return saved.length===1?saved[0]:null;
 }
 function permanent(error){
  return error?.name==="AuthSessionMissingError"||
   ["session_not_found","session_expired","refresh_token_not_found","refresh_token_already_used","user_not_found","user_banned","bad_jwt","invalid_jwt","refresh_token_revoked"].includes(error?.code);
 }
 async function restore(client,role){
  try{
   const {data,error}=await client.auth.getUser();
   if(!error&&data?.user)return {status:"ok",user:data.user};
   if(!error||permanent(error)){forget(role);return {status:"missing"}}
   return {status:"retry",error};
  }catch(error){
   if(permanent(error)){forget(role);return {status:"missing"}}
   return {status:"retry",error};
  }
 }
 async function signOut(client,role){
  const {error}=await client.auth.signOut({scope:"local"});
  if(error)throw error;
  forget(role);
 }
 window.ohtSession=Object.freeze({hasStored,remember,forget,preferred,restore,signOut});
})();
