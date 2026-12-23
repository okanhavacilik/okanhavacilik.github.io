(() => {
"use strict";
const $=id=>document.getElementById(id);
const list=$("account-support-list"),status=$("account-support-feedback");
let rows=[],allowed=false,busy=false,loaded=false;
const normalize=s=>String(s||"").toLocaleLowerCase("tr-TR");
function text(tag,value,cls){const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;}
function render(){
 if(!allowed)return;list.replaceChildren();
 const filtered=rows.filter(r=>normalize(r.display_name+" "+r.email).includes(normalize($("account-support-search").value)));
 if(!filtered.length){list.append(text("p",loaded?"Hesap bulunamadı.":"Hesaplar yükleniyor…","corp-muted"));return;}
 for(const r of filtered){
 const c=text("article","","corp-row"),head=text("div","","corp-row-top");head.append(text("strong",r.display_name),text("span",r.active_admin&&r.account_exists?"Aktif":r.account_exists?"Yetki bekliyor":"Hesap oluşturulmadı","corp-pill "+(r.active_admin&&r.account_exists?"completed":"waiting")));c.append(head,text("p",r.position_title+" · "+r.email,"corp-line"));
 if(r.account_exists&&r.active_admin){const b=text("button","Şifre sıfırlama bağlantısı gönder","corp-btn");b.type="button";b.disabled=busy;b.addEventListener("click",async()=>{if(busy||!confirm(r.display_name+" adlı üyenin kayıtlı e-postasına şifre sıfırlama bağlantısı gönderilsin mi?"))return;busy=true;render();status.textContent="Sıfırlama isteği gönderiliyor…";try{const {error}=await supabaseClient.auth.resetPasswordForEmail(r.email,{redirectTo:"https://okanhavacilik.github.io/sifre-yenile.html"});if(error)throw error;status.textContent="Sıfırlama isteği kabul edildi. Üye gelen kutusunu ve spam klasörünü kontrol etsin.";if(typeof createActivityLog==="function")await createActivityLog("password_recovery_requested","admin_user",null,{recipient_name:r.display_name,recipient_email:r.email});}catch{status.textContent="Bağlantı gönderilemedi. E-posta hizmeti ayarlarını veya gönderim limitini kontrol edin.";}finally{busy=false;render();}});c.append(b);}else c.append(text("p",r.account_exists?"Yönetim yetkisi etkinleştirilmeli.":"Üye için önce giriş hesabı oluşturulmalı.","corp-muted"));list.append(c);}
}
async function load(){try{const {data,error}=await supabaseClient.rpc("oht_account_support_status");if(error)throw error;rows=data||[];allowed=rows.length>0;loaded=true;$("account-support-button").hidden=!allowed;render();}catch{allowed=false;$("account-support-button").hidden=true;status.textContent="Hesap durumları alınamadı.";}}
$("account-support-search").addEventListener("input",render);$("account-support-refresh").addEventListener("click",()=>void load());
window.addEventListener("oht-panel-view",e=>{if(e.detail.view==="support"&&allowed)void load();});
window.ohtAccountSupportInit=()=>load();
})();