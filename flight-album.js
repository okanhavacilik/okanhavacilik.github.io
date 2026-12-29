(()=>{"use strict";
const CARD_COUNT=30,SLOTS=9,PAGES=Math.ceil(CARD_COUNT/SLOTS);
const valid=i=>Number.isInteger(i)&&i>=0&&i<CARD_COUNT;
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
let controller=null,remember={open:false,page:0};
window.ohtFlightAlbumDispose=()=>{
 if(controller){remember=controller.state();controller.dispose();controller=null;}
};
window.ohtFlightAlbumReset=()=>{window.ohtFlightAlbumDispose();remember={open:false,page:0}};
window.ohtFlightAlbumBusy=()=>!!controller?.busy();
// Existing claim identifiers remain authoritative; a physical album holds one pocket per
// design, and multiple awarded copies of the same design are retained in its detail.
function collectionState(claims,reservations,posts){
 const records=new Map(),counts=Array(CARD_COUNT).fill(0),events=new Map(),postMap=new Map((posts||[]).map(p=>[p.id,p]));
 for(const row of claims||[])if(row?.event_id)records.set(row.event_id,row);
 for(const row of records.values())if(valid(row.card_index))counts[row.card_index]++;
 for(const r of reservations||[])if(r?.attended===true&&r.post_id&&!events.has(r.post_id)){
  const p=postMap.get(r.post_id)||r.oht_member_posts||{};
  events.set(r.post_id,{id:r.post_id,date:p.event_on||r.event_on||r.attended_at||""});
 }
 const pending=[...events.values()].filter(e=>!records.has(e.id)).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.id).localeCompare(String(b.id)));
 return {records,counts,pending,legacy:[...records.values()].filter(r=>!valid(r.card_index)).length};
}
window.ohtFlightAlbum=function(root,{reservations=[],posts=[],claims=[],claimsLoaded=false,claimsError=false,onClaim,onRetry}){
 const tpl=document.getElementById("flightAlbumTemplate");
 if(!tpl||!window.FX_CARDS||window.FX_CARDS.length!==CARD_COUNT||!window.FX_CARD_ART){root.append(make("p","empty","Koleksiyon albümü yüklenemedi. Sayfayı yenile ve tekrar dene."));return}
 const frag=tpl.content.cloneNode(true);root.append(frag);
 const $=id=>root.querySelector("#"+id);
 const book=$("book"),cover=$("cover"),left=$("leftLeaf"),right=$("rightLeaf"),pack=$("packButton"),detail=$("detail");
 const narrow=matchMedia("(max-width:759px)"),reduce=matchMedia("(prefers-reduced-motion:reduce)");
 const abortScope=new AbortController();
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,reduce.matches?0:ms));
 const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 const data=collectionState(claims,reservations,posts),records=data.records,counts=data.counts;
 let pending=data.pending,legacy=data.legacy,open=claimsLoaded&&remember.open,page=remember.page,moving=false,packBusy=false,disposed=false,detailIndex=null,detailBack=false,liveDialog=null;
 const owned=()=>counts.filter(n=>n>0).length;
 function notify(s){if(!disposed)$("announce").textContent=s}
 function normalizePage(p){p=Math.max(0,Math.min(PAGES-1,p));return narrow.matches?p:Math.floor(p/2)*2}
 function setUI(){
  if(disposed)return;
  const n=owned(),remaining=pending.length,ready=claimsLoaded;
  $("ownedCount").textContent=ready?String(n):"—";
  $("ownedProgress").style.width=(ready?n/CARD_COUNT*100:0)+"%";
  $("openAlbum").hidden=open;$("openAlbum").disabled=moving||packBusy||!ready;cover.disabled=moving||packBusy||!ready;
  $("pagination").hidden=!open;const size=narrow.matches?1:2;
  $("prev").disabled=moving||packBusy||page<=0;$("next").disabled=moving||packBusy||page+size>=PAGES;$("closeAlbum").disabled=moving||packBusy;
  $("pageStatus").textContent=size===1?"Föy "+(page+1)+" / "+PAGES:"Föy "+(page+1)+"–"+Math.min(PAGES,page+2)+" / "+PAGES;
  left.inert=!open||moving||narrow.matches;right.inert=!open||moving;
  pack.hidden=!ready||remaining===0;pack.disabled=moving||packBusy||!ready||remaining===0;
  pack.querySelector(".fxb-pack-copy strong").textContent=remaining===1?"Yeni kart paketin hazır":remaining+" yeni kart paketin hazır";
  pack.querySelector(".fxb-pack-copy > span").textContent="Prism Pack · Aç ve albümüne yerleştir";
  $("albumRetry").hidden=ready||!claimsError;
  const status=$("albumStatus");status.hidden=ready&&remaining>0;
  status.textContent=!ready?(claimsError?"Koleksiyon yüklenemedi. Yeniden deneyebilirsin.":"Koleksiyonun yükleniyor…"):(n===CARD_COUNT?"30 kartın tamamı koleksiyonunda. Yeni paketler kazandığında yine açabilirsin.":"Açılmayı bekleyen paket yok. Doğrulanan katılımlarınla yeni paketler kazanabilirsin.");
  $("legacyNote").hidden=!ready||!legacy;$("legacyNote").textContent=legacy+" koleksiyon öncesi katılım kaydın Etkinlik Arşivim bölümünde korunuyor.";
 }
 function renderLeaf(node,p){
  node.replaceChildren();
  for(let k=0;k<SLOTS;k++){
   const idx=p*SLOTS+k,filled=valid(idx)&&counts[idx]>0;
   const pocket=make(filled?"button":"div","fxb-pocket"+(filled?" is-filled":"")+(idx>=CARD_COUNT?" is-inactive":""));
   if(filled){pocket.type="button";pocket.setAttribute("aria-label",window.FX_CARDS[idx].name+" kartını incele");pocket.onclick=()=>showDetail(idx)}
   else pocket.setAttribute("aria-label",idx>=CARD_COUNT?"Kullanılmayan kart cebi":"Boş kart cebi");
   pocket.dataset.slot=String(idx);
   const area=make("span","fxb-card-area");if(filled)area.append(window.FX_CARD_ART(idx));
   pocket.append(area);node.append(pocket);
  }
 }
 function renderPages(direction=0){
  if(disposed)return;
  page=normalizePage(page);renderLeaf(left,page);renderLeaf(right,narrow.matches?page:page+1);left.setAttribute("aria-hidden",narrow.matches?"true":"false");
  if(direction&&!reduce.matches)for(const node of narrow.matches?[right]:[left,right]){node.classList.remove("is-forward","is-backward");void node.offsetWidth;node.classList.add(direction>0?"is-forward":"is-backward")}
  setUI();
 }
 async function openBinder(){
  if(open)return true;if(moving||disposed||!claimsLoaded)return false;
  moving=true;book.classList.add("is-moving");book.style.setProperty("--tilt-x","0deg");book.style.setProperty("--tilt-y","0deg");setUI();book.classList.add("is-unzipping");
  await pause(775);if(disposed)return false;renderPages();book.classList.add("is-open");cover.classList.add("is-flipped");
  await pause(1010);if(disposed)return false;cover.classList.add("is-hidden");open=true;moving=false;book.classList.remove("is-moving");setUI();notify("Albüm açıldı.");return true;
 }
 async function closeBinder(){
  if(!open||moving||packBusy)return;moving=true;setUI();cover.classList.remove("is-hidden");await frame();if(disposed)return;cover.classList.remove("is-flipped");book.classList.remove("is-open");
  await pause(1010);if(disposed)return;book.classList.remove("is-unzipping");open=false;moving=false;setUI();notify("Albüm kapandı.");
 }
 function go(p){if(moving||packBusy||!open)return;const n=normalizePage(p);if(n!==page){const d=n-page;page=n;renderPages(d)}}
 function activeLeaf(p){return narrow.matches?right:p===page?left:right}
 async function preparePocket(index){
  const destination=Math.floor(index/SLOTS);if(!open&&!await openBinder())return null;
  if(narrow.matches?page!==destination:!(destination===page||destination===page+1)){
   const n=normalizePage(destination),d=n-page;page=n;renderPages(d);await pause(520);
  }
  if(disposed)return null;
  const leaf=activeLeaf(destination),pocket=leaf.querySelector('[data-slot="'+index+'"]'),target=pocket?.querySelector(".fxb-card-area");
  if(!target)return null;
  pocket.classList.add("is-target");target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});await frame();return target;
 }
 function addClaim(row){
  if(!row?.event_id)return false;
  pending=pending.filter(e=>e.id!==row.event_id);
  if(records.has(row.event_id))return false;
  records.set(row.event_id,row);
  if(valid(row.card_index))counts[row.card_index]++;else legacy++;
  window.ohtFlightStampBadge?.(pending.length);return true;
 }
 function land(row){
  if(!addClaim(row)||disposed)return;
  const index=row.card_index;renderPages();
  if(valid(index)){
   const leaf=activeLeaf(Math.floor(index/SLOTS)),pocket=leaf.querySelector('[data-slot="'+index+'"]');
   if(pocket){pocket.classList.add("is-landed");setTimeout(()=>pocket.classList.remove("is-landed"),800)}
   if(typeof navigator.vibrate==="function")try{navigator.vibrate(12)}catch{}
   notify(window.FX_CARDS[index].name+" albüme yerleşti."+ (counts[index]>1?" "+counts[index]+" kopyan var.":""));
  }
  setUI();
 }
 function showDetail(index){
  if(packBusy||moving||!counts[index])return;
  detailIndex=index;detailBack=false;const content=$("detailContent");content.replaceChildren();
  const art=window.FX_CARD_ART(index);art.classList.add("fxb-detail-art");art.id="detailArt";
  const title=make("h2","fxb-detail-title",window.FX_CARDS[index].name);title.id="detailTitle";
  const rarity=make("p","fxb-detail-rarity",String(index+1).padStart(2,"0")+"/30 · "+window.FX_RARITY(index)+" · "+counts[index]+" adet");
  const flip=make("button","fxb-detail-flip","Arka yüzü çevir");flip.type="button";flip.onclick=()=>flipDetail(flip);
  content.append(art,title,rarity,flip);detail.showModal();
 }
 async function flipDetail(btn){
  if(btn.disabled)return;const old=$("detailArt");if(!old)return;btn.disabled=true;
  if(old.animate)await old.animate([{transform:"rotateY(0deg)"},{transform:"rotateY(90deg)"}],{duration:reduce.matches?0:220,easing:"ease-in",fill:"forwards"}).finished.catch(()=>{});
  if(disposed)return;detailBack=!detailBack;let art;
  if(detailBack){
   art=make("span","fx-card-art fxb-detail-art");const im=make("img");im.alt="FlightXeno holografik kart arkası";const [x,y,w,h]=window.FX_ASSETS.cardBackRect;
   Object.assign(im.style,{width:100/w+"%",height:100/h+"%",left:-100*x/w+"%",top:-100*y/h+"%"});im.src=new URL(window.FX_ASSETS.cardBack,window.FX_ASSET_BASE).href;art.append(im);
  }else{art=window.FX_CARD_ART(detailIndex);art.classList.add("fxb-detail-art")}
  art.id="detailArt";old.replaceWith(art);
  if(art.animate)await art.animate([{transform:"rotateY(-90deg)"},{transform:"rotateY(0deg)"}],{duration:reduce.matches?0:230,easing:"ease-out",fill:"both"}).finished.catch(()=>{});
  btn.textContent=detailBack?"Ön yüzü çevir":"Arka yüzü çevir";btn.disabled=false;
 }
 async function openPack(){
  if(packBusy||moving||!claimsLoaded||!pending.length||disposed)return;
  const event=pending[0];if(!open&&!await openBinder())return;
  if(disposed)return;packBusy=true;setUI();
  const dialog=make("dialog","fxb-pack-dialog");dialog.setAttribute("aria-label","FlightXeno Prism Pack");
  const iframe=make("iframe","fxb-pack-frame");iframe.title="FlightXeno 3D kart paketi";iframe.src="flightxeno/binder-reveal.html?embedded=1&binder=1&v=20261229-02";
  const closeBtn=make("button","fxb-host-close","×");closeBtn.type="button";closeBtn.setAttribute("aria-label","Paketi kapat");dialog.append(iframe,closeBtn);document.body.append(dialog);
  let awarded=null,ending=false,waiting=false;
  const send=index=>iframe.contentWindow?.postMessage({source:"flightxeno-host",type:"claim-result",index},location.origin);
  function detach(){window.removeEventListener("message",receive);if(dialog.open)dialog.close();dialog.remove();liveDialog=null}
  async function end(){
   if(ending||waiting)return;ending=true;window.removeEventListener("message",receive);let floating=null;
   try{
    const index=awarded?.card_index,committed=awarded&&valid(index);
    if(committed&&!reduce.matches&&!disposed){
     const r=iframe.getBoundingClientRect(),w=Math.min(r.width*.68,r.height*.37,290),h=w*88/63;
     floating=window.FX_CARD_ART(index);floating.classList.add("fxb-card-flying");Object.assign(floating.style,{left:(r.left+r.width/2-w/2)+"px",top:(r.top+r.height*.43-h/2)+"px",width:w+"px",height:h+"px"});floating.setAttribute("aria-hidden","true");document.body.append(floating);
    }
    detach();
    if(awarded&&!disposed){
     if(committed){
      const target=await preparePocket(index);
      if(floating&&target&&floating.animate&&!disposed){
       const a=floating.getBoundingClientRect(),b=target.getBoundingClientRect(),dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2,scale=Math.max(.04,Math.min(b.width/a.width,b.height/a.height));
       const transform=(x,y,s,r=0)=>"translate("+x+"px,"+y+"px) scale("+s+") rotate("+r+"deg)";
       const frames=[{transform:transform(0,0,1),offset:0,easing:"cubic-bezier(.22,.68,.2,1)"},{transform:transform(dx,dy-b.height*.68,scale*1.025,-3),offset:.64,easing:"cubic-bezier(.27,.04,.2,1)"},{transform:transform(dx,dy+2,scale,0),offset:.92,easing:"ease-out"},{transform:transform(dx,dy,scale),offset:1}];
       try{await floating.animate(frames,{duration:890,fill:"forwards"}).finished}catch{}
      }
     }
     if(!disposed)land(awarded);
    }
   }finally{floating?.remove();if(dialog.isConnected)detach();packBusy=false;setUI();if(!awarded&&!disposed)pack.focus();if(!disposed)onRetry?.()}
  }
  async function receive(e){
   if(disposed||ending||e.origin!==location.origin||e.source!==iframe.contentWindow||e.data?.source!=="flightxeno-reveal")return;
   if(e.data.type==="ready"){closeBtn.hidden=true;return}
   if(e.data.type==="claim"){
    if(waiting)return;if(awarded){send(valid(awarded.card_index)?awarded.card_index:null);return}
    waiting=true;closeBtn.disabled=true;
    try{
     const row=await onClaim?.(event.id);
     if(!row||row.event_id!==event.id){send(null);return}
     awarded=row;
     if(!valid(row.card_index)){waiting=false;await end();return}
     if(!disposed)send(row.card_index);
    }catch{if(!disposed)send(null)}finally{waiting=false;closeBtn.disabled=false}
   }else if(e.data.type==="finish"&&awarded)await end();
   else if(e.data.type==="close"&&!waiting)await end();
   else if(e.data.type==="reload"&&!waiting){closeBtn.hidden=false;iframe.src=iframe.src}
  }
  closeBtn.onclick=end;dialog.addEventListener("cancel",e=>{e.preventDefault();if(!waiting)end()});window.addEventListener("message",receive);
  liveDialog={detach};
  dialog.showModal();
 }
 $("openAlbum").onclick=openBinder;cover.onclick=openBinder;$("closeAlbum").onclick=closeBinder;
 $("prev").onclick=()=>go(page-(narrow.matches?1:2));$("next").onclick=()=>go(page+(narrow.matches?1:2));pack.onclick=openPack;
 $("albumRetry").onclick=()=>onRetry?.();
 detail.querySelector(".fxb-detail-close").onclick=()=>detail.close();detail.addEventListener("click",e=>{if(e.target===detail)detail.close()});
 narrow.addEventListener("change",()=>{if(!moving&&!disposed){page=normalizePage(page);renderPages()}},{signal:abortScope.signal});
 let drag=null;
 cover.addEventListener("pointermove",e=>{if(open||moving||packBusy||e.pointerType==="touch")return;const r=cover.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;book.style.setProperty("--tilt-x",(.5-y)*7+"deg");book.style.setProperty("--tilt-y",(x-.5)*8+"deg");cover.style.setProperty("--shine-x",100*x+"%");cover.style.setProperty("--shine-y",100*y+"%")});
 cover.addEventListener("pointerleave",()=>{book.style.setProperty("--tilt-x","0deg");book.style.setProperty("--tilt-y","0deg")});
 $("stage").addEventListener("touchstart",e=>{if(open&&!moving&&!packBusy)drag={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY}},{passive:true});
 $("stage").addEventListener("touchend",e=>{if(!drag)return;const x=e.changedTouches[0].clientX-drag.x,y=e.changedTouches[0].clientY-drag.y;drag=null;if(Math.abs(x)>60&&Math.abs(x)>Math.abs(y)*1.4)go(page+(x<0?1:-1)*(narrow.matches?1:2))},{passive:true});
 controller={state:()=>({open,page}),busy:()=>moving||packBusy||detail.open,dispose:()=>{disposed=true;abortScope.abort();if(detail.open)detail.close();liveDialog?.detach()}};
 if(open){book.classList.add("is-open","is-unzipping");cover.classList.add("is-flipped","is-hidden")}
 renderPages();
};
// Export only in a Node test sandbox, never as a browser reward bypass.
if(typeof module==="object"&&module.exports)module.exports={collectionState,valid};
})();
