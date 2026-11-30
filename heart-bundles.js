/* Accepted static reference study, integrated without changing its seeded geometry or palette. */
window.DSHHeartBundles=function(opts){
opts=opts||{};

'use strict';
const cv=opts.canvas||document.getElementById('cv');let ctx=cv.getContext('2d');
const main=ctx,reduced=matchMedia('(prefers-reduced-motion: reduce)');
let W=0,H=0,S=1,sprites=[],raf=0,elapsed=0,last=0,running=false,destroyed=false;
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const stage=document.createElement('canvas');

let seed=729;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}function between(a,b){return a+(b-a)*rand()}
const palette=['#cd91ae','#d9a3bc','#b47d9e','#94658f','#b68fb3','#795779','#6f587c','#d8b3c6','#bb98b1'];
function heart(t){return {x:16*Math.sin(t)**3/17,y:(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17}}
function geometry(t){const p=heart(t),a=heart(t-.002),b=heart(t+.002),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return {x:p.x,y:p.y,nx:-dy/l,ny:dx/l,tx:dx/l,ty:dy/l}}
function project(x,y,z,S,W,H){const ry=-.24,rx=.12;let X=x*Math.cos(ry)+z*Math.sin(ry),Z=-x*Math.sin(ry)+z*Math.cos(ry),Y=y*Math.cos(rx)-Z*Math.sin(rx);Z=y*Math.sin(rx)+Z*Math.cos(rx);const f=3.8/(3.8-Z);return {x:W*.5+X*S*f,y:H*.46-Y*S*f,z:Z,f}}
function build(){seed=729;W=cv.clientWidth;H=cv.clientHeight;const d=Math.min(devicePixelRatio||1,2);cv.width=W*d;cv.height=H*d;main.setTransform(d,0,0,d,0,0);S=Math.min(W*.30,H*.37);const items=[];sprites=[];stage.width=cv.width;stage.height=cv.height;const still=stage.getContext('2d');still.setTransform(d,0,0,d,0,0);
// Each bundle owns a direction, depth and footprint. No per-particle radial emission.
for(let bundle=0;bundle<112;bundle++){
const t0=(bundle+.5)/112*Math.PI*2+between(-.045,.045),g0=geometry(t0);
const layer=bundle%2===0?1:-1;
const angle=Math.atan2(g0.ty,g0.tx)+layer*between(.30,1.18);
const vx=Math.cos(angle),vy=Math.sin(angle),vz=between(-.32,.32);
const offset=between(-.15,.15),z0=layer*between(.08,.23),baseLength=between(.13,.30);
const colorBase=Math.floor(rand()*palette.length);
for(let strand=0;strand<20;strand++){
const g=geometry(t0+between(-.11,.11));
const cross=offset+between(-.07,.07),along=between(-.10,.10);
const x=g.x+g.nx*cross+vx*along,y=g.y+g.ny*cross+vy*along,z=z0+between(-.065,.065);
const jitter=between(-.23,.23),dx=vx*Math.cos(jitter)-vy*Math.sin(jitter),dy=vx*Math.sin(jitter)+vy*Math.cos(jitter);
const length=baseLength*between(.65,1.3);
// Center the streak on its cluster: short rounded bodies weave across neighboring bundles.
const p=project(x-dx*length*.45,y-dy*length*.45,z-vz*length*.45,S,W,H);
const tail=project(x+dx*length*.55,y+dy*length*.55,z+vz*length*.55,S,W,H);
items.push({p,tail,bend:layer*between(.002,.009)*S,width:between(1.6,3.8)*Math.max(.65,S/280),color:palette[(colorBase+Math.floor(rand()*3))%palette.length],alpha:between(.8,1),dots:rand()<.22});
}}
// Appearance-only refinement: leave the seeded bundle geometry unchanged.
// Independent integer hash keeps color/tail tweaks from reshuffling the shape.
function sample(i,salt){let n=Math.imul(i+1,374761393)^salt;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
const generated=items.length;
for(let i=items.length-1;i>=0;i--){
 const q=items[i];
 if(sample(i,41)<.12){items.splice(i,1);continue;}
 const r=sample(i,79);
 q.tailScale=r<.16?1.55+sample(i,83)*.5:r<.72?.9+sample(i,89)*.2:.65+sample(i,97)*.18;
 q.bodyFraction=.27+sample(i,101)*.13;
}
cv.dataset.bundles='112';cv.dataset.generated=String(generated);cv.dataset.strands=String(items.length);
console.info('Static reference study:',generated,'generated;',items.length,'visible strands; 112 bundles');
items.sort((a,b)=>a.p.z-b.p.z);
// Keep rear bundles darker without additive blending; front strands cover their intersections.
const depthMin=Math.min(...items.map(q=>q.p.z)),depthMax=Math.max(...items.map(q=>q.p.z));
for(const q of items){const depth=(q.p.z-depthMin)/(depthMax-depthMin||1);q.alpha*=.5+.5*depth;q.width*=.86+.2*depth;}
for(let index=0;index<items.length;index++){const q=items[index];let {p,tail}=q,dx=tail.x-p.x,dy=tail.y-p.y,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
const endX=p.x+dx*Math.max(1,q.tailScale),endY=p.y+dy*Math.max(1,q.tailScale);
const pad=Math.abs(q.bend)+q.width+2,left=Math.floor(Math.min(p.x,endX)-pad),top=Math.floor(Math.min(p.y,endY)-pad);
const sw=Math.ceil(Math.abs(endX-p.x)+2*pad),sh=Math.ceil(Math.abs(endY-p.y)+2*pad);
const image=document.createElement('canvas');image.width=Math.max(1,Math.ceil(sw*d));image.height=Math.max(1,Math.ceil(sh*d));ctx=image.getContext('2d');ctx.setTransform(d,0,0,d,-left*d,-top*d);
sprites.push({image,x:left,y:top,w:sw,h:sh,hx:p.x-left,hy:p.y-top,targetX:p.x,targetY:p.y,targetZ:p.z,baseAngle:Math.atan2(dy,dx),phase:sample(index,139)*Math.PI*2,phaseY:sample(index,157)*Math.PI*2,speed:.65+sample(index,163)*.8,orbit:.35+sample(index,167)*.65,depthPhase:sample(index,173)*Math.PI*2,delay:sample(index,151)*.55,arrival:6.0+sample(index,179)*1.3,spin:(sample(index,181)-.5)*2});
const point=u=>{const head=q.bodyFraction,v=u<=head?u:head+(u-head)*q.tailScale;return {x:p.x+dx*v+nx*q.bend*Math.sin(u*Math.PI),y:p.y+dy*v+ny*q.bend*Math.sin(u*Math.PI)}};
ctx.lineCap='round';ctx.lineJoin='round';
if(q.dots){for(let j=0;j<17;j++){let u=j/16,v=point(u);ctx.globalAlpha=q.alpha*(1-u*.85);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(v.x,v.y,Math.max(.25,q.width*.4*(1-u*.8)),0,Math.PI*2);ctx.fill()}}
else{for(let j=11;j>=0;j--){let u=j/12,a=point(u),b=point((j+1)/12);ctx.globalAlpha=q.alpha*(1-u*.94);ctx.strokeStyle=q.color;ctx.lineWidth=Math.max(.3,q.width*(1-u*.92));ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
// Opaque rounded head, short enough to remain a discrete particle.
const a=point(0),b=point(q.bodyFraction);ctx.globalAlpha=q.alpha;ctx.strokeStyle=q.color;ctx.lineWidth=q.width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
ctx.globalAlpha=1;still.drawImage(image,left,top,sw,sh);
}ctx=main;
// One-to-one local matching: no strand must cross the scene to reach its original arbitrary slot.
const slots=sprites.map(q=>({x:q.targetX,y:q.targetY,z:q.targetZ,angle:q.baseAngle}));
const available=new Set(slots.map((_,i)=>i));let originalTravel=0,localTravel=0;
for(const q of sprites){
 const time=q.arrival,free=flight(q,time);originalTravel+=Math.hypot(q.targetX-free.x,q.targetY-free.y);let best=-1,cost=Infinity;
 for(const i of available){const p=slots[i],dx=p.x-free.x,dy=p.y-free.y;const c=dx*dx+dy*dy;if(c<cost){cost=c;best=i;}}
 const slot=slots[best];available.delete(best);localTravel+=Math.sqrt(cost);
 q.targetX=slot.x;q.targetY=slot.y;q.targetZ=slot.z;q.landingAngle=slot.angle;
}
cv.dataset.originalTravel=(originalTravel/sprites.length).toFixed(2);cv.dataset.localTravel=(localTravel/sprites.length).toFixed(2);
}
function flight(q,time){const a=q.phase+time*q.speed;return {x:W*.5+Math.sin(a)*W*.36*q.orbit+Math.sin(a*1.73+q.phaseY)*W*.10,y:H*.46+Math.sin(time*q.speed*1.27+q.phaseY)*H*.32+Math.cos(a*1.9)*H*.08,z:Math.sin(time*q.speed*.7+q.depthPhase)};}
function draw(t){
main.clearRect(0,0,W,H);main.globalAlpha=1;main.globalCompositeOperation='source-over';
if(reduced.matches){main.drawImage(stage,0,0,W,H);cv.dataset.phase='complete';return;}
// Each strand follows its own crossing orbit before independently steering home.
const frame=[];
for(const q of sprites){
 // Quintic blends have zero first/second derivative at both ends.
 const ease=v=>{v=clamp(v);return v*v*v*(10+v*(-15+6*v));};
 // Different capture times keep the free-flight character instead of a synchronized morph.
 const settle=ease((t-q.arrival)/(14-q.arrival));
 function position(time){
  const free=flight(q,time);if(time<=q.arrival)return free;
  const duration=14-q.arrival,u=clamp((time-q.arrival)/duration);
  const start=flight(q,q.arrival),before=flight(q,q.arrival-.001),after=flight(q,q.arrival+.001);
  const velocityX=(after.x-before.x)/.002,velocityY=(after.y-before.y)/.002;
  const speed=Math.hypot(velocityX,velocityY)||1;
  // Cubic Hermite enters with the exact existing velocity, and leaves at the local flow velocity.
  const clock=14*.65*q.speed+q.phase;
  const alongV=Math.cos(clock)*S*.013*.65*q.speed;
  const acrossV=Math.cos(clock*.71+q.phaseY)*S*.006*.71*.65*q.speed;
  const endVX=Math.cos(q.baseAngle)*alongV-Math.sin(q.baseAngle)*acrossV;
  const endVY=Math.sin(q.baseAngle)*alongV+Math.cos(q.baseAngle)*acrossV;
  const s=u*u*(3-2*u),h10=u*(1-u)*(1-u)*(1-smooth(u/.30)),h11=u*u*(u-1);
  // Preserve incoming velocity exactly at capture, without adding a sinusoidal detour.
  return {x:start.x+(q.targetX-start.x)*s+velocityX*duration*h10+endVX*duration*h11,
   y:start.y+(q.targetY-start.y)*s+velocityY*duration*h10+endVY*duration*h11,
   z:start.z+(q.targetZ-start.z)*s};
 }
 const p=position(t),next=position(t+.002);
 let x=p.x,y=p.y,heading=Math.atan2(next.y-p.y,next.x-p.x)+Math.PI;
 // Small local elliptical motion runs per strand after formation; the heart itself never scales.
 const flow=smooth((t-12)/2),clock=t*.65*q.speed+q.phase;
 const along=Math.sin(clock)*S*.013,across=Math.sin(clock*.71+q.phaseY)*S*.006;
 x+=flow*(Math.cos(q.baseAngle)*along-Math.sin(q.baseAngle)*across);
 y+=flow*(Math.sin(q.baseAngle)*along+Math.cos(q.baseAngle)*across);
 // Unwrap sampled headings along each swimming path; never flip across +/- pi.
 if(!q.swimAngles){
  const entry=flight(q,q.arrival),v=flight(q,q.arrival+.002);
  let angle=Math.atan2(v.y-entry.y,v.x-entry.x)+Math.PI;
  q.swimAngles=[angle];
  for(let i=1;i<=120;i++){
   const at=q.arrival+(14-q.arrival)*Math.min(i/120,.997);
   const p0=position(at),p1=position(at+.001);
   const raw=Math.atan2(p1.y-p0.y,p1.x-p0.x)+Math.PI;
   angle+=Math.atan2(Math.sin(raw-angle),Math.cos(raw-angle));q.swimAngles.push(angle);
  }
 }
 const u=clamp((t-q.arrival)/(14-q.arrival)),sample=u*120,j=Math.min(119,Math.floor(sample));
 const swimHeading=q.swimAngles[j]+(q.swimAngles[j+1]-q.swimAngles[j])*(sample-j);
 const orient=t>=q.arrival?swimHeading:heading;
 const delta=orient-q.baseAngle;
 const finalAngle=q.landingAngle-q.baseAngle;
 const landing=finalAngle+Math.round((delta-finalAngle)/(Math.PI*2))*Math.PI*2;
 const align=smooth((u-.65)/.35);
 frame.push({q,x,y,rotation:delta*(1-align)+landing*align+Math.sin(t*q.speed+q.phase)*.2*(1-settle)+flow*Math.sin(clock*.8)*.045,z:p.z*(1-settle)+q.targetZ*settle,settle});
}
frame.sort((a,b)=>a.z-b.z);
for(const v of frame){const q=v.q;
 main.globalAlpha=smooth((t-q.delay)/.75)*(.65+.35*(v.z+1)/2)*(1-v.settle)+v.settle;
 main.save();main.translate(v.x,v.y);main.rotate(v.rotation);
 // Scale belongs to the individual strand's flight depth, never the whole heart.
 const depthScale=1+v.z*.13*(1-v.settle);main.scale(depthScale,depthScale);
 main.drawImage(q.image,-q.hx,-q.hy,q.w,q.h);main.restore();
}
main.globalAlpha=1;
cv.dataset.phase=t<6?'dance':t<14?'gather':'flow';
}

function tick(now){if(!running||destroyed)return;if(last)elapsed+=Math.min(.1,(now-last)/1000);last=now;draw(elapsed);raf=requestAnimationFrame(tick);}
function stop(){running=false;last=0;if(raf)cancelAnimationFrame(raf);raf=0;}
function resume(){if(running||destroyed||document.hidden||reduced.matches)return;running=true;last=0;raf=requestAnimationFrame(tick);}
function restart(){stop();elapsed=0;draw(reduced.matches?14:0);resume();}
function resize(){build();draw(reduced.matches?14:elapsed);}
function visibility(){if(document.hidden)stop();else resume();}
function preference(){stop();if(reduced.matches)draw(14);else{draw(elapsed);resume();}}
function seek(seconds){stop();elapsed=Math.max(0,Number(seconds)||0);draw(elapsed);}
function destroy(){stop();destroyed=true;removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',preference);sprites=[];stage.width=stage.height=0;}
addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',preference);
build();restart();
return {stop,restart,resume,render:function(){draw(elapsed)},resize,destroy,seek,getState:function(){return {elapsed,running,strands:sprites.length}}};

};