let mode="login",busy=false;
const form=$("auth-form");
const modes={
 login:["Hoş geldin","Üye hesabınla devam et. Üyelik ücretsizdir.","Giriş yap"],
 register:["OHT hesabını oluştur","Kendi e-postanı ve en az 8 karakterli şifreni kullan.","Ücretsiz hesap oluştur"],
 verify:["E-posta adresini doğrula","En son gelen OHT e-postasındaki 8 haneli kodu gir. E-postada doğrulama bağlantısı varsa onu da kullanabilirsin.","Kodu doğrula"],
 forgot:["Şifreni sıfırla","Sıfırlama bağlantısını e-postana gönderelim.","Sıfırlama bağlantısı gönder"],
 reset:["Yeni şifreni oluştur","Yeni şifren en az 8 karakter olmalı.","Yeni şifreyi kaydet"]
};
function changeMode(next){
 mode=next;
 const reg=next==="register",forgot=next==="forgot",reset=next==="reset",verify=next==="verify";
 const hasPassword=next==="login"||reg||reset;
 $("auth-tabs").hidden=forgot||reset||verify;
 $("name-group").hidden=!reg;$("full-name").required=reg;
 $("email-group").hidden=reset;$("email").required=!reset;
 $("password-group").hidden=!hasPassword;$("password").required=hasPassword;
 $("password").minLength=reg||reset?8:1;$("password").autocomplete=reg||reset?"new-password":"current-password";
 $("confirm-group").hidden=!(reg||reset);$("confirm").required=reg||reset;$("confirm").minLength=8;
 $("otp-group").hidden=!verify;$("otp").required=verify;
 $("forgot").hidden=next!=="login";$("verify").hidden=next!=="login";
 $("back-login").hidden=!(forgot||reset||verify);$("resend").hidden=!verify;
 $("privacy").hidden=!reg;
 if(!hasPassword){$("password").value="";$("confirm").value=""}
 if(!verify)$("otp").value="";
 [$("auth-title").textContent,$("auth-desc").textContent,$("auth-submit").textContent]=modes[next];
 document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.mode===mode)));
 setStatus("auth-status","");
}
function loading(b){
 busy=b;$("auth-submit").disabled=b;$("resend").disabled=b;$("verify").disabled=b;
 $("back-login").disabled=b;$("forgot").disabled=b;
 document.querySelectorAll("[data-mode]").forEach(bn=>bn.disabled=b);
 $("auth-submit").setAttribute("aria-busy",String(b));
}
async function enter(user){
 if(await isBoard(user)){
  await window.ohtSession.signOut(memberClient,"member");
  changeMode("login");setStatus("auth-status","Bu hesap yönetim kuruluna aittir. Yönetici giriş ekranını kullan.",true);return;
 }
 window.ohtSession.remember("member");
 location.replace(MEMBER_PANEL);
}
function showVerification(message){
 changeMode("verify");$("otp").value="";setStatus("auth-status",message);
}
function verificationError(e){
 if(e?.code==="otp_expired"||/expired|invalid.*token|token.*invalid/i.test(e?.message||""))return "Kod geçersiz veya süresi dolmuş. Yeni doğrulama kodu gönderip en son gelen kodu kullan.";
 return authError(e);
}
bindEyes();
document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{if(!busy)changeMode(b.dataset.mode)});
$("forgot").onclick=()=>{if(!busy)changeMode("forgot")};
$("verify").onclick=()=>{if(!busy)showVerification("E-posta adresini yaz. Kodun yoksa yeni doğrulama kodu iste.")};
$("back-login").onclick=async()=>{if(busy)return;if(mode==="reset")await window.ohtSession.signOut(memberClient,"member");changeMode("login")};
$("otp").addEventListener("input",()=>{$("otp").value=$("otp").value.replace(/\D/g,"").slice(0,8)});
$("resend").onclick=async()=>{
 if(busy||mode!=="verify"||!$("email").reportValidity())return;
 loading(true);$("otp").value="";setStatus("auth-status","İşlem yapılıyor…");
 try{
  const {error}=await memberClient.auth.resend({type:"signup",email:$("email").value.trim().toLowerCase(),options:{emailRedirectTo:redirectURL()}});
  if(error)throw error;
  setStatus("auth-status","Hesabın doğrulama bekliyorsa yeni e-posta gönderildi. Gelen kutunu ve spam klasörünü kontrol et; en son gelen kodu kullan.");
 }catch(e){setStatus("auth-status",verificationError(e),true)}finally{loading(false)}
};
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;
 const email=$("email").value.trim().toLowerCase(),password=$("password").value,name=$("full-name").value.trim();
 if((mode==="register"||mode==="reset")&&password!==$("confirm").value){setStatus("auth-status","Şifreler eşleşmiyor.",true);return}
 if(mode==="register"&&name.length<2){setStatus("auth-status","Adını ve soyadını yaz.",true);return}
 loading(true);setStatus("auth-status","İşlem yapılıyor…");
 try{
  if(mode==="register"){
   const {data,error}=await memberClient.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:redirectURL()}});
   if(error)throw error;
   if(data.session&&data.user){await enter(data.user)}
   else showVerification("Hesabın doğrulama bekliyorsa e-posta gönderildi. En son gelen kodu kullan veya doğrulama bağlantısına tıkla.");
  }else if(mode==="verify"){
   const token=$("otp").value.trim();
   if(!/^\d{8}$/.test(token)){setStatus("auth-status","8 haneli kodu eksiksiz yaz.",true);return}
   const {data,error}=await memberClient.auth.verifyOtp({email,token,type:"email"});
   if(error)throw error;
   if(!data.user||!data.session){changeMode("login");setStatus("auth-status","E-postan doğrulandı. Şifrenle giriş yap.");return}
   await enter(data.user);
  }else if(mode==="forgot"){
   const {error}=await memberClient.auth.resetPasswordForEmail(email,{redirectTo:redirectURL()});
   if(error)throw error;
   setStatus("auth-status","Hesap kayıtlıysa şifre sıfırlama bağlantısı e-postana gönderilecek.");
  }else if(mode==="reset"){
   const {error}=await memberClient.auth.updateUser({password});
   if(error)throw error;
   await window.ohtSession.signOut(memberClient,"member");
   changeMode("login");setStatus("auth-status","Şifren değiştirildi. Yeni şifrenle giriş yap.");
  }else{
   const {data,error}=await memberClient.auth.signInWithPassword({email,password});
   if(error)throw error;
   await enter(data.user);
  }
 }catch(err){
  if(mode==="login"&&(err?.code==="email_not_confirmed"||/email not confirmed/i.test(err?.message||""))){
   showVerification("Hesabın oluşturulmuş ama e-posta adresin henüz doğrulanmamış. En son gelen kodu gir veya yeni kod iste.");
  }else setStatus("auth-status",mode==="verify"?verificationError(err):authError(err),true);
 }finally{loading(false)}
});
const recovery=location.hash.includes("type=recovery")||new URLSearchParams(location.search).get("type")==="recovery";
let recoverySeen=recovery;
memberClient.auth.onAuthStateChange(event=>{if(event==="PASSWORD_RECOVERY"){recoverySeen=true;changeMode("reset")}});
(async()=>{
 loading(true);
 try{
  const {data}=await memberClient.auth.getSession();
  if(recoverySeen){
   if(data.session)changeMode("reset");
   else setStatus("auth-status","Sıfırlama bağlantısı geçersiz veya süresi dolmuş. Yeni bağlantı iste.",true);
   return;
  }
  if(location.hash.includes("error")){
   showVerification("Doğrulama bağlantısı geçersiz veya süresi dolmuş. E-posta adresini yazıp yeni kod iste.");
   history.replaceState(null,"",location.pathname+location.search);
   return;
  }
  const restored=await window.ohtSession.restore(memberClient,"member");
  if(restored.status==="ok")await enter(restored.user);
  else if(restored.status==="retry")throw restored.error;
 }catch(e){setStatus("auth-status","Bağlantı kurulamadı. Oturumun kapatılmadı; sayfayı yenileyip tekrar dene.",true)}
 finally{loading(false)}
})();
