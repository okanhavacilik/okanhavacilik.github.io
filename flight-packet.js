(()=>{"use strict";
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
let opening=false;
window.ohtFlightPassportIsOpening=()=>opening;
window.ohtFlightPacketIcon=()=>{
 const pack=make("span","fp-xeno-packet-icon");pack.setAttribute("aria-hidden","true");
 const img=make("img");img.src="flightxeno/pack-front.webp";img.alt="";img.draggable=false;pack.append(img);return pack
};
window.ohtFlightOpenPacket=function({event,claim,prepareTarget,land,root,focusReturn}){
 if(opening)return Promise.resolve(false);opening=true;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 const dialog=make("dialog","fp-pack-dialog fp-xeno-dialog");dialog.setAttribute("aria-label","FlightXeno Prism Pack");
 const iframe=make("iframe","fp-xeno-frame");iframe.title="FlightXeno 3D paket ve kart";iframe.src="flightxeno/index.html?embedded=1&v=20261229-01";iframe.allow="fullscreen";
 const abort=make("button","fp-xeno-host-close","×");abort.type="button";abort.setAttribute("aria-label","Paketi kapat");
 dialog.classList.add("fp-xeno-loading");dialog.append(iframe,abort);document.body.append(dialog);
 let pending=false,committed=false,finished=false,resolver;
 const completion=new Promise(resolve=>resolver=resolve);
 function send(index){iframe.contentWindow?.postMessage({source:"flightxeno-host",type:"claim-result",index},location.origin)}
 function close(){if(dialog.open&&dialog.close)dialog.close();dialog.remove()}
 async function finish(){
  if(finished||pending)return;
  finished=true;window.removeEventListener("message",receive);let floating=null;
  try{
   if(committed&&Number.isInteger(event.cardIndex)&&!reduced){
    const r=iframe.getBoundingClientRect(),w=Math.min(r.width*.61,240,r.height*.35),h=w*88/63;
    floating=window.FX_CARD_ART?.(event.cardIndex);
    if(floating){floating.classList.add("fp-flying-stamp","fp-xeno-flight");Object.assign(floating.style,{position:"fixed",left:(r.left+r.width/2-w/2)+"px",top:(r.top+r.height*.42-h/2)+"px",width:w+"px",height:h+"px"});floating.setAttribute("aria-hidden","true");document.body.append(floating)}
   }
   close();
   if(committed){
    const target=prepareTarget?.(event);
    if(target?.isConnected){target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});await frame()}
    if(floating&&target?.isConnected&&floating.animate){
     const from=floating.getBoundingClientRect(),to=target.getBoundingClientRect(),dx=to.left+to.width/2-from.left-from.width/2,dy=to.top+to.height/2-from.top-from.height/2,scale=Math.max(.08,Math.min(to.width/from.width,to.height/from.height)*.82);
     try{await floating.animate([{transform:"translate(0,0) scale(1)",opacity:1},{transform:"translate("+dx*.65+"px,"+dy*.55+"px) rotate(8deg) scale(.72)",opacity:1,offset:.6},{transform:"translate("+dx+"px,"+dy+"px) rotate(0) scale("+scale+")",opacity:.8}],{duration:730,easing:"cubic-bezier(.3,.6,.22,1)",fill:"forwards"}).finished}catch{}
    }
    land?.(event);
   }else focusReturn?.();
  }finally{floating?.remove();opening=false;resolver(committed)}
 }
 async function receive(e){
  if(e.origin!==location.origin||e.source!==iframe.contentWindow||e.data?.source!=="flightxeno-reveal"||finished)return;
  const type=e.data.type;
  if(type==="ready"){dialog.classList.remove("fp-xeno-loading");return}
  if(type==="claim"){
   if(pending)return;
   if(committed){send(event.cardIndex);return}
   pending=true;abort.disabled=true;
   try{
    const result=await claim(event.id);
    if(!result){send(null);return}
    committed=true;event.cardIndex=Number.isInteger(result.card_index)?result.card_index:null;
    if(event.cardIndex===null){pending=false;await finish();return}
    send(event.cardIndex)
   }catch{send(null)}finally{pending=false;abort.disabled=false}
  }else if(type==="finish"&&committed)await finish();
  else if(type==="close"&&!pending)await finish();
  else if(type==="reload"&&!pending){dialog.classList.add("fp-xeno-loading");iframe.src=iframe.src;}
 }
 abort.addEventListener("click",finish);
 dialog.addEventListener("cancel",e=>{e.preventDefault();if(!pending)finish()});
 window.addEventListener("message",receive);
 if(dialog.showModal)dialog.showModal();else dialog.setAttribute("open","");
 return completion
};
})();
