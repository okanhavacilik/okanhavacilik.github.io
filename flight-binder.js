(()=>{
"use strict";
const $=id=>document.getElementById(id);
const book=$("book"),cover=$("cover"),left=$("leftLeaf"),right=$("rightLeaf"),pack=$("packButton"),picker=$("testCard");
const narrow=matchMedia("(max-width:759px)"),reduce=matchMedia("(prefers-reduced-motion:reduce)");
const pause=ms=>new Promise(resolve=>setTimeout(resolve,reduce.matches?0:ms));
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e};
const CARD_COUNT=30,SLOTS=9,PAGES=Math.ceil(CARD_COUNT/SLOTS);
let open=false,moving=false,packBusy=false,page=0,slots=[],detailIndex=null,detailBack=false;
let targetSlot=-1;
function template(){
 const list=Array(CARD_COUNT).fill(null);
 // Example sample: no live claims are read or written by this design preview.
 [[1,5],[2,13],[4,26],[6,8],[8,28]].forEach(([slot,card])=>list[slot]=card);
 return list;
}
function notify(s){$("announce").textContent=s}
function firstEmpty(){return slots.findIndex(x=>x===null)}
function owned(){return slots.filter(x=>x!==null).length}
function setUI(){
 const n=owned();$("ownedCount").textContent=n;$("ownedProgress").style.width=(n/CARD_COUNT*100)+"%";
 $("openAlbum").hidden=open;$("openAlbum").disabled=moving||packBusy;
 $("pagination").hidden=!open;
 const size=narrow.matches?1:2;
 $("prev").disabled=moving||packBusy||page<=0;
 $("next").disabled=moving||packBusy||page+size>=PAGES;
 $("closeAlbum").disabled=moving||packBusy;
 $("pageStatus").textContent=size===1?"Föy "+(page+1)+" / "+PAGES:"Föy "+(page+1)+"–"+Math.min(PAGES,page+2)+" / "+PAGES;
 pack.disabled=moving||packBusy||firstEmpty()<0;
 pack.querySelector(".fxb-pack-copy strong").textContent=firstEmpty()<0?"Albüm tamamlandı":"Yeni kart paketin hazır";
 pack.querySelector(".fxb-pack-copy > span").textContent=firstEmpty()<0?"30 kart yuvası dolu":"Prism Pack · Aç ve albümüne yerleştir";
 picker.disabled=packBusy||moving||firstEmpty()<0;
 $("reset").disabled=moving||packBusy;
 cover.disabled=moving||packBusy;left.inert=!open||moving||narrow.matches;right.inert=!open||moving;
}
function renderLeaf(node,pageIndex){
 node.replaceChildren();
 for(let k=0;k<SLOTS;k++){
  const idx=pageIndex*SLOTS+k;
  const card=idx<CARD_COUNT?slots[idx]:null;
  const filled=Number.isInteger(card)&&window.FX_CARDS[card];
  const pocket=make(filled?"button":"div","fxb-pocket"+(filled?" is-filled":"")+(idx>=CARD_COUNT?" is-inactive":""));
  if(filled){pocket.type="button";pocket.setAttribute("aria-label",window.FX_CARDS[card].name+" kartını incele");pocket.addEventListener("click",()=>showDetail(card))}
  else pocket.setAttribute("aria-label",idx>=CARD_COUNT?"Kullanılmayan kart cebi":"Boş kart cebi");
  pocket.dataset.slot=String(idx);
  const area=make("span","fxb-card-area");
  if(filled)area.append(window.FX_CARD_ART(card));
  pocket.append(area);node.append(pocket);
 }
}
function normalizePage(p){
 p=Math.max(0,Math.min(PAGES-1,p));
 return narrow.matches?p:Math.floor(p/2)*2;
}
function renderPages(direction=0){
 page=normalizePage(page);
 renderLeaf(left,page);renderLeaf(right,narrow.matches?page:page+1);
 left.setAttribute("aria-hidden",narrow.matches?"true":"false");
 if(direction&&!reduce.matches){
  for(const node of narrow.matches?[right]:[left,right]){
   node.classList.remove("is-forward","is-backward");void node.offsetWidth;node.classList.add(direction>0?"is-forward":"is-backward");
  }
 }
 setUI();
}
async function openBinder(){
 if(open)return true;if(moving)return false;
 moving=true;book.classList.add("is-moving");book.style.setProperty("--tilt-x","0deg");book.style.setProperty("--tilt-y","0deg");setUI();
 book.classList.add("is-unzipping");
 await pause(775);
 renderPages();
 book.classList.add("is-open");
 cover.classList.add("is-flipped");
 await pause(1010);
 cover.classList.add("is-hidden");open=true;moving=false;book.classList.remove("is-moving");setUI();
 notify("Albüm açıldı. Kart yuvalarını inceleyebilirsin.");
 return true;
}
async function closeBinder(){
 if(!open||moving||packBusy)return;
 moving=true;setUI();
 cover.classList.remove("is-hidden");
 await frame();
 cover.classList.remove("is-flipped");book.classList.remove("is-open");
 await pause(1010);
 book.classList.remove("is-unzipping");open=false;moving=false;setUI();notify("Albüm kapandı.");
}
function go(p){if(moving||packBusy||!open)return;const n=normalizePage(p);if(n!==page){const d=n-page;page=n;renderPages(d)}}
function activeLeaf(p){return narrow.matches?right:p===page?left:right}
async function preparePocket(slot){
 const destination=Math.floor(slot/SLOTS);
 if(!open)await openBinder();
 if(narrow.matches?page!==destination:!(destination===page||destination===page+1)){
  const n=normalizePage(destination),d=n-page;page=n;renderPages(d);await pause(520);
 }
 const leaf=activeLeaf(destination),pocket=leaf.querySelector('[data-slot="'+slot+'"]'),target=pocket?.querySelector(".fxb-card-area");
 if(!target)return null;
 pocket.classList.add("is-target");target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});await frame();
 return target;
}
function land(slot,index){
 if(slots[slot]!==null)return;
 slots[slot]=index;renderPages();
 const leaf=activeLeaf(Math.floor(slot/SLOTS)),pocket=leaf.querySelector('[data-slot="'+slot+'"]');
 if(pocket){pocket.classList.add("is-landed");setTimeout(()=>pocket.classList.remove("is-landed"),800)}
 if(typeof navigator.vibrate==="function")try{navigator.vibrate(12)}catch{}
 notify(window.FX_CARDS[index].name+" kartı albüme yerleşti.");
 refreshPicker(index);
}
function refreshPicker(preferred){
 let chosen=Number.isInteger(preferred)?preferred:Number(picker.value);
 const inAlbum=new Set(slots.filter(x=>x!==null));
 picker.replaceChildren();
 for(let i=0;i<window.FX_CARDS.length;i++){
  const o=make("option",null, String(i+1).padStart(2,"0")+" · "+window.FX_CARDS[i].name+(inAlbum.has(i)?" ✓":""));o.value=String(i);picker.append(o);
 }
 if(inAlbum.has(chosen)||!Number.isInteger(chosen)||chosen<0||chosen>=CARD_COUNT)chosen=window.FX_CARDS.findIndex((_,i)=>!inAlbum.has(i));
 if(chosen<0)chosen=0;
 picker.value=String(chosen);setUI();
}
function showDetail(index){
 if(packBusy||moving)return;
 detailIndex=index;detailBack=false;
 const d=$("detail"),content=$("detailContent");content.replaceChildren();
 const art=window.FX_CARD_ART(index);art.classList.add("fxb-detail-art");art.id="detailArt";
 const title=make("h2","fxb-detail-title",window.FX_CARDS[index].name);title.id="detailTitle";
 const rarity=make("p","fxb-detail-rarity",String(index+1).padStart(2,"0")+"/30 · "+window.FX_RARITY(index));
 const flip=make("button","fxb-detail-flip","Arka yüzü çevir");flip.type="button";flip.onclick=()=>flipDetail(flip);
 content.append(art,title,rarity,flip);d.showModal();
}
async function flipDetail(btn){
 if(btn.disabled)return;
 const old=$("detailArt");btn.disabled=true;
 await old.animate?.([{transform:"rotateY(0deg)"},{transform:"rotateY(90deg)"}],{duration:reduce.matches?0:220,easing:"ease-in",fill:"forwards"}).finished.catch(()=>{});
 detailBack=!detailBack;
 let art;
 if(detailBack){
  art=make("span","fx-card-art fxb-detail-art");const im=make("img");im.alt="FlightXeno holografik kart arkası";const [x,y,w,h]=window.FX_ASSETS.cardBackRect;
  Object.assign(im.style,{width:100/w+"%",height:100/h+"%",left:-100*x/w+"%",top:-100*y/h+"%"});im.src=new URL(window.FX_ASSETS.cardBack,window.FX_ASSET_BASE).href;art.append(im);
 }else{art=window.FX_CARD_ART(detailIndex);art.classList.add("fxb-detail-art")}
 art.id="detailArt";old.replaceWith(art);
 await art.animate?.([{transform:"rotateY(-90deg)"},{transform:"rotateY(0deg)"}],{duration:reduce.matches?0:230,easing:"ease-out"}).finished.catch(()=>{});
 btn.textContent=detailBack?"Ön yüzü çevir":"Arka yüzü çevir";btn.disabled=false;
}
// The embedded production reveal already implements the approved 6.8s animation.
// This preview only returns a mock index to the same-origin frame.
async function openPack(){
 if(packBusy||moving||firstEmpty()<0)return;
 const idx=Number(picker.value),slot=firstEmpty();if(!Number.isInteger(idx)||!window.FX_CARDS[idx])return;
 if(!open)await openBinder();
 if(!open)return;
 packBusy=true;targetSlot=slot;setUI();
 const dialog=make("dialog","fxb-pack-dialog");dialog.setAttribute("aria-label","FlightXeno Prism Pack");
 const iframe=make("iframe","fxb-pack-frame");iframe.title="FlightXeno 3D kart paketi";iframe.src="flightxeno/binder-reveal.html?embedded=1&binder=1&v=20261229-01";
 const abort=make("button","fxb-host-close","×");abort.type="button";abort.setAttribute("aria-label","Paketi kapat");dialog.append(iframe,abort);document.body.append(dialog);
 let awarded=false,ending=false,waiting=false;
 const send=()=>iframe.contentWindow?.postMessage({source:"flightxeno-host",type:"claim-result",index:idx},location.origin);
 async function end(){
  if(ending||waiting)return;ending=true;window.removeEventListener("message",receive);
  let floating=null;
  try{
   if(awarded&&!reduce.matches){
    const r=iframe.getBoundingClientRect(),w=Math.min(r.width*.68,r.height*.37,290),h=w*88/63;
    floating=window.FX_CARD_ART(idx);floating.classList.add("fxb-card-flying");
    Object.assign(floating.style,{left:(r.left+r.width/2-w/2)+"px",top:(r.top+r.height*.43-h/2)+"px",width:w+"px",height:h+"px"});floating.setAttribute("aria-hidden","true");document.body.append(floating);
   }
   dialog.close();dialog.remove();
   if(awarded){
    const target=await preparePocket(slot);
    if(floating&&target&&floating.animate){
     const a=floating.getBoundingClientRect(),b=target.getBoundingClientRect(),dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2;
     const scale=Math.max(.04,Math.min(b.width/a.width,b.height/a.height));
     const transform=(x,y,s,r=0)=>"translate("+x+"px,"+y+"px) scale("+s+") rotate("+r+"deg)";
     const frames=[
      {transform:transform(0,0,1),offset:0,easing:"cubic-bezier(.22,.68,.2,1)"},
      {transform:transform(dx,dy-b.height*.68,scale*1.025,-3),offset:.64,easing:"cubic-bezier(.27,.04,.2,1)"},
      {transform:transform(dx,dy+2,scale,0),offset:.92,easing:"ease-out"},
      {transform:transform(dx,dy,scale,0),offset:1}
     ];
     try{await floating.animate(frames,{duration:890,fill:"forwards"}).finished}catch{}
    }
    land(slot,idx);
   }
  }finally{floating?.remove();if(dialog.isConnected)dialog.remove();targetSlot=-1;packBusy=false;setUI();if(!awarded)pack.focus()}
 }
 async function receive(e){
  if(ending||e.origin!==location.origin||e.source!==iframe.contentWindow||e.data?.source!=="flightxeno-reveal")return;
  if(e.data.type==="ready"){abort.hidden=true;return}
  if(e.data.type==="claim"){
   if(waiting)return;waiting=true;abort.disabled=true;
   await pause(125);awarded=true;send();waiting=false;abort.disabled=false;
  }else if(e.data.type==="finish"&&awarded)await end();
  else if(e.data.type==="close")await end();
  else if(e.data.type==="reload"&&!waiting){abort.hidden=false;iframe.src=iframe.src}
 }
 abort.onclick=end;dialog.addEventListener("cancel",e=>{e.preventDefault();end()});
 window.addEventListener("message",receive);
 dialog.showModal();
}
function reset(){
 if(packBusy||moving)return;
 slots=template();page=0;targetSlot=-1;renderPages();refreshPicker(0);notify("Örnek albüm sıfırlandı.");
}
$("openAlbum").onclick=openBinder;cover.onclick=openBinder;$("closeAlbum").onclick=closeBinder;
$("prev").onclick=()=>go(page-(narrow.matches?1:2));$("next").onclick=()=>go(page+(narrow.matches?1:2));
pack.onclick=openPack;$("reset").onclick=reset;
$("detail").querySelector(".fxb-detail-close").onclick=()=>$("detail").close();
$("detail").addEventListener("click",e=>{if(e.target===$("detail"))$("detail").close()});
narrow.addEventListener("change",()=>{if(!moving){page=normalizePage(page);renderPages()}});
let drag=null;
cover.addEventListener("pointermove",e=>{
 if(open||moving||packBusy||e.pointerType==="touch")return;
 const r=cover.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 book.style.setProperty("--tilt-x",(0.5-y)*7+"deg");book.style.setProperty("--tilt-y",(x-.5)*8+"deg");cover.style.setProperty("--shine-x",100*x+"%");cover.style.setProperty("--shine-y",100*y+"%");
});
cover.addEventListener("pointerleave",()=>{book.style.setProperty("--tilt-x","0deg");book.style.setProperty("--tilt-y","0deg")});
$("stage").addEventListener("touchstart",e=>{if(open&&!moving&&!packBusy)drag={x:e.changedTouches[0].clientX,y:e.changedTouches[0].clientY}},{passive:true});
$("stage").addEventListener("touchend",e=>{if(!drag)return;const x=e.changedTouches[0].clientX-drag.x,y=e.changedTouches[0].clientY-drag.y;drag=null;if(Math.abs(x)>60&&Math.abs(x)>Math.abs(y)*1.4)go(page+(x<0?1:-1)*(narrow.matches?1:2))},{passive:true});
reset();
})();
