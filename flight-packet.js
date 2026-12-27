(()=>{"use strict";
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
let opening=false;
window.ohtFlightPassportIsOpening=()=>opening;
function foil(cls=""){
 const pack=make("div","fp-foil-packet "+cls);pack.setAttribute("aria-hidden","true");
 const seal=make("div","fp-foil-seal"),logo=make("span","fp-foil-plane","✈");seal.append(logo);
 const face=make("div","fp-foil-face");face.append(make("span","fp-foil-brand","FLIGHTOHT"),seal,make("span","fp-foil-title","PASAPORT"),make("span","fp-foil-caption","DAMGA PAKETİ"));
 const seam=make("i","fp-foil-seam"),shine=make("i","fp-foil-shine");pack.append(face,seam,shine);return pack;
}
window.ohtFlightPacketIcon=()=>foil("fp-foil-mini");
function textStamp(event,assetUrl){
 const card=make("div","fp-reveal-stamp");
 const artwork=make("div","fp-reveal-art");
 const fallback=make("span","fp-reveal-plane","✈");
 artwork.append(fallback);
 if(assetUrl){const image=make("img","fp-reveal-image");image.alt="";image.src=assetUrl;image.onload=()=>{fallback.hidden=true;image.hidden=false};image.onerror=()=>{image.hidden=true;fallback.hidden=false};image.hidden=true;artwork.append(image)}
 const name=make("strong","fp-reveal-name",event.title||"Etkinlik");
 const raw=String(event.date||"");let date="";if(raw){const d=new Date(raw.length===10?raw+"T12:00:00":raw);if(!Number.isNaN(d.getTime()))date=new Intl.DateTimeFormat("tr-TR",{day:"2-digit",month:"long",year:"numeric",timeZone:"Europe/Istanbul"}).format(d)}
 card.append(artwork,name,make("span","fp-reveal-date",date||"Katılım doğrulandı"));return card;
}
function closeDialog(dialog){if(typeof dialog.close==="function"&&dialog.open)dialog.close();else dialog.removeAttribute("open")}
function openDialog(dialog){if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","")}
window.ohtFlightOpenPacket=async function({event,claim,prepareTarget,land,asset,root,focusReturn}){
 if(opening)return false;opening=true;
 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
 const dialog=make("dialog","fp-pack-dialog");dialog.setAttribute("aria-label","Yeni pasaport damgası");
 const scene=make("section","fp-pack-scene"),title=make("h2","fp-pack-heading","Yeni damgan hazırlanıyor");
 const message=make("p","fp-pack-message","Paketi açıyoruz…");message.setAttribute("role","status");message.setAttribute("aria-live","polite");
 const stage=make("div","fp-pack-stage");stage.setAttribute("aria-hidden","true");
 const halo=make("div","fp-pack-halo");const sparks=make("div","fp-pack-sparks");
 for(let i=0;i<12;i++){const star=make("i","fp-pack-spark");star.style.setProperty("--i",String(i));sparks.append(star)}
 const packet=foil("fp-foil-large");const reveal=make("div","fp-pack-reveal");
 stage.append(halo,sparks,reveal,packet);
 const actions=make("div","fp-pack-actions");actions.hidden=true;
 const done=make("button","fp-pack-done","Kapat");done.type="button";done.onclick=()=>{closeDialog(dialog);dialog.remove();opening=false;focusReturn?.()};
 actions.append(done);
 scene.append(title,stage,message,actions);dialog.append(scene);document.body.append(dialog);
 dialog.addEventListener("cancel",e=>{e.preventDefault();if(!actions.hidden)done.click()});
 openDialog(dialog);
 let committed=false;
 try{
  await frame();scene.classList.add("fp-packet-opening");
  // Save first; the visual reveal never represents an unverified or unsaved award.
  const [[saved,assetUrl]]=await Promise.all([Promise.all([claim(event.id),Promise.race([Promise.resolve().then(()=>asset?.(event)).catch(()=>null),wait(1500).then(()=>null)])]),wait(reduced?0:900)]);
  if(!saved)throw new Error("claim");
  committed=true;const stamp=textStamp(event,assetUrl);reveal.append(stamp);
  title.textContent="Yeni damgan hazır!";message.textContent=event.title;
  scene.classList.add("fp-packet-revealed");
  await wait(reduced?0:1350);
  const source=stamp.getBoundingClientRect();let flying=null;
  if(!reduced&&source.width&&source.height){flying=stamp.cloneNode(true);flying.className+=" fp-flying-stamp";Object.assign(flying.style,{position:"fixed",left:source.left+"px",top:source.top+"px",width:source.width+"px",height:source.height+"px"});flying.setAttribute("aria-hidden","true");document.body.append(flying)}
  closeDialog(dialog);dialog.remove();
  // Open the exact passport page and fly into the reserved slot.
  const target=prepareTarget(event);
  if(target&&target.isConnected){target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});await frame()}
  if(flying&&target?.isConnected&&typeof flying.animate==="function"){
   const dest=target.getBoundingClientRect(),dx=dest.left+dest.width/2-(source.left+source.width/2),dy=dest.top+dest.height/2-(source.top+source.height/2);
   const scale=Math.min(dest.width/source.width,dest.height/source.height)*.88;
   try{await flying.animate([{transform:"translate(0,0) rotate(-5deg) scale(1)",opacity:1},{transform:"translate("+dx*.65+"px,"+dy*.55+"px) rotate(10deg) scale(.84)",opacity:1,offset:.6},{transform:"translate("+dx+"px,"+dy+"px) rotate(-2deg) scale("+Math.max(.1,scale)+")",opacity:.94}],{duration:reduced?0:730,easing:"cubic-bezier(.3,.6,.22,1)",fill:"forwards"}).finished}catch{}
  }
  flying?.remove();land(event);return true;
 }catch(e){
  if(committed){closeDialog(dialog);dialog.remove();try{prepareTarget(event);land(event)}catch{}return true}
  scene.classList.add("fp-packet-failed");title.textContent="Paket açılamadı";message.textContent="Damgan henüz kaydedilemedi. Bağlantını kontrol edip yeniden açmayı dene.";actions.hidden=false;done.focus();return false;
 }finally{if(committed||!dialog.isConnected)opening=false}
};
})();
