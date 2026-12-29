(function(){
const VS=`
precision mediump float;
attribute vec3 aPos,aNormal;attribute vec2 aUv;
uniform mat3 uRot;uniform mat4 uProj;uniform float uOpen,uTear,uPart,uClock,uCardAngle,uCardY,uCardScale,uCardZ,uPackScale,uPackY,uCapY,uCapX,uCapAngle,uCapZ;
varying vec3 vNormal,vWorld;varying vec2 vUv;varying float vFace;
void main(){
 vec3 p=aPos;vec3 n=aNormal;vUv=aUv;vFace=aNormal.z;
 if(uPart<1.5){
   float tear=clamp((p.y-.22)/.80,0.,1.);
   float peel=smoothstep(0.,.30,uTear-vUv.x*.70);
   if(uPart<.5){p.z+=sign(n.z)*uOpen*peel*tear*tear*.315;p.y-=uOpen*peel*tear*.095*(.38+.62*abs(sin(p.x*5.)));p.z+=uOpen*peel*tear*.022*sin(p.x*15.);n=normalize(n+vec3(0.,-sign(n.z)*tear*uOpen*peel*.35,0.));}
   else{float curl=peel*(.26+.30*(1.-vUv.x));float bend=peel*(1.-vUv.x);p.y+=.26*bend;p.z+=curl*sign(n.z)+.14*bend;n=normalize(n+vec3(-.34*peel, .36*peel*sign(n.z),0.));float c=cos(uCapAngle),s=sin(uCapAngle);p.y-=1.22; p=vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);n=vec3(c*n.x-s*n.y,s*n.x+c*n.y,n.z);p.y+=1.22+uCapY;p.x+=uCapX;p.z+=uCapZ;}
   p*=uPackScale;p.y+=uPackY;
 }else{
   float c=cos(uCardAngle),s=sin(uCardAngle);p*=uCardScale;p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);p.y+=uCardY;p.z+=uCardZ;
 }
 p=uRot*p;n=normalize(uRot*n);vWorld=p;vNormal=n;gl_Position=uProj*vec4(p.x,p.y,p.z-6.15,1.);
}`;
const FS=`precision mediump float;
uniform sampler2D uFront,uBack,uCardFront,uCardBack;uniform float uPart,uClock,uFade,uOpen,uScene,uLight,uSweep,uCardKey;uniform vec4 uCardRect,uCardBackRect;
varying vec3 vNormal,vWorld;varying vec2 vUv;varying float vFace;
vec3 spectrum(float x){return .51+.49*cos(6.28318*(x+vec3(.03,.35,.68)));}
void main(){
 vec3 n=normalize(vNormal),v=normalize(vec3(0.,0.,6.15)-vWorld),ref=reflect(-v,n);float fres=pow(1.-abs(dot(n,v)),2.5);
 float side=step(0.,vFace);float holo=dot(ref,vec3(.43,.69,.29))*.82 + vUv.x*.24-vUv.y*.27 + .045*sin(vUv.y*13.+vUv.x*8.);
 vec3 rainbow=spectrum(holo);
 vec3 l1=normalize(vec3(-.8,.55,1.)),l2=normalize(vec3(.8,-.18,.8)),l3=normalize(vec3(.1,1.,-.7));
 float s1=pow(max(0.,dot(ref,l1)),12.),s2=pow(max(0.,dot(ref,l2)),22.),s3=pow(max(0.,dot(ref,l3)),15.);
 vec3 spec=vec3(.38,.95,1.)*s1*.70+vec3(.95,.22,.9)*s2*.60+vec3(.82,.88,1.)*s3*.52;
 vec3 col;
 if(uPart<1.5){
   // Perspective-correct artwork projection, with live view-dependent foil reflection.
   vec2 tl=vec2(.208,.077),tr=vec2(.914,.017),bl=vec2(.051,.872),br=vec2(.805,.930);
   vec2 src=mix(mix(tl,tr,vUv.x),mix(bl,br,vUv.x),1.-vUv.y);
   vec3 front=texture2D(uFront,src).rgb,back=texture2D(uBack,vec2(mix(.948,.053,vUv.x),mix(.985,.013,vUv.y))).rgb;
   vec3 base=mix(back,front,side);
   float lum=dot(base,vec3(.299,.587,.114));
   float reflectivity=smoothstep(.07,.75,lum);
   float faceLight=.72+.36*abs(n.z);
   col=base*faceLight+rainbow*(.075+.15*reflectivity)*(.4+.6*abs(ref.x))+spec*.37;
   col=mix(col,rainbow*.72+.30,col.r*.05+fres*.2);
   col+=fres*vec3(.26,.33,.55);
 }else{
   if(abs(vFace)<.2){col=rainbow*.85+.46+spec*.7;}
   else{vec3 card=side>.5?texture2D(uCardFront,uCardRect.xy+vec2(vUv.x,1.-vUv.y)*uCardRect.zw).rgb:texture2D(uCardBack,uCardBackRect.xy+vec2(1.-vUv.x,1.-vUv.y)*uCardBackRect.zw).rgb;float edge=1.-smoothstep(.005,.041,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));col=card*(.82+.18*abs(n.z))+rainbow*(.035+.20*fres+edge*.43)+spec*.32; }
 }
 // Localized lighting from a studio stripbox and seam aperture. Keep the original artwork intact.
 float seam=exp(-pow((vUv.y-.853)/.035,2.));
 float travel=exp(-pow((vUv.x+vUv.y*.23-(uSweep*1.66-.18))/.106,2.));
 float strip=exp(-pow((vUv.x+vUv.y*.32-(.13+uLight*.93))/.15,2.));
 float quiet=1.-uScene*.12;
 col*=quiet;
 if(uPart<1.5){
   col+=uScene*uLight*strip*(.09+fres*.20)*mix(vec3(.74,.87,1.),rainbow,.45);
   col+=uScene*uOpen*seam*.14*vec3(.68,.82,1.);
 }else{
   col*=uCardKey;
   float activation=smoothstep(.12,.28,uSweep)*(1.-smoothstep(.82,1.,uSweep));
   float glint=activation*travel*(.16+.22*fres);
   col+=uScene*glint*mix(vec3(.80,.90,1.),rainbow,.44);
 }
 gl_FragColor=vec4(min(col,vec3(1.)),uFade);
}`;

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,t)=>{let v=clamp((t-a)/(b-a));return v*v*(3-2*v)};
const normalize=v=>{const s=Math.hypot(...v)||1;return v.map(x=>x/s)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function axisQ(a,angle){let s=Math.sin(angle/2);return [a[0]*s,a[1]*s,a[2]*s,Math.cos(angle/2)]}function qm(a,b){let [x,y,z,w]=a,[X,Y,Z,W]=b;return normalize([w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z]);}
function mat(q){let [x,y,z,w]=q;return new Float32Array([1-2*y*y-2*z*z,2*x*y+2*w*z,2*x*z-2*w*y,2*x*y-2*w*z,1-2*x*x-2*z*z,2*y*z+2*w*x,2*x*z+2*w*y,2*y*z-2*w*x,1-2*x*x-2*y*y]);}
function slerp(a,b,t){let d=dot(a,b);if(d<0){b=b.map(x=>-x);d=-d}if(d>.9995)return normalize(a.map((x,i)=>x+(b[i]-x)*t));let z=Math.acos(clamp(d,-1,1)),s=Math.sin(z);return a.map((x,i)=>(x*Math.sin((1-t)*z)+b[i]*Math.sin(t*z))/s);}

window.FX_MATH={clamp,smooth,normalize,cross,dot,axisQ,qm,mat,slerp};
window.FX_GL_DATA={VS,FS,geometry:function(gl){
function makeMesh(data){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {buffer:b,count:data.length/8};}
const W=1.82,H=2.88,split=.855;
function seam(u){return split+.009*Math.sin(u*93)+.004*Math.sin(u*171);}
function packPos(u,v,side){
 let x=(u-.5)*W,y=(v-.5)*H;
 let crimp=Math.max(0,1-Math.min(v,1-v)/.073),taper=Math.pow(Math.max(0,Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),.43);
 let bulge=.14*taper;let wrinkles=(.024*Math.sin(u*42+v*18)+.018*Math.sin(u*71-v*29)+.013*Math.cos(u*31+v*55))*(.25+.75*Math.pow(Math.abs(2*u-1),2))*Math.sin(Math.PI*v);
 if(side<0)wrinkles=.007*Math.sin(u*15+v*9)*Math.sin(Math.PI*v)+.004*Math.cos(u*24-v*15); let rib=.010*Math.sin(u*225)*crimp;
 x+=.035*Math.sin(v*16)*Math.pow(Math.abs(u-.5)*2,4)*Math.sin(Math.PI*v);
 let fin=side<0?.012*Math.exp(-Math.pow((u-.5)*65,2))*Math.sin(Math.PI*v):0;return [x,y,side*(bulge+wrinkles*taper+rib+fin+.006)];
}
function vertex(u,v,side){let p=packPos(u,v,side),du=packPos(u+.0002,v,side),dv=packPos(u,v+.0002,side);let n=normalize(cross(du.map((x,i)=>x-p[i]),dv.map((x,i)=>x-p[i]))).map(x=>x*side);return [...p,...n,u,v];}
function packMesh(isCap){let m=[],nx=90,ny=isCap?18:70;for(let side of [1,-1])for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){let u=i/nx,u2=(i+1)/nx;function v(a,k){return isCap?seam(a)+(1-seam(a))*k/ny:seam(a)*k/ny}let a=vertex(u,v(u,j),side),b=vertex(u2,v(u2,j),side),c=vertex(u2,v(u2,j+1),side),d=vertex(u,v(u,j+1),side);if(side>0)m.push(...a,...b,...c,...a,...c,...d);else m.push(...a,...c,...b,...a,...d,...c);}
return makeMesh(m);}
function cardMesh(){let w=1.575,h=2.20,t=.017,r=.075,pts=[];const cx=w/2-r,cy=h/2-r;for(let k=0;k<4;k++){let a=k*Math.PI/2;let x=k===0||k===3?cx:-cx,y=k<2?cy:-cy;for(let j=0;j<=10;j++){let th=a+j*Math.PI/20;pts.push([x+r*Math.cos(th),y+r*Math.sin(th)]);}}
let m=[];function ve(x,y,z,n){return [x,y,z,...n,x/w+.5,y/h+.5];}for(let i=0;i<pts.length;i++){let [x,y]=pts[i],[X,Y]=pts[(i+1)%pts.length];for(let s of [1,-1]){let a=ve(0,0,s*t,[0,0,s]),b=ve(x,y,s*t,[0,0,s]),c=ve(X,Y,s*t,[0,0,s]);m.push(...a,...b,...c);}let N=normalize([Y-y,x-X,0]);let a=ve(x,y,t,N),b=ve(X,Y,t,N),c=ve(X,Y,-t,N),d=ve(x,y,-t,N);m.push(...a,...b,...c,...a,...c,...d);}return makeMesh(m);}
const body=packMesh(false),cap=packMesh(true),card=cardMesh();
function texture(unit,source){const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([70,60,130,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);function upload(x){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,x);}if(source)upload(source);return upload;}

return {body,cap,card,texture};
}};
})();
