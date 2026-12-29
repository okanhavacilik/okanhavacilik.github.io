(()=>{
'use strict';
const embedded=window.parent!==window && new URLSearchParams(location.search).get('embedded')==='1';
if(embedded)document.documentElement.classList.add('fx-embedded');
const send=(type,extra={})=>{if(embedded)parent.postMessage({source:'flightxeno-reveal',type,...extra},location.origin)};
let awaiting=false,awarded=false;
const cards=window.FX_CARDS,assets=window.FX_ASSETS, {clamp,smooth,normalize,cross,dot,axisQ,qm,mat,slerp}=window.FX_MATH;
const el=id=>document.getElementById(id),canvas=el('gl'),stage=el('stage'),fallback=el('fallback-scene'),btn=el('open'),reset=el('reset'),replay=el('replay'),flip=el('flip'),title=el('title'),desc=el('desc'),hint=el('hint'),halo=el('halo'),live=el('live'),mode=el('mode'),progress=el('progress'),stageMessage=el('stage-message'),axes=[...document.querySelectorAll('[data-axis]')];
const original=qm(axisQ([0,1,0],-.18),axisQ([0,0,1],-.11)),identity=[0,0,0,1];
const fx=window.FX_REVEAL_FX(stage,el('fx-back'),el('fx-front'));
let q=original.slice(),target=null,returnFrom=q.slice(),state='closed',openingAt=null,lastFrame=0,index=-1,generation=0,cardReady=false,baseReady=false,renderer,loadError=false;
let tested=new Set();try{if(embedded)throw 0;const saved=JSON.parse(localStorage.getItem('flightxeno.tested.v1')||'[]');if(Array.isArray(saved))tested=new Set(saved.filter(n=>Number.isInteger(n)&&n>=0&&n<30))}catch{}
const cache=new Map();
function loadImage(url){if(cache.has(url))return cache.get(url);const promise=new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>{cache.delete(url);reject(new Error('Görsel yüklenemedi: '+url))};im.src=url});cache.set(url,promise);return promise}
function number(i){return String(i+1).padStart(2,'0')}
function refreshProgress(){progress.textContent=tested.size+' / 30';progress.title='Test edilen benzersiz kart sayısı';for(const op of el('choices').children){const n=Number(op.value);op.textContent=number(n)+' · '+cards[n].name+(tested.has(n)?' ✓':'')}}
cards.forEach((c,i)=>{let o=document.createElement('option');o.value=String(i);o.textContent=number(i)+' · '+c.name;el('choices').append(o)});refreshProgress();
function record(){if(embedded)return;tested.add(index);try{localStorage.setItem('flightxeno.tested.v1',JSON.stringify([...tested]))}catch{}refreshProgress()}
function nextIndex(value=mode.value){if(value!=='sequence'&&value!=='random')return Number(value);const untested=cards.map((_,i)=>i).filter(i=>!tested.has(i));if(value==='random'){const choices=untested.length?untested:cards.map((_,i)=>i).filter(i=>i!==index);return choices[Math.floor(Math.random()*choices.length)]??0}return untested[0]??((index+1)%30)}
function handleReady(){if(state!=='closed')return;const ready=(embedded&&!awarded?true:cardReady)&&baseReady;btn.disabled=awaiting||(!ready&&!loadError);btn.textContent=awaiting?'Paket hazırlanıyor…':loadError?'Yeniden dene':ready?'Paketi aç':'Hazırlanıyor…';stageMessage.hidden=ready||loadError;stageMessage.textContent='Paket hazırlanıyor…';if(loadError){stageMessage.hidden=false;stageMessage.textContent='Görseller yüklenemedi. Yeniden deneyebilirsin.'}}
async function choose(i){index=i;cardReady=false;loadError=false;const ticket=++generation;handleReady();try{const image=await loadImage(cards[i].file);if(ticket!==generation)return;renderer.setCard(image,cards[i].rect);cardReady=true;handleReady()}catch(e){if(ticket===generation){console.error(e);loadError=true;handleReady()}}}
function setUI(s){state=s;stage.classList.toggle('is-opening',s==='opening');mode.disabled=s==='opening';axes.forEach(b=>b.disabled=s==='opening');reset.disabled=s==='opening';replay.hidden=embedded||s!=='opened';flip.hidden=s!=='opened';if(s==='closed'){title.textContent='Prism Pack';desc.textContent='Yeni koleksiyon kartın seni bekliyor.';hint.textContent='Sürükle · İki parmakla çevir · Pakete dokun';handleReady()}else if(s==='opening'){title.textContent='Paket açılıyor…';desc.textContent='';btn.textContent='Açılıyor…';btn.disabled=true;hint.textContent='';stageMessage.hidden=true;live.textContent='Prism Pack açılıyor.'}else{title.textContent=cards[index].name;desc.textContent=number(index)+' / 30 · '+window.FX_RARITY(index);btn.textContent=embedded?'Albüme yerleştir':'Sonraki paket';btn.disabled=false;hint.textContent='Kartı sürükleyerek her yönden incele';stageMessage.hidden=true;live.textContent=cards[index].name+' kartı açıldı.';record();send('revealed')}}
function open(){if(state!=='closed'||!baseReady||awaiting)return;if(embedded&&!awarded){awaiting=true;btn.disabled=true;btn.textContent='Paket hazırlanıyor…';reset.disabled=true;send('claim');return}if(!cardReady)return;returnFrom=q.slice();openingAt=performance.now();target=null;setUI('opening')}
function restart(){openingAt=null;target=null;q=original.slice();halo.style.opacity='0';fx.clear();setUI('closed')}
function next(){let m=mode.value;restart();if(m!=='sequence'&&m!=='random'){let i=(index+1)%cards.length;mode.value=String(i);choose(i)}else choose(nextIndex(m))}
function replayCurrent(){restart();open()}
btn.addEventListener('click',()=>{if(state==='opened'){if(embedded)send('finish');else next()}else if(loadError){if(!baseReady){if(embedded)send('reload');else location.reload()}else if(embedded&&!awarded){loadError=false;open()}else if(embedded){choose(index).then(()=>{if(cardReady)open()})}else choose(index)}else open()});reset.addEventListener('click',()=>embedded?send('close'):restart());
if(embedded){
 send('ready');
 reset.textContent='Kapat';reset.setAttribute('aria-label','Paketi kapat');
 window.addEventListener('message',async e=>{
  if(e.origin!==location.origin||e.source!==parent||e.data?.source!=='flightxeno-host'||e.data.type!=='claim-result')return;
  if(!awaiting)return;
  if(!Number.isInteger(e.data.index)||e.data.index<0||e.data.index>=cards.length){awaiting=false;reset.disabled=false;handleReady();stageMessage.hidden=false;stageMessage.textContent='Paket kaydedilemedi. Yeniden deneyebilirsin.';return}
  awarded=true;await choose(e.data.index);awaiting=false;reset.disabled=false;handleReady();if(cardReady)open();
 });
}replay.addEventListener('click',replayCurrent);mode.addEventListener('change',()=>{restart();choose(nextIndex())});
axes.forEach(b=>b.addEventListener('click',()=>{if(state==='opening')return;const a={x:[1,0,0],y:[0,1,0],z:[0,0,1]}[b.dataset.axis];target=qm(axisQ(a,Math.PI/6),target||q)}));flip.addEventListener('click',()=>{if(state==='opened')target=qm(axisQ([0,1,0],Math.PI),target||q)});
const DURATION=6.80;
function ease(t){
 const pull=smooth(.84,2.16,t),open=smooth(.91,2.30,t);
 const capRelease=smooth(2.04,3.10,t),drop=smooth(2.60,4.27,t);
 const rise=smooth(2.19,3.85,t),hover=smooth(3.58,4.28,t)*(1-smooth(4.81,5.55,t));
 const reveal=smooth(4.68,5.94,t);
 const settle=smooth(5.94,6.65,t);
 const hero=.045*Math.sin(Math.PI*reveal);
 const press=smooth(.38,.91,t)*(1-smooth(1.04,1.77,t));
 const presence=smooth(0,.65,t)*(1-smooth(6.22,DURATION,t));
 return {o:open,pull,capGone:capRelease,vanish:drop,lift:rise,show:smooth(1.95,2.18,t),
 cardAngle:Math.PI*(1-reveal),
 cardY:-.39+.76*rise-.37*smooth(3.92,4.63,t)+.022*Math.sin((t-3.6)*3.9)*hover,
 cardZ:-.19+.09*rise+.23*reveal+hero,
 cardScale:.88+.21*smooth(2.85,4.56,t)+.15*reveal-.025*settle,
 packScale:1+.044*smooth(0,.78,t)-.035*press-.08*drop,
 packY:-3.65*drop,
 capY:.22*capRelease+.15*Math.sin(Math.PI*capRelease),
 capX:2.65*capRelease,
 capZ:.55*capRelease,
 capAngle:-1.48*capRelease,
 scene:presence,light:smooth(.2,1.25,t)*(1-smooth(1.58,2.35,t)),
 sweep:smooth(4.96,6.40,t),reveal,settle,
 };
}
function createGL(){
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,failIfMajorPerformanceCaveat:false});if(!gl)throw Error('WebGL unavailable');
const {VS,FS,geometry}=window.FX_GL_DATA;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const loc={};['aPos','aNormal','aUv'].forEach(n=>loc[n]=gl.getAttribLocation(program,n));['uRot','uProj','uOpen','uTear','uPart','uClock','uCardAngle','uCardY','uCardScale','uCardZ','uPackScale','uPackY','uCapY','uCapX','uCapAngle','uCapZ','uFront','uBack','uCardFront','uCardBack','uFade','uCardRect','uCardBackRect','uScene','uLight','uSweep','uCardKey'].forEach(n=>loc[n]=gl.getUniformLocation(program,n));
const {body,cap,card,texture}=geometry(gl),uploadFront=texture(0),uploadBack=texture(1),fcard=texture(2),bcard=texture(3);
['uFront','uBack','uCardFront','uCardBack'].forEach((n,i)=>gl.uniform1i(loc[n],i));gl.uniform4fv(loc.uCardRect,new Float32Array([0,0,1,1]));gl.uniform4fv(loc.uCardBackRect,new Float32Array(assets.cardBackRect));gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
function resize(){const d=Math.min(window.devicePixelRatio||1,2),r=stage.getBoundingClientRect(),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h)}
const observer=new ResizeObserver(resize);observer.observe(stage);resize();
function proj(){let aspect=canvas.width/canvas.height,f=1/Math.tan(.69/2);if(aspect<.68)f*=aspect/.68;const n=.1,F=30;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(F+n)/(n-F),-1,0,0,2*F*n/(n-F),0])}
const u=(name,v)=>gl.uniform1f(loc[name],v);
function draw(mesh,part,fade=1){if(fade<=.008)return;u('uPart',part);u('uFade',fade);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);for(const [n,size,off] of [['aPos',3,0],['aNormal',3,12],['aUv',2,24]]){gl.enableVertexAttribArray(loc[n]);gl.vertexAttribPointer(loc[n],size,gl.FLOAT,false,32,off)}gl.drawArrays(gl.TRIANGLES,0,mesh.count)}
return {kind:'webgl',async init(){const [a,b,c]=await Promise.all([loadImage(assets.packFront),loadImage(assets.packBack),loadImage(assets.cardBack)]);uploadFront(a);uploadBack(b);bcard(c)},setCard(image,rect){fcard(image);gl.uniform4fv(loc.uCardRect,new Float32Array(rect))},render(now,t,rot){const e=ease(t);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix3fv(loc.uRot,false,mat(rot));gl.uniformMatrix4fv(loc.uProj,false,proj());u('uClock',now/1000);u('uOpen',e.o);u('uTear',e.pull);u('uScene',e.scene);u('uLight',e.light);u('uSweep',e.sweep);u('uCardKey',1-.29*smooth(2.2,3.0,t)*(1-smooth(4.2,5.58,t)));u('uPackScale',e.packScale);u('uPackY',e.packY);u('uCapY',e.capY);u('uCapX',e.capX);u('uCapZ',e.capZ);u('uCapAngle',e.capAngle);u('uCardAngle',e.cardAngle);u('uCardY',e.cardY);u('uCardZ',e.cardZ);u('uCardScale',e.cardScale);if(baseReady){if(openingAt!==null&&e.show>.01&&cardReady)draw(card,2,1);if(e.capGone<.999)draw(cap,1,1);if(e.vanish<.999)draw(body,0,1)}}}
}
function createCSS(){
canvas.hidden=true;fallback.hidden=false;fallback.tabIndex=0;fallback.setAttribute('aria-label','Holografik paket ve kart. Döndürmek için sürükleyin.');
fallback.innerHTML='<div class="fallback-root"><div class="fallback-card" hidden><div class="card-face card-front"><img alt=""></div><div class="card-face card-back"><img alt=""></div></div><div class="fallback-pack"><div class="pack-piece pack-full"><div class="pack-side"></div><div class="pack-side rear"></div></div><div class="pack-piece pack-body"><div class="pack-side"></div><div class="pack-side rear"></div></div><div class="pack-piece pack-cap"><div class="pack-side"></div><div class="pack-side rear"></div></div></div></div>';
const root=fallback.querySelector('.fallback-root'),pack=fallback.querySelector('.fallback-pack'),cap=fallback.querySelector('.pack-cap'),body=fallback.querySelector('.pack-body'),full=fallback.querySelector('.pack-full'),card=fallback.querySelector('.fallback-card'),front=card.querySelector('.card-front img'),back=card.querySelector('.card-back img');
function setFace(el,image,r){el.src=image.src;el.style.width=100/r[2]+'%';el.style.height=100/r[3]+'%';el.style.left=-100*r[0]/r[2]+'%';el.style.top=-100*r[1]/r[3]+'%'}
function packTexture(image,quad){const src=document.createElement('canvas'),out=document.createElement('canvas');src.width=image.naturalWidth;src.height=image.naturalHeight;const sc=src.getContext('2d',{willReadFrequently:true});sc.drawImage(image,0,0);const input=sc.getImageData(0,0,src.width,src.height).data;out.width=460;out.height=728;const oc=out.getContext('2d'),pixels=oc.createImageData(out.width,out.height),w=src.width,h=src.height;for(let y=0;y<out.height;y++){const v=y/(out.height-1);for(let x=0;x<out.width;x++){const u=x/(out.width-1);let sx=((quad[0][0]*(1-u)+quad[1][0]*u)*(1-v)+(quad[2][0]*(1-u)+quad[3][0]*u)*v)*(w-1),sy=((quad[0][1]*(1-u)+quad[1][1]*u)*(1-v)+(quad[2][1]*(1-u)+quad[3][1]*u)*v)*(h-1);const x0=Math.floor(sx),y0=Math.floor(sy),i=(y*out.width+x)*4,fx=sx-x0,fy=sy-y0;for(let k=0;k<3;k++){let a=(y0*w+x0)*4+k,b=(y0*w+Math.min(x0+1,w-1))*4+k,c=(Math.min(y0+1,h-1)*w+x0)*4+k,d=(Math.min(y0+1,h-1)*w+Math.min(x0+1,w-1))*4+k;pixels.data[i+k]=(input[a]*(1-fx)+input[b]*fx)*(1-fy)+(input[c]*(1-fx)+input[d]*fx)*fy;}pixels.data[i+3]=255;}}oc.putImageData(pixels,0,0);return out.toDataURL('image/png')}

function matrix(rot){const m=mat(rot);return 'matrix3d('+[m[0],-m[1],m[2],0,-m[3],m[4],-m[5],0,m[6],-m[7],m[8],0,0,0,0,1].join(',')+')'}
return {kind:'css',async init(){const [a,b,c]=await Promise.all([loadImage(assets.packFront),loadImage(assets.packBack),loadImage(assets.cardBack)]);const face=packTexture(a,[[.208,.077],[.914,.017],[.051,.872],[.789,.930]]),rear=packTexture(b,[[.052,.013],[.948,.013],[.052,.985],[.948,.985]]);for(const side of pack.querySelectorAll('.pack-side'))side.style.backgroundImage='url("'+(side.classList.contains('rear')?rear:face)+'")';setFace(back,c,assets.cardBackRect)},setCard(image,rect){setFace(front,image,rect)},render(now,t,rot){const e=ease(t),height=stage.clientHeight;root.style.transform=matrix(rot);pack.hidden=e.vanish>.999;full.hidden=t>=.91;body.hidden=t<.91;pack.style.transform='translateY('+(-e.packY*height*.27)+'px) scale('+e.packScale+')';cap.hidden=t<.91||e.capGone>.999;cap.style.transformOrigin='92% 13.8%';cap.style.setProperty('--tear',e.pull);cap.style.transform='translate3d('+(e.capX*height*.27)+'px,'+(-e.capY*height*.27)+'px,'+(e.capZ*height*.17)+'px) rotateZ('+(-e.capAngle+.20*e.pull*(1-e.capGone))+'rad) rotateY('+(-.75*e.pull)+'rad) rotateX('+(.62*e.pull)+'rad)';card.hidden=openingAt===null||e.show<.01||!cardReady;card.style.transform='translate3d(0,'+(-e.cardY*height*.27)+'px,'+(-14+e.cardZ*height*.18)+'px) rotateY('+e.cardAngle+'rad) scale('+e.cardScale+')';pack.style.setProperty('--scene',e.scene);pack.style.setProperty('--mouth',e.pull*(1-e.vanish));card.style.setProperty('--scene',e.scene);card.style.setProperty('--card-key',String(1-.29*smooth(2.2,3.0,t)*(1-smooth(4.2,5.58,t))));card.style.setProperty('--sweep',(e.sweep*160-30)+'%');const m=mat(rot);card.style.setProperty('--lx',clamp(50+m[6]*48,3,97)+'%');card.style.setProperty('--ly',clamp(50-m[7]*48,3,97)+'%');card.style.setProperty('--la',(34+m[6]*80)+'deg');pack.style.setProperty('--lx',clamp(50+m[6]*48,3,97)+'%');pack.style.setProperty('--ly',clamp(50-m[7]*48,3,97)+'%');pack.style.setProperty('--la',(35+m[6]*90)+'deg')}}
}
try{renderer=createGL()}catch(e){console.warn('WebGL fallback:',e.message);renderer=createCSS()}
const initialRenderer=renderer;
renderer.init().then(()=>{if(renderer!==initialRenderer)return;baseReady=true;handleReady()}).catch(e=>{console.error(e);loadError=true;handleReady()});
if(!embedded)choose(nextIndex());
// If Chrome loses its graphics context, keep the same chosen card and continue with CSS.
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(renderer.kind!=='webgl')return;baseReady=false;cardReady=false;renderer=createCSS();restart();renderer.init().then(()=>{baseReady=true;handleReady()}).catch(()=>{loadError=true;handleReady()});if(index>=0)choose(index)});
const pointers=new Map();let moved=false,acc=0,downTime=0,two=false,lastTwist=0,arcPrev=null;
function arc(x,y){const r=stage.getBoundingClientRect(),R=Math.min(r.width,r.height)*.44;let a=(x-r.left-r.width/2)/R,b=-(y-r.top-r.height/2)/R,d=a*a+b*b;if(d>1){const k=1/Math.sqrt(d);return[a*k,b*k,0]}return[a,b,Math.sqrt(1-d)]}
function angle(){const [a,b]=[...pointers.values()];return Math.atan2(-(b.y-a.y),b.x-a.x)}
stage.addEventListener('pointerdown',e=>{if(state==='opening'||pointers.size>=2||(e.pointerType==='mouse'&&e.button!==0))return;stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});target=null;if(pointers.size===1){arcPrev=arc(e.clientX,e.clientY);moved=false;acc=0;downTime=performance.now();two=false}if(pointers.size===2){lastTwist=angle();moved=true;two=true}});
stage.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId)||state==='opening')return;const prev=pointers.get(e.pointerId);acc+=Math.hypot(e.clientX-prev.x,e.clientY-prev.y);if(acc>7)moved=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2){const a=angle(),delta=a-lastTwist;lastTwist=a;q=qm(axisQ([0,0,1],delta),q)}else{const point=arc(e.clientX,e.clientY);if(arcPrev){const a=cross(arcPrev,point),d=clamp(dot(arcPrev,point),-1,1),len=Math.hypot(...a);if(len>1e-6)q=qm(axisQ(normalize(a),Math.atan2(len,d)*1.35),q)}arcPrev=point}});
function release(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(pointers.size===1){const p=[...pointers.values()][0];arcPrev=arc(p.x,p.y)}else if(!pointers.size){const a=arc(e.clientX,e.clientY);if(e.type==='pointerup'&&!moved&&!two&&performance.now()-downTime<400&&a[2]>.25&&state==='closed')open();arcPrev=null}}
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,release);
stage.addEventListener('keydown',e=>{if(state==='opening')return;const map={ArrowLeft:[[0,1,0],-.25],ArrowRight:[[0,1,0],.25],ArrowUp:[[1,0,0],-.25],ArrowDown:[[1,0,0],.25],q:[[0,0,1],.25],e:[[0,0,1],-.25]};if(map[e.key]){e.preventDefault();target=qm(axisQ(...map[e.key]),target||q)}else if(e.key==='Enter'||e.key===' '){e.preventDefault();if(state==='closed')open();else if(state==='opened')target=qm(axisQ([0,1,0],Math.PI),q)}});
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,speed=reduced?2.4:1;
let phase='';
function openingPose(t){
 const centered=slerp(returnFrom,identity,smooth(0,.74,t));
 const inhale=smooth(.35,.90,t)*(1-smooth(1.65,2.25,t));
 const peel=smooth(.84,1.92,t)*(1-smooth(2.27,3.46,t));
 const lift=smooth(2.84,3.68,t)*(1-smooth(4.58,5.2,t));
 const flip=smooth(4.65,5.58,t)*(1-smooth(5.74,6.62,t));
 const yaw=-.13*inhale+.14*peel-.09*lift+.10*flip;
 const pitch=.08*inhale+.06*peel-.065*lift+.055*flip;
 const roll=-.06*inhale+.095*peel-.035*lift-.05*flip;
 return qm(qm(axisQ([0,0,1],reduced?0:roll),axisQ([1,0,0],reduced?0:pitch)),qm(axisQ([0,1,0],reduced?0:yaw),centered));
}
function frame(now){
const dt=Math.min(.04,(now-lastFrame)/1000||.016);lastFrame=now;
const t=openingAt===null?0:(now-openingAt)/1000*speed;
if(state==='opening'){
 q=openingPose(t);
 const label=t<2.30?'Paket açılıyor…':t<4.65?'': 'Keşif anı…';
 if(label!==phase){phase=label;title.textContent=label;}
 if(t>=DURATION){q=identity.slice();setUI('opened');phase='';}
}
if(target){q=slerp(q,target,1-Math.exp(-dt*18));if(Math.abs(dot(q,target))>.999995){q=target;target=null}}
const e=ease(t);
halo.style.opacity='0';
stage.style.setProperty('--cinema',openingAt===null?0:e.scene);el('app').style.setProperty('--cinema',openingAt===null?0:e.scene);
renderer.render(now,t,q);
fx.render(openingAt===null?0:t,reduced,e);
requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();

