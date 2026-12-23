(() => {
"use strict";
const $=id=>document.getElementById(id),request=$("reset-request-form"),form=$("reset-new-form"),message=$("reset-feedback");
const redirectTo="https://okanhavacilik.github.io/sifre-yenile.html";
let recoveryUser=null,busy=false,complete=false;
function say(s,error=false){message.textContent=s;message.classList.toggle("error",error);}
const fragment=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
const incoming=fragment.get("type")==="recovery"||fragment.has("error")||query.has("code")||query.has("error");
if(incoming){request.hidden=true;say("Bağlantı doğrulanıyor…");}
const timer=setTimeout(()=>{if(!recoveryUser&&!complete&&incoming){request.hidden=false;say("Bağlantı geçersiz veya süresi dolmuş olabilir. Yeni bağlantı iste.",true);}},5000);
supabaseClient.auth.onAuthStateChange((event,session)=>{
 if(event==="PASSWORD_RECOVERY"&&session?.user?.id){clearTimeout(timer);recoveryUser=session.user.id;request.hidden=true;form.hidden=false;$("reset-title").textContent="Yeni şifre oluştur";$("reset-intro").textContent="En az 12 karakterli, benzersiz bir şifre belirle.";say("");}
 if(event==="SIGNED_OUT"&&!complete){recoveryUser=null;form.hidden=true;request.hidden=false;}
});
request.addEventListener("submit",async event=>{event.preventDefault();if(busy||recoveryUser)return;busy=true;$("reset-send").disabled=true;say("İstek gönderiliyor…");try{const {error}=await supabaseClient.auth.resetPasswordForEmail($("reset-email").value.trim().toLowerCase(),{redirectTo});if(error)throw error;say("E-posta kayıtlıysa sıfırlama bağlantısı gönderim isteği alındı. Gelen kutunu ve spam klasörünü kontrol et.");}catch{say("İstek şu anda tamamlanamadı. Daha sonra tekrar dene veya yönetimden destek iste.",true);}finally{busy=false;$("reset-send").disabled=false;}});
$("reset-reveal").addEventListener("change",()=>{const type=$("reset-reveal").checked?"text":"password";$("reset-password").type=type;$("reset-confirm").type=type;});
form.addEventListener("submit",async event=>{event.preventDefault();if(busy||!recoveryUser||complete)return;const password=$("reset-password").value;if(password.length<12||password!==$("reset-confirm").value){say("Şifre en az 12 karakterli olmalı ve iki giriş eşleşmeli.",true);return;}busy=true;$("reset-save").disabled=true;try{const {data,error}=await supabaseClient.auth.getUser();if(error||data?.user?.id!==recoveryUser)throw Error("Invalid recovery");const result=await supabaseClient.auth.updateUser({password});if(result.error)throw result.error;complete=true;recoveryUser=null;$("reset-password").value="";$("reset-confirm").value="";form.hidden=true;request.hidden=true;$("reset-done").hidden=false;$("reset-title").textContent="Şifren yenilendi";$("reset-intro").textContent="Yeni şifrenle yeniden giriş yapabilirsin.";say("Şifren başarıyla güncellendi.");await supabaseClient.auth.signOut({scope:"global"});}catch{if(!complete)say("Şifre güncellenemedi. Bağlantının süresini ve şifre koşullarını kontrol et.",true);}finally{busy=false;$("reset-save").disabled=false;}});
})();