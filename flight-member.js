(()=>{"use strict";
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const btn=(label,cls,fn)=>{const b=el("button",cls,label);b.type="button";b.addEventListener("click",fn);return b};
const fmt=s=>{if(!s)return "";const raw=String(s);const d=new Date(raw.length===10?raw+"T12:00:00":raw);return Number.isNaN(d.getTime())?"":new Intl.DateTimeFormat("tr-TR",{day:"2-digit",month:"short",year:"numeric",timeZone:"Europe/Istanbul"}).format(d)};
const PAGE_SIZE=10;
let page=0;
window.ohtFlightPassportReset=()=>{page=0};
function eventItems(reservations,posts,stamps){
 const postMap=new Map(posts.map(p=>[p.id,p])),assetMap=new Map(stamps.map(s=>[s.event_id,s.asset_path])),seen=new Set();
 return reservations.filter(r=>r.attended===true&&r.post_id).map(r=>{
  const p=postMap.get(r.post_id)||r.oht_member_posts||{};
  return {id:r.post_id,title:p.title||r.event_title||"Doğrulanmış etkinlik",date:p.event_on||r.event_on||r.attended_at||"",asset:assetMap.get(r.post_id)||null};
 }).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id))).filter(e=>{if(seen.has(e.id))return false;seen.add(e.id);return true});
}
const initials=name=>String(name||"OHT").trim().split(/\s+/).slice(0,2).map(s=>s.charAt(0).toLocaleUpperCase("tr-TR")).join("");
const hash=s=>[...String(s)].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);
const assetRE=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$/i;
window.ohtFlightPassport=function(root,{profile,reservations,posts,attempts,stamps,client,claims=[],claimsLoaded=false,claimsError=false,onClaim,onRetry}){
 const entries=eventItems(reservations,posts,stamps),opened=new Set(claims.map(c=>typeof c==="string"?c:c.event_id)),pages=Math.max(1,Math.ceil(entries.length/PAGE_SIZE)),last=pages+1;
 const cardClaims=new Map(claims.filter(c=>c&&typeof c==="object").map(c=>[c.event_id,c.card_index]));for(const e of entries)e.cardIndex=cardClaims.get(e.id);
 const pending=()=>entries.filter(e=>!opened.has(e.id));const openedCount=()=>entries.filter(e=>opened.has(e.id)).length;
 page=Math.max(0,Math.min(page,last));
 const section=el("section","flight-passport"),top=el("div","fp-heading");
 top.append(el("h1",null,"Havacılık Pasaportum"));
 const summary=el("div","fp-summary"),summaryCount=el("span","fp-count",String(openedCount()));summary.append(summaryCount,el("span",null,"damga"));top.append(summary);
 const rail=el("div","fp-packet-rail no-print"),slotMap=new Map(),pageCounts=[],pageNotes=[];
 const book=el("div","fp-book");book.setAttribute("aria-label","Dijital havacılık pasaportu");
 const sheetList=[],assets=new Map(),openAssetImages=new Map();let assetLoad=Promise.resolve();
 const detail=el("dialog","fp-detail");detail.setAttribute("aria-labelledby","fp-detail-title");
 const closeDetail=()=>{if(detail.open)detail.close();else detail.hidden=true};
 const close=btn("×","fp-detail-close",closeDetail);close.setAttribute("aria-label","Damga detayını kapat");
 const detailBody=el("div","fp-detail-body");detail.append(close,detailBody);detail.addEventListener("click",ev=>{if(ev.target===detail)closeDetail()}); 
 function showDetail(event){detailBody.replaceChildren(el("h2",null,event.title));detailBody.firstChild.id="fp-detail-title";
  if(Number.isInteger(event.cardIndex)){const card=window.FX_CARD_ART?.(event.cardIndex);if(card){card.classList.add("fp-detail-collectible");detailBody.append(card,el("h3",null,window.FX_CARDS[event.cardIndex].name),el("p","fp-collectible-rarity",window.FX_RARITY(event.cardIndex)))}}
  if(event.asset&&assets.get(event.asset)){const img=el("img","fp-large-art");img.src=assets.get(event.asset);img.alt="";detailBody.append(img)}
  detailBody.append(el("p",null,fmt(event.date)||"Tarih eklenmemiş"),el("p","fp-detail-confirm","✓ Katılım doğrulandı"));
  if(typeof detail.showModal==="function"){if(!detail.open)detail.showModal()}else{detail.setAttribute("open","");detail.hidden=false}
 }
 const cover=el("article","fp-sheet fp-cover");
 const coverArt=el("img","fp-cover-art");coverArt.src="assets/flight-passport-cover.webp?v=20261227-01";coverArt.alt="FlightXeno Havacılık Pasaportu, bebe mavisi kapak ve altın globus amblemi";coverArt.decoding="async";coverArt.draggable=false;
 const open=btn("Pasaportu aç  →","fp-cover-open",()=>go(1));
 cover.append(coverArt,open);
 function appendPaperArt(sheet){const art=el("img","fp-paper-art");art.src="assets/flight-passport-paper.webp?v=20261227-01";art.alt="";art.setAttribute("aria-hidden","true");art.draggable=false;sheet.append(art)}
 book.append(cover);sheetList.push(cover);
 const identity=el("article","fp-sheet fp-paper fp-identity");appendPaperArt(identity);
 const idhead=el("div","fp-paper-heading");idhead.append(el("span",null,"FLIGHTOHT / ÜYE"),el("span","fp-paper-no","01"));
 identity.append(idhead,el("h2","fp-paper-title","Pasaport sahibi"),el("div","fp-ink-rule"));
 const idline=el("div","fp-identity-row"),avatar=el("div","fp-identity-avatar",initials(profile.full_name));avatar.setAttribute("aria-hidden","true");
 const fields=el("div","fp-identity-fields");fields.append(el("small",null,"AD SOYAD"),el("strong",null,profile.full_name||"OHT üyesi"));
 const identityRole=el("div","fp-id-role");identityRole.append(el("small",null,"ÜYELİK"),el("span",null,"Okan Havacılık Topluluğu"));fields.append(identityRole);idline.append(avatar,fields);identity.append(idline);
 if(profile.career_goal){const goal=el("div","fp-id-goal");goal.append(el("small",null,"KARİYER HEDEFİ"),el("p",null,profile.career_goal));identity.append(goal)}
 const stats=el("div","fp-identity-stats");
 for(const [n,l] of [[entries.length,"Onaylı katılım"],[attempts.length,"Çözülen alıştırma"]]){const x=el("div","fp-id-stat");x.append(el("strong",null,String(n)),el("span",null,l));stats.append(x)}
 identity.append(stats,el("p","fp-identity-note","Topluluk içi dijital katılım kaydıdır. Resmî pasaport veya sertifika değildir."));
 identity.append(btn("Damga sayfalarına geç  →","fp-paper-action",()=>go(2)));
 book.append(identity);sheetList.push(identity);
 function makeStamp(ev){
   const stamp=btn("","fp-stamp-slot fp-ink-stamp",()=>showDetail(ev));
   const code=hash(ev.id)%5;stamp.dataset.ink=String(code);stamp.classList.toggle("fp-round-stamp",code===1||code===3);
   stamp.setAttribute("aria-label",ev.title+", "+fmt(ev.date)+", onaylı katılım. Detayları aç.");
   const art=el("div","fp-stamp-art"),fallback=el("span","fp-stamp-icon","✈");fallback.setAttribute("aria-hidden","true");art.append(fallback);
   if(Number.isInteger(ev.cardIndex)&&window.FX_CARD_ART){art.replaceChildren(window.FX_CARD_ART(ev.cardIndex));stamp.classList.add("fp-collectible-stamp")}else if(ev.asset&&assetRE.test(ev.asset)){const img=el("img","fp-stamp-img");img.alt="";img.hidden=true;img.onload=()=>{img.hidden=false;fallback.hidden=true;stamp.classList.add("fp-custom-stamp")};img.onerror=()=>{img.hidden=true;fallback.hidden=false;stamp.classList.remove("fp-custom-stamp")};art.append(img);if(!openAssetImages.has(ev.asset))openAssetImages.set(ev.asset,[]);openAssetImages.get(ev.asset).push(img)}
   stamp.append(art,el("strong","fp-stamp-name",ev.title),el("span","fp-stamp-date",fmt(ev.date)||"Katılım doğrulandı"));

   if(ev.asset&&assets.has(ev.asset)){const image=openAssetImages.get(ev.asset)?.slice(-1)[0];if(image)image.src=assets.get(ev.asset)}
   return stamp;
 }
 function emptySlot(ev){const empty=el("div","fp-stamp-slot fp-empty-slot"+(ev?" fp-pending-slot":""));empty.setAttribute("aria-label",ev?"Açılmamış damga yeri":"Boş damga yeri");empty.append(el("span",null,"·"));return empty}
 for(let n=0;n<pages;n++){
  const sheet=el("article","fp-sheet fp-paper fp-stamp-page");appendPaperArt(sheet);
  const head=el("div","fp-paper-heading");head.append(el("span",null,"FLIGHTOHT / ETKİNLİKLER"),el("span","fp-paper-no",String(n+2).padStart(2,"0")));
  const slice=entries.slice(n*PAGE_SIZE,(n+1)*PAGE_SIZE);
  const titleRow=el("div","fp-stamp-title"),pageCount=el("span","fp-slot-count",slice.filter(e=>opened.has(e.id)&&claimsLoaded).length+" / 10");pageCounts.push(pageCount);titleRow.append(el("h2","fp-paper-title","Etkinlik damgaları"),pageCount);
  sheet.append(head,titleRow,el("div","fp-ink-rule"));
  const grid=el("div","fp-stamp-grid");grid.setAttribute("aria-label","On damga yeri");
  for(let i=0;i<PAGE_SIZE;i++){
   const ev=slice[i],stamp=ev&&claimsLoaded&&opened.has(ev.id)?makeStamp(ev):emptySlot(ev);
   if(ev)slotMap.set(ev.id,{node:stamp,page:n+2,index:n});
   grid.append(stamp)
  }
  const note=el("p","fp-page-note",entries.length?"Damgalar doğrulanmış katılımlardan gelir.":"İlk etkinliğine katıldığında damgan burada yerini alacak.");pageNotes.push(note);sheet.append(grid,note);
  book.append(sheet);sheetList.push(sheet)
 }
 const controls=el("div","fp-page-controls no-print"),prev=btn("‹","fp-page-arrow",()=>go(page-1)),next=btn("›","fp-page-arrow",()=>go(page+1)),position=el("span","fp-page-position");position.setAttribute("aria-live","polite");prev.setAttribute("aria-label","Önceki sayfa");next.setAttribute("aria-label","Sonraki sayfa");controls.append(prev,position,next);
 const tools=el("div","fp-book-tools no-print"),print=btn("Pasaportu yazdır","fp-print",()=>window.print());tools.append(print);
 function update(animate=0){
  for(let j=0;j<sheetList.length;j++){const sheet=sheetList[j];sheet.hidden=j!==page;sheet.classList.remove("fp-flip-next","fp-flip-prev");if(j===page&&animate)sheet.classList.add(animate>0?"fp-flip-next":"fp-flip-prev")}
  prev.disabled=page===0;next.disabled=page===last;
  position.textContent=page===0?"Kapak":page===1?"Üye bilgileri":"Damgalar · "+(page-1)+" / "+pages;
 }
 function go(n){const dest=Math.max(0,Math.min(last,n));if(dest===page)return;const dir=dest-page;page=dest;update(dir)}
 let touch=null;
 book.addEventListener("touchstart",e=>{if(e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null},{passive:true});
 book.addEventListener("touchend",e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y;touch=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)go(page+(dx<0?1:-1))},{passive:true});
 book.addEventListener("touchcancel",()=>{touch=null},{passive:true});
 book.tabIndex=0;book.addEventListener("keydown",e=>{if(e.target!==book)return;if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();go(page+(e.key==="ArrowRight"?1:-1))}});
 function updatePacketRail(){
  summaryCount.textContent=String(openedCount());rail.replaceChildren();
  if(!claimsLoaded){rail.hidden=!entries.length;if(entries.length){const status=el("p","fp-packet-status",claimsError?"Damga durumu yüklenemedi.":"Damgaların kontrol ediliyor…");rail.append(status);if(claimsError&&onRetry)rail.append(btn("Yenile","fp-packet-retry",onRetry))}return}
  const remaining=pending();rail.hidden=!remaining.length;if(!remaining.length||typeof window.ohtFlightOpenPacket!=="function")return;
  const trigger=btn("","fp-packet-trigger",async()=>{if(window.ohtFlightPassportIsOpening?.())return;const event=pending()[0];if(!event)return;trigger.disabled=true;try{await window.ohtFlightOpenPacket({event,claim:async id=>await onClaim?.(id),asset:async e=>{await assetLoad;return e.asset?assets.get(e.asset)||null:null},root,focusReturn:()=>{if(trigger.isConnected)trigger.focus()},prepareTarget:e=>{const slot=slotMap.get(e.id);if(!section.isConnected||!slot)return null;go(slot.page);return slot.node},land:e=>{
   if(!section.isConnected||opened.has(e.id))return;
   opened.add(e.id);const slot=slotMap.get(e.id);if(slot){const stamp=makeStamp(e);slot.node.replaceWith(stamp);slot.node=stamp;stamp.classList.add("fp-stamp-land");pageCounts[slot.index].textContent=entries.slice(slot.index*PAGE_SIZE,(slot.index+1)*PAGE_SIZE).filter(x=>opened.has(x.id)).length+" / 10";stamp.focus?.({preventScroll:true})}
   updatePacketRail();window.ohtFlightStampBadge?.(pending().length);
  }})}finally{if(trigger.isConnected)trigger.disabled=false}});
  trigger.setAttribute("aria-label",remaining.length+" yeni damgan var, paketi aç");
  if(window.ohtFlightPacketIcon)trigger.append(window.ohtFlightPacketIcon());
  const copy=el("span","fp-packet-copy");copy.append(el("strong",null,remaining.length===1?"Yeni damgan var!":remaining.length+" yeni damgan var!"),el("small",null,"Paketi aç"));trigger.append(copy,el("span","fp-packet-arrow","›"));rail.append(trigger)
 }
 section.append(top,rail,controls,book,tools,detail);root.append(section);update();updatePacketRail();
 const paths=[...new Set(entries.map(e=>e.asset).filter(a=>a&&assetRE.test(a)))];
 if(paths.length&&client?.storage)assetLoad=client.storage.from("oht-passport-stamps").createSignedUrls(paths,3600).then(({data,error})=>{if(error||!Array.isArray(data))return;for(const row of data){if(row.error||!row.signedUrl||!paths.includes(row.path))continue;assets.set(row.path,row.signedUrl);for(const img of openAssetImages.get(row.path)||[])if(img.isConnected)img.src=row.signedUrl}}).catch(()=>{});
};
window.ohtFlightMemberSetup=function(){
 const sidebar=document.getElementById("sidebar"),toggle=document.getElementById("member-menu"),dock=document.querySelector(".oht-app-bottom");
 if(!sidebar||!toggle||!dock)return;
 const dockMenu=dock.querySelector('[data-flight-nav="menu"]');if(!dockMenu)return;
 dockMenu.setAttribute("aria-controls","sidebar");
 const backdrop=el("div","fp-menu-backdrop");backdrop.hidden=true;
 const heading=sidebar.querySelector("h2");heading.textContent="Keşfet";heading.id="fp-menu-title";
 const close=btn("×","fp-menu-close",()=>{if(sidebar.classList.contains("expanded"))toggle.click()});close.setAttribute("aria-label","Menüyü kapat");
 const header=el("div","fp-menu-heading");heading.before(header);header.append(heading,close);
 document.body.append(backdrop);
 backdrop.addEventListener("click",()=>{if(sidebar.classList.contains("expanded"))toggle.click()});
 let wasOpen=false;
 function sync(){const open=sidebar.classList.contains("expanded");backdrop.hidden=!open;document.body.classList.toggle("fp-member-menu-open",open);if(open){sidebar.setAttribute("role","dialog");sidebar.setAttribute("aria-modal","true");sidebar.setAttribute("aria-labelledby",heading.id);if(!wasOpen)close.focus({preventScroll:true})}else{sidebar.removeAttribute("role");sidebar.removeAttribute("aria-modal");sidebar.removeAttribute("aria-labelledby");if(wasOpen&&dockMenu.getClientRects().length)dockMenu.focus({preventScroll:true})}wasOpen=open}
 new MutationObserver(sync).observe(sidebar,{attributes:true,attributeFilter:["class"]});sync();
 document.addEventListener("keydown",e=>{if(!wasOpen)return;if(e.key==="Escape"){e.preventDefault();toggle.click()}else if(e.key==="Tab"){const items=[...sidebar.querySelectorAll('button:not([hidden]):not(:disabled),a[href]')].filter(x=>x.getClientRects().length);if(!items.length)return;const a=items[0],b=items[items.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus()}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus()}}});
};
})();

