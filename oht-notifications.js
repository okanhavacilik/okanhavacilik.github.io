(() => {
"use strict";
let client, userId, audience, dialog, bell, badge, list, status, pushButton, readAll, refreshTimer, refreshing=false, registrationPromise, rows=[];
const $=id=>document.getElementById(id);
const make=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const button=(txt,fn,cls="oht-notice-btn")=>{const b=make("button",txt,cls);b.type="button";b.onclick=fn;return b};
const supported=()=> "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
const setStatus=(s,err=false)=>{if(status){status.textContent=s;status.classList.toggle("oht-notice-error",err)}};
function reg(){if(!registrationPromise)registrationPromise=navigator.serviceWorker.register("oht-notification-sw.js",{scope:"./"}).then(()=>navigator.serviceWorker.ready).catch(e=>{registrationPromise=null;throw e});return registrationPromise}
async function currentSubscription(){return (await reg()).pushManager.getSubscription()}
async function ownSubscription(sub){if(!sub)return false;const {data,error}=await client.from("oht_notification_subscriptions").select("endpoint").eq("endpoint",sub.endpoint).eq("user_id",userId).eq("audience",audience).maybeSingle();if(error)throw error;return !!data}
async function pushState(){if(!supported()){pushButton.disabled=true;pushButton.textContent="Telefon bildirimleri bu tarayıcıda kullanılamıyor";return}if(Notification.permission==="denied"){pushButton.disabled=true;pushButton.textContent="Tarayıcı ayarlarından bildirim izni ver";return}try{const sub=await currentSubscription();pushButton.textContent=await ownSubscription(sub)?"Telefon bildirimlerini kapat":"Telefon bildirimlerini aç";pushButton.disabled=false}catch{pushButton.disabled=false;pushButton.textContent="Telefon bildirimlerini aç"}}
function b64(s){const raw=atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
async function togglePush(){
 pushButton.disabled=true;setStatus("");
 try{
 if(!supported())throw new Error("Bildirimler için Chrome veya desteklenen bir tarayıcı kullan.");
 // Request permission directly in the click handler, before asynchronous calls.
 const permission=Notification.permission==="default"?await Notification.requestPermission():Notification.permission;
 if(permission!=="granted")throw new Error("Bildirim izni verilmedi.");
 let sub=await currentSubscription();
 if(await ownSubscription(sub)){const {error}=await client.from("oht_notification_subscriptions").delete().eq("endpoint",sub.endpoint).eq("user_id",userId);if(error)throw error;await sub.unsubscribe();setStatus("Bu cihazdaki telefon bildirimleri kapatıldı.");return}
 const {data,error}=await client.from("oht_notification_push_config").select("public_key").eq("id",true).maybeSingle();
 if(error||!data?.public_key)throw new Error("Telefon bildirim hizmeti henüz hazır değil. Biraz sonra yeniden dene.");
 if(sub){await sub.unsubscribe();sub=null}
 sub=await (await reg()).pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(data.public_key)});
 const payload=sub.toJSON();
 const {error:saveError}=await client.from("oht_notification_subscriptions").insert({endpoint:payload.endpoint,user_id:userId,audience,p256dh:payload.keys.p256dh,auth:payload.keys.auth});
 if(saveError){await sub.unsubscribe();throw new Error("Cihaz kaydedilemedi. Biraz sonra tekrar dene.")}
 setStatus("Telefon bildirimleri bu cihaz için açık.");
 }catch(e){setStatus(e.message||"Bildirimler açılmadı.",true)}finally{await pushState()}
}
window.ohtNotificationsLogout=async()=>{clearInterval(refreshTimer);if(!client||!supported())return;try{const registration=await navigator.serviceWorker.getRegistration();const sub=await registration?.pushManager.getSubscription();if(sub&&await ownSubscription(sub)){await client.from("oht_notification_subscriptions").delete().eq("endpoint",sub.endpoint).eq("user_id",userId);await sub.unsubscribe()}}catch{/* Session logout must remain available. */}};
function format(date){return new Intl.DateTimeFormat("tr-TR",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Istanbul"}).format(new Date(date))}
const fields="id,kind,title,body,route,target_id,available_at,read_at";
async function mark(id){let q=client.from("oht_notifications").update({read_at:new Date().toISOString()}).eq("user_id",userId).eq("audience",audience).is("read_at",null).lte("available_at",new Date().toISOString());if(id)q=q.eq("id",id);const {error}=await q;if(error)throw error}
async function openRecord(n){
 try{if(!n.read_at)await mark(n.id)}catch{setStatus("Bildirim okundu olarak işaretlenemedi.",true)}
 if(dialog.open)dialog.close();
 if(audience==="member"){if(n.route==="member-event")window.ohtMemberOpenEvent?.(n.target_id)}
 else if(n.route==="group-chat"){if(window.ohtChatOpenGroup)window.ohtChatOpenGroup();else $("panel-chat-button")?.click()}
 else if(n.route==="chat"){if(window.ohtChatOpenPeer)await window.ohtChatOpenPeer(n.target_id);else $("panel-chat-button")?.click()}
 else if(n.route.startsWith("corp-")){if(window.ohtCorpOpenRecord)await window.ohtCorpOpenRecord(n.route.slice(5),n.target_id);else $("corp-nav-"+n.route.slice(5))?.click()}
 else if(n.route==="event-checkin"){location.href="yonetim-etkinlik-katilim.html?event="+encodeURIComponent(n.target_id||"");return}
 else if(n.route==="work")$("panel-work-button")?.click();
 else $("panel-home-button")?.click();
 void refresh();
}
function render(count){badge.hidden=!count;badge.textContent=count>99?"99+":String(count||0);bell.setAttribute("aria-label",count?count+" okunmamış bildirim":"Bildirimler");readAll.disabled=!count;list.replaceChildren();if(!rows.length){list.append(make("p","Henüz bildirimin yok.","oht-notice-empty"));return}for(const n of rows){const b=button(null,()=>void openRecord(n),"oht-notice-item"+(n.read_at?"":" unread"));const line=make("div",null,"oht-notice-item-title");line.append(make("strong",n.title),make("small",format(n.available_at)));b.append(line,make("span",n.body));if(!n.read_at)b.setAttribute("aria-label","Okunmadı: "+n.title+" "+n.body);list.append(b)}}
async function refresh(){if(refreshing||!client)return;refreshing=true;try{const now=new Date().toISOString(),filter=q=>q.eq("user_id",userId).eq("audience",audience).lte("available_at",now);const [r,c]=await Promise.all([filter(client.from("oht_notifications").select(fields)).order("available_at",{ascending:false}).limit(75),filter(client.from("oht_notifications").select("id",{head:true,count:"exact"})).is("read_at",null)]);if(r.error||c.error)throw r.error||c.error;rows=r.data||[];render(c.count||0)}catch{if(dialog.open)setStatus("Bildirimler yüklenemedi. Yeniden dene.",true)}finally{refreshing=false}}
window.ohtNotificationsInit=async(db,type,id)=>{
 if(client)return;client=db;audience=type;userId=id;
 document.body.classList.add("oht-notice-"+type);
 const host=type==="board"?document.querySelector(".panel-header"):document.querySelector(".member-actions");if(!host)return;
 bell=button(null,async()=>{if(!dialog.open)dialog.showModal();setStatus("");void refresh();void pushState()},"oht-notice-bell");
 bell.setAttribute("aria-label","Bildirimler");bell.setAttribute("aria-haspopup","dialog");
 const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("width","23");icon.setAttribute("height","23");icon.setAttribute("aria-hidden","true");const path=document.createElementNS(icon.namespaceURI,"path");path.setAttribute("d","M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4");path.setAttribute("fill","none");path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","1.8");path.setAttribute("stroke-linecap","round");path.setAttribute("stroke-linejoin","round");icon.append(path);badge=make("b","","oht-notice-count");badge.hidden=true;bell.append(icon,badge);host.append(bell);
 dialog=make("dialog",null,"oht-notice-dialog");dialog.setAttribute("aria-labelledby","oht-notice-title");const header=make("div",null,"oht-notice-header"),title=make("h2","Bildirimler");title.id="oht-notice-title";const close=button("×",()=>dialog.close(),"oht-notice-close");close.setAttribute("aria-label","Kapat");header.append(title,close);readAll=button("Tümünü okundu işaretle",async()=>{try{await mark();void refresh();setStatus("")}catch{setStatus("İşlem tamamlanamadı.",true)}});readAll.disabled=true;
 pushButton=button("Telefon bildirimlerini aç",togglePush);status=make("p","","oht-notice-status");status.setAttribute("role","status");list=make("div",null,"oht-notice-list");list.append(make("p","Yükleniyor…","oht-notice-empty"));const actions=make("div",null,"oht-notice-actions");actions.append(readAll,pushButton);dialog.append(header,actions,status,list);document.body.append(dialog);dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
 if(supported())void reg().catch(()=>{});
 await refresh();refreshTimer=setInterval(()=>{if(!document.hidden)void refresh()},20000);window.addEventListener("focus",()=>void refresh());document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh()});
 const url=new URL(location.href),notice=url.searchParams.get("notification");if(notice&&/^[0-9a-f-]{36}$/i.test(notice)){url.searchParams.delete("notification");history.replaceState(null,"",url);const {data}=await client.from("oht_notifications").select(fields).eq("id",notice).eq("user_id",id).eq("audience",type).maybeSingle();if(data)await openRecord(data);else if(!dialog.open)dialog.showModal()}
};
})();