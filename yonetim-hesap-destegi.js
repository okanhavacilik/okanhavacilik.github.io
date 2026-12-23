(() => {
"use strict";
const $=id=>document.getElementById(id);
const list=$("account-support-list"),status=$("account-support-feedback");
let rows=[],allowed=false,busy=false,loaded=false,creating=false;
const normalize=s=>String(s||"").toLocaleLowerCase("tr-TR");
function text(tag,value,cls){const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;}
function render(){
 if(!allowed)return;list.replaceChildren();
 const filtered=rows.filter(r=>normalize(r.display_name+" "+r.email).includes(normalize($("account-support-search").value)));
 if(!filtered.length){list.append(text("p",loaded?"Hesap bulunamadı.":"Hesaplar yükleniyor…","corp-muted"));return;}
 for(const r of filtered){
 const c=text("article","","corp-row"),head=text("div","","corp-row-top");head.append(text("strong",r.display_name),text("span",r.active_admin&&r.account_exists?"Aktif":r.account_exists?"İlk şifre değişikliği / yetki bekliyor":"Hesap oluşturulmadı","corp-pill "+(r.active_admin&&r.account_exists?"completed":"waiting")));c.append(head,text("p",r.position_title+" · "+r.email,"corp-line"));
 if(r.account_exists&&r.active_admin){const b=text("button","Şifre sıfırlama bağlantısı gönder","corp-btn");b.type="button";b.disabled=busy;b.addEventListener("click",async()=>{if(busy||!confirm(r.display_name+" adlı üyenin kayıtlı e-postasına şifre sıfırlama bağlantısı gönderilsin mi?"))return;busy=true;render();status.textContent="Sıfırlama isteği gönderiliyor…";try{const {error}=await supabaseClient.auth.resetPasswordForEmail(r.email,{redirectTo:"https://okanhavacilik.github.io/sifre-yenile.html"});if(error)throw error;status.textContent="Sıfırlama isteği kabul edildi. Üye gelen kutusunu ve spam klasörünü kontrol etsin.";if(typeof createActivityLog==="function")await createActivityLog("password_recovery_requested","admin_user",null,{recipient_name:r.display_name,recipient_email:r.email});}catch{status.textContent="Bağlantı gönderilemedi. E-posta hizmeti ayarlarını veya gönderim limitini kontrol edin.";}finally{busy=false;render();}});c.append(b);}else c.append(text("p",r.account_exists?"İlk girişte geçici şifre değiştirildikten sonra yönetim yetkisi etkinleşir.":"Üye için önce giriş hesabı oluşturulmalı.","corp-muted"));list.append(c);}
}
async function load(){try{const {data,error}=await supabaseClient.rpc("oht_account_support_status");if(error)throw error;rows=data||[];allowed=rows.length>0;loaded=true;$("account-support-button").hidden=!allowed;render();}catch{allowed=false;$("account-support-button").hidden=true;status.textContent="Hesap durumları alınamadı.";}}
$("account-support-search").addEventListener("input",render);$("account-support-refresh").addEventListener("click",()=>void load());
window.addEventListener("oht-panel-view",e=>{if(e.detail.view==="support"&&allowed)void load();});
const tools=text("div","","corp-toolbar");
const provision=text("button","Bekleyen hesapları oluştur","corp-btn primary");provision.type="button";provision.hidden=true;
const secrets=text("div","","corp-list");secrets.hidden=true;
tools.append(provision);list.before(tools,secrets);
function showResults(created,failed){
 secrets.replaceChildren();secrets.hidden=false;
 const intro=text("p","Geçici şifreleri yalnızca ilgili üyeye özelden ilet. Bu liste yeniden açılmaz; şifreleri tek tek güvenli şekilde teslim et.","corp-muted");
 secrets.append(intro);
 for(const item of created){
  const card=text("article","","corp-row");
  const who=text("strong",item.name),email=text("p",item.email,"corp-line");
  const field=document.createElement("input");field.type="password";field.readOnly=true;field.value=item.password;field.autocomplete="off";field.setAttribute("aria-label",item.name+" geçici şifre");
  const buttons=text("div","","corp-toolbar");
  const reveal=text("button","Göster","corp-btn");reveal.type="button";reveal.onclick=()=>{const hidden=field.type==="password";field.type=hidden?"text":"password";reveal.textContent=hidden?"Gizle":"Göster";};
  const copy=text("button","Giriş bilgilerini kopyala","corp-btn");copy.type="button";copy.onclick=async()=>{try{await navigator.clipboard.writeText("Yönetici girişi: https://okanhavacilik.github.io/yonetici-girisi.html\nE-posta: "+item.email+"\nGeçici şifre: "+field.value+"\nİlk girişte kendi şifreni oluştur.");copy.textContent="Kopyalandı";}catch{field.type="text";field.select();copy.textContent="Şifreyi seçip kopyala";}};
  buttons.append(reveal,copy);card.append(who,email,field,buttons);secrets.append(card);
 }
 for(const err of failed)secrets.append(text("p",err.name+": "+err.reason,"corp-muted"));
 const close=text("button","Geçici giriş bilgilerini ekrandan kaldır","corp-btn");close.type="button";close.onclick=()=>{if(confirm("Giriş bilgileri tekrar gösterilemez. Tüm bilgileri güvenle teslim ettiysen kapat.")){for(const field of secrets.querySelectorAll("input"))field.value="";secrets.replaceChildren();secrets.hidden=true;}};secrets.append(close);
}
provision.addEventListener("click",async()=>{
 if(creating||currentAdmin?.role!=="owner")return;
 if(!secrets.hidden){status.textContent="Önce mevcut geçici giriş bilgilerini güvenle teslim edin.";return;}
 if(!confirm("Sadece henüz hesabı olmayan bekleyen yönetim üyeleri için geçici şifre oluşturulsun mu? Mevcut hesapların şifreleri değişmez."))return;
 creating=true;provision.disabled=true;status.textContent="Hesaplar oluşturuluyor…";
 try{const {data,error}=await supabaseClient.functions.invoke("oht-board-onboarding",{body:{action:"create"}});if(error||!data)throw Error("Provisioning failed");const created=data.created||[],failed=data.failed||[];status.textContent=created.length+" hesap oluşturuldu, "+failed.length+" işlem tamamlanamadı.";if(created.length||failed.length)showResults(created,failed);await load();}catch{status.textContent="Hesaplar oluşturulamadı. Durum listesini yenileyip kontrol et.";}finally{creating=false;provision.disabled=false;}
});
window.ohtAccountSupportInit=async()=>{await load();provision.hidden=!(allowed&&currentAdmin?.role==="owner");};
})();