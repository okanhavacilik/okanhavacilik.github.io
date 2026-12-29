/* FlightXeno — photographic light only. Original, procedural optical simulation. */
window.FX_REVEAL_FX=function(stage,back,front){
 'use strict';
 const B=back.getContext('2d'),F=front.getContext('2d');
 let w=1,h=1,d=1,active=false;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const smooth=(a,b,t)=>{let v=clamp((t-a)/(b-a));return v*v*(3-2*v)};
 let seed=77261;
 function random(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 // A handful of dust specks, drifting with depth rather than orbiting the object.
 const dust=Array.from({length:19},()=>({x:random()*2-1,y:random()*2-1,depth:.2+random()*.8,v:.18+random()*.5,phase:random()*6.28,r:.4+random()*.9}));
 function resize(){
   const box=stage.getBoundingClientRect();w=Math.max(1,box.width);h=Math.max(1,box.height);d=Math.min(window.devicePixelRatio||1,1.5);
   for(const c of [back,front]){c.width=Math.round(w*d);c.height=Math.round(h*d)}
   for(const c of [B,F])c.setTransform(d,0,0,d,0,0);
 }
 new ResizeObserver(resize).observe(stage);resize();
 function clear(){if(!active)return;B.clearRect(0,0,w,h);F.clearRect(0,0,w,h);active=false}
 // Elliptical Gaussian fall-off, no polygonal rays or circular outlines.
 function soft(c,x,y,rx,ry,angle,color,alpha,hardness=.22){
   if(alpha<.002||rx<.4||ry<.4)return;
   c.save();c.translate(x,y);c.rotate(angle);c.scale(rx,ry);c.globalAlpha=alpha;
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,color+'f0');g.addColorStop(hardness,color+'72');g.addColorStop(.60,color+'21');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
 }
 function spectral(c,x,y,rx,ry,angle,alpha){
   // Slight RGB separation, soft feathered highlights like a real optical prism.
   soft(c,x-rx*.075,y+ry*.12,rx*.95,ry*.88,angle,'#506aff',alpha*.50);
   soft(c,x+rx*.03,y,rx,ry,angle,'#b9eaff',alpha*.76);
   soft(c,x+rx*.10,y-ry*.11,rx*.88,ry*.61,angle,'#b365ef',alpha*.45);
   soft(c,x,y,rx*.78,ry*.12,angle,'#f2fbff',alpha*.40,.32);
 }
 function render(t,reduced,e){
   if(t<=0||t>=6.80||!e){clear();return}
   active=true;B.clearRect(0,0,w,h);F.clearRect(0,0,w,h);
   const cx=w/2,cy=h/2,unit=h/(2*Math.tan(.345)*6.15)*Math.min(1,(w/h)/.68);
   const seamX=cx+(e.pull-.5)*unit*1.5;
   const seamY=cy-(1.02*e.packScale+e.packY)*unit;
   const cardY=cy-e.cardY*unit;
   const radius=Math.min(w*.54,h*.48);
   const prep=smooth(.26,.94,t)*(1-smooth(1.75,2.20,t));
   const aperture=smooth(.93,2.00,t)*(1-smooth(2.73,4.02,t));
   const suspended=smooth(2.30,3.53,t)*(1-smooth(5.4,6.54,t));
   const reveal=smooth(4.90,5.42,t)*(1-smooth(5.70,6.48,t));
   // The whole page handles the cinematic dimmer, avoiding a visible canvas rectangle.
   B.save();F.save();B.globalCompositeOperation='lighter';F.globalCompositeOperation='lighter';
   soft(B,cx-unit*.32,cy-unit*.36,radius*1.05,radius*1.00,-.38,'#394b82',prep*.25+suspended*.16+reveal*.22);
   soft(B,cx+unit*.66,cy+unit*.21,radius*.69,radius*.88,.32,'#7944a8',prep*.13+suspended*.13);
   // Aperture light opens with the torn edge and remains at the PACK, not at an arbitrary screen point.
   if(aperture>.003){
     soft(B,cx,seamY-unit*.16,unit*.87,unit*.83,-.14,'#7c90cb',aperture*.42);
     soft(B,cx,seamY-unit*.27,unit*.40,unit*.62,-.20,'#b9d8ff',aperture*.30);
     spectral(F,seamX,seamY,unit*.53,unit*.15,-.10,aperture*.24);
     const glint=smooth(1.13,1.68,t)*(1-smooth(2.10,2.60,t));
     soft(F,seamX,seamY,unit*.13,unit*.055,-.1,'#d1faff',glint*.32);
   }
   // Soft photographic bokeh behind the suspended card. Avoid game particles and fake lasers.
   if(!reduced&&suspended>.02){
     for(const p of dust){
       const x=cx+p.x*radius*1.09+(t-3.2)*p.v*5,y=cardY+p.y*radius*.82-(t-3.2)*p.v*8;
       // Most particles are behind the object; don't scatter across the artwork.
       if(Math.abs(x-cx)<unit*.83&&Math.abs(y-cardY)<unit*1.18)continue;
       const a=suspended*(.05+.14*p.depth)*(.65+.35*Math.sin(p.phase+t*.9));
       soft(B,x,y,p.r*2.2,p.r*2.2,0,'#d3d8ee',a);
     }
     soft(B,cx-unit*.84,cardY+unit*.28,unit*.24,unit*.66,.52,'#6f91ea',suspended*.10);
     soft(B,cx+unit*.86,cardY-unit*.49,unit*.35,unit*.77,-.55,'#9467c7',suspended*.12);
   }
   // A restrained optical flare only when the card turns into the studio key light.
   if(reveal>.002){
     soft(B,cx,cardY,unit*1.20,unit*1.52,.28,'#627abc',reveal*.31);
     const glintX=cx-unit*.73+unit*1.46*e.sweep;
     const glintY=cardY-unit*.64+unit*1.13*e.sweep;
     spectral(F,glintX,glintY,unit*.78,unit*.14,-.21,reveal*(reduced?.14:.34));
     soft(F,glintX,glintY,unit*.32,unit*.055,-.20,'#f1faff',reveal*.19);
     // Peripheral chromatic ghost, very faint. It moves in the opposite direction to the key.
     soft(F,cx-(glintX-cx)*1.6,cy-(glintY-cy)*.7,unit*.29,unit*.16,-.49,'#7d83df',reveal*.075);
   }
   B.restore();F.restore();
 }
 return {render,clear};
};
