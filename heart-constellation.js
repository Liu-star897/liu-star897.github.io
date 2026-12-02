/* Separate preview: richer pink/lilac colors, sparse outer strands, long luminous bodies, gentle global breath and spatially coherent local ribbon curls; three equal layers hold the heart, travel along its contour and spiral around paired travelers. */
window.DSHHeartBundles=function(opts){
opts=opts||{};

'use strict';
const cv=opts.canvas||document.getElementById('cv');let ctx=cv.getContext('2d');
const main=ctx,reduced=matchMedia('(prefers-reduced-motion: reduce)');
let enabled=opts.autoplay!==false,W=0,H=0,S=1,sprites=[],raf=0,elapsed=0,last=0,running=false,destroyed=false,ring=[],ringLength=1,ringTurn=0,ringSign=1,travelStart=14,pixelRatio=1,frameCache=[],formationEnd=14;
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const stage=document.createElement('canvas'),caption=opts.caption||document.querySelector('.caption');let captionOpacity=-1,meteorEnd=12.4;

let seed=729;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}function between(a,b){return a+(b-a)*rand()}
const palette=['#ef8ac2','#f7b5d7','#d878bb','#b18ae0','#c3a2ee','#8b60b2','#79539c','#efd0e6','#cc96e3','#df9fbd','#989de1','#e6aed1'];
function heart(t){return {x:16*Math.sin(t)**3/17,y:(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17}}
function geometry(t){const p=heart(t),a=heart(t-.002),b=heart(t+.002),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return {x:p.x,y:p.y,nx:-dy/l,ny:dx/l,tx:dx/l,ty:dy/l}}
function project(x,y,z,S,W,H){const ry=-.24,rx=.12;let X=x*Math.cos(ry)+z*Math.sin(ry),Z=-x*Math.sin(ry)+z*Math.cos(ry),Y=y*Math.cos(rx)-Z*Math.sin(rx);Z=y*Math.sin(rx)+Z*Math.cos(rx);const f=3.8/(3.8-Z);return {x:W*.5+X*S*f,y:H*.46-Y*S*f,z:Z,f}}
// Smoothed equal-arclength contour: outer placement and partial strand transport.
function buildRing(){
 const n=720,raw=[],soft=[],table=[0];let area=0;
 for(let i=0;i<n;i++){const g=heart(i/n*Math.PI*2);raw.push(project(g.x,g.y,0,S,W,H));}
 for(let i=0;i<n;i++){let x=0,y=0,z=0,total=0;for(let k=-9;k<=9;k++){const w=10-Math.abs(k),p=raw[(i+k+n)%n];x+=p.x*w;y+=p.y*w;z+=p.z*w;total+=w;}soft.push({x:x/total,y:y/total,z:z/total});}
 for(let i=0;i<n;i++){const a=soft[i],b=soft[(i+1)%n];table.push(table[i]+Math.hypot(b.x-a.x,b.y-a.y));area+=a.x*b.y-b.x*a.y;}
 ringLength=table[n];ringSign=area>=0?1:-1;ring=[];let j=0;
 for(let i=0;i<n;i++){const d=i/n*ringLength;while(j<n-1&&table[j+1]<d)j++;const f=(d-table[j])/(table[j+1]-table[j]||1),a=soft[j],b=soft[(j+1)%n];ring.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f});}
 // Round the actual route positions, not only headings: long tails must not whip at either cusp.
 const arc=ring.map(p=>({...p}));for(let i=0;i<n;i++){let x=0,y=0,z=0,total=0;for(let k=-25;k<=25;k++){const w=26-Math.abs(k),p=arc[(i+k+n)%n];x+=p.x*w;y+=p.y*w;z+=p.z*w;total+=w;}ring[i].x=x/total;ring[i].y=y/total;ring[i].z=z/total;}
 let lastAngle=0;
 for(let i=0;i<=n;i++){const p=ring[i%n],a=ring[(i-1+n)%n],b=ring[(i+1)%n],rawAngle=Math.atan2(b.y-a.y,b.x-a.x);const angle=i?lastAngle+Math.atan2(Math.sin(rawAngle-lastAngle),Math.cos(rawAngle-lastAngle)):rawAngle;if(i<n)p.angle=angle;else ringTurn=angle-ring[0].angle;lastAngle=angle;}
 // Smooth the unwrapped screen-arclength tangents too: a cusp must not whip long streaks around.
 const angles=ring.map(p=>p.angle);for(let i=0;i<n;i++){let sum=0,weight=0;for(let k=-18;k<=18;k++){const j=i+k,cycle=Math.floor(j/n),w=19-Math.abs(k);sum+=(angles[(j%n+n)%n]+cycle*ringTurn)*w;weight+=w;}ring[i].angle=sum/weight;}
}
// Periodic cubic interpolation avoids segment-velocity jumps during route traversal.
function ringAt(turn){
 const cycle=Math.floor(turn),part=(turn-cycle)*ring.length,i=Math.floor(part),u=part-i;
 const a=ring[(i-1+ring.length)%ring.length],b=ring[i],c=ring[(i+1)%ring.length],d=ring[(i+2)%ring.length];
 const cat=(a,b,c,d)=>.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u*u+(-a+3*b-3*c+d)*u*u*u);
 const aa=a.angle+(i===0?-ringTurn:0),ca=c.angle+(i>=ring.length-1?ringTurn:0),da=d.angle+(i>=ring.length-2?ringTurn:0);
 const deriv=(a,b,c,d)=>.5*((-a+c)+2*(2*a-5*b+4*c-d)*u+3*(-a+3*b-3*c+d)*u*u)*ring.length;
 return {x:cat(a.x,b.x,c.x,d.x),y:cat(a.y,b.y,c.y,d.y),z:cat(a.z,b.z,c.z,d.z),angle:cat(aa,b.angle,ca,da)+cycle*ringTurn,dx:deriv(a.x,b.x,c.x,d.x),dy:deriv(a.y,b.y,c.y,d.y),da:deriv(aa,b.angle,ca,da)};
}
// Each strand joins the same gentle breath only during its own landing.
function bindBreath(q){q.flowDuration=(q.finish-q.arrival)*.55;q.flowStart=q.finish-q.flowDuration;}
function breathing(q,t){const flow=smooth((t-q.flowStart)/q.flowDuration),wave=Math.sin((t-7.4)*Math.PI*2/2.8),scale=1+flow*.020*wave;return {flow,scale,x:W*.5+(q.targetX-W*.5)*scale,y:H*.46+(q.targetY-H*.46)*scale,z:q.targetZ};}
// A few fixed contour patches behave like twisting ribbons, not a circulating heart.
// Binding happens AFTER landing slots are assigned, so neighboring strands share a phase field.
function bindTwist(q){
 let best=0,cost=Infinity;for(let i=0;i<ring.length;i++){const p=ring[i],d=(q.targetX-p.x)**2+(q.targetY-p.y)**2;if(d<cost){cost=d;best=i;}}
 const u=best/ring.length,patches=[{at:.12,width:.115,phase:.3},{at:.40,width:.10,phase:2.1},{at:.76,width:.12,phase:4.2}];
 let weight=0,chosen=patches[0],s=0;for(const p of patches){const d=(u-p.at+.5+1)%1-.5,w=smooth(1-Math.abs(d)/p.width);if(w>weight){weight=w;chosen=p;s=d/p.width;}}
 const p=ring[best],nx=-Math.sin(p.angle),ny=Math.cos(p.angle),lane=((q.targetX-p.x)*nx+(q.targetY-p.y)*ny)/S;
 q.ringU=u;q.twist={weight:weight*.92,phase:chosen.phase+s*1.55+lane*2.2,axis:Math.atan2(Math.sin(p.angle-q.landingAngle),Math.cos(p.angle-q.landingAngle))};
}
// Adjacent contour triples: one moving core, one helical companion, one fixed heart anchor.
function bindTravel(){
 travelStart=Math.max(...sprites.map(q=>q.finish))+.2;
 const ordered=sprites.slice().sort((a,b)=>a.ringU-b.ringU);
 for(let i=0;i<ordered.length;i++){
  const q=ordered[i],routeU=q.ringU*.58+((i+.5)/ordered.length)*.42,p=ringAt(routeU),cx=W*.5,cy=H*.46;
  const radialScale=Math.max(.86,Math.min(1.28,Math.hypot(q.targetX-cx,q.targetY-cy)/Math.max(1,Math.hypot(p.x-cx,p.y-cy))));
  q.travel={active:i%3!==2,mode:i%3===0?'travel':i%3===1?'spiral':'anchor',u:routeU,radialScale,start:Math.max(q.arrival+.12,q.finish-.65),residualX:q.targetX-(cx+(p.x-cx)*radialScale),residualY:q.targetY-(cy+(p.y-cy)*radialScale),z:q.targetZ-p.z,angle:p.angle};
  if(i%3===1){
   const leader=ordered[i-1],tr=leader.travel,at=ringAt(tr.u);
   q.travel.leader=leader;q.travel.u=tr.u;q.travel.radialScale=tr.radialScale;q.travel.angle=tr.angle;
   q.travel.residualX=q.targetX-(cx+(at.x-cx)*tr.radialScale);
   q.travel.residualY=q.targetY-(cy+(at.y-cy)*tr.radialScale);
   q.travel.z=q.targetZ-at.z;
   // Smooth phase along the current makes visible winding bands, not random buzzing.
   q.travel.phase=tr.u*Math.PI*18+q.depthPhase*.18;
   q.travel.radius=.13+.045*(.5+.5*Math.sin(q.phase));
   const pairStart=Math.max(leader.travel.start,q.travel.start);leader.travel.start=q.travel.start=pairStart;
   const eligible=(i%12===1);q.travel.detour=eligible;
   q.travel.period=17+q.speed*4;q.travel.detourDelay=3+q.phase*.8;q.travel.detourLength=8.5+q.orbit*2;
   q.travel.detourShift=(Math.sin(q.phaseY)>0?1:-1)*(.05+.035*q.orbit);
  }
 }
 cv.dataset.travelers=String(ordered.filter(q=>q.travel.mode==='travel').length);
 cv.dataset.spiralers=String(ordered.filter(q=>q.travel.mode==='spiral').length);
 cv.dataset.anchors=String(ordered.filter(q=>q.travel.mode==='anchor').length);
}
function travelPoint(q,t){
 const tr=q.travel,age=Math.max(0,t-tr.start),u=clamp(age/2.4),blend=smooth(u),distance=age<2.4?2.4*(u*u*u-.5*u*u*u*u):age-1.2;
 const speed=blend,db=age>0&&age<2.4?6*u*(1-u)/2.4:0,shift=distance/32;let detour=0,detourWeight=0,detourSpeed=0;
 if(tr.detour&&age>tr.detourDelay){
  const cycle=Math.floor((age-tr.detourDelay)/tr.period),local=age-tr.detourDelay-cycle*tr.period,v=clamp(local/tr.detourLength),pulse=Math.sin(Math.PI*v)**4;
  // Each excursion returns with zero speed and acceleration; alternate direction, never teleport.
  detour=pulse*tr.detourShift*(cycle%2?-1:1);detourWeight=pulse;
  detourSpeed=local<tr.detourLength?4*Math.PI/tr.detourLength*Math.sin(Math.PI*v)**3*Math.cos(Math.PI*v)*tr.detourShift*(cycle%2?-1:1):0;
 }
 const p=ringAt(tr.u+shift+detour),cx=W*.5,cy=H*.46;
 let x=cx+(p.x-cx)*tr.radialScale+tr.residualX*(1-blend),y=cy+(p.y-cy)*tr.radialScale+tr.residualY*(1-blend),z=p.z+tr.z,helix=0,helixDepth=0,helixPitch=0,cusp=0;
 let vx=p.dx*(speed/32+detourSpeed)*tr.radialScale-tr.residualX*db,vy=p.dy*(speed/32+detourSpeed)*tr.radialScale-tr.residualY*db;
 if(tr.mode==='spiral'){
  const phi=distance*Math.PI*2/4.6+tr.phase,curvature=Math.abs(p.da)*.012;
  cusp=smooth((curvature-.12)/.6);const radius=tr.radius*(1-cusp*.28);
  const along=S*.085*Math.sin(phi),across=S*radius*Math.cos(phi),ca=Math.cos(p.angle),sa=Math.sin(p.angle);
  const ox=ca*along-sa*across,oy=sa*along+ca*across,omega=speed*Math.PI*2/4.6,spin=p.da*(speed/32+detourSpeed);
  x+=blend*ox;y+=blend*oy;
  const va=S*.085*Math.cos(phi)*omega,vb=-S*radius*Math.sin(phi)*omega;
  vx+=db*ox+blend*(ca*va-sa*vb-spin*oy);vy+=db*oy+blend*(sa*va+ca*vb+spin*ox);
  helixDepth=blend*.56*Math.sin(phi);z=p.z+tr.leader.travel.z+(tr.z-tr.leader.travel.z)*(1-blend);
  helix=blend;helixPitch=blend*.94*Math.cos(phi);
 }else{cusp=smooth((Math.abs(p.da)*.012-.12)/.6);}
 return {x,y,z,vx,vy,blend,shift,helix,helixDepth,helixPitch,routeAngle:p.angle,cusp,detour,detourWeight};
}
function transport(q,t){
 if(!q.travel.active)return {blend:0,shift:0,angle:0,helix:0,cusp:0,detour:0};
 const tr=q.travel,p=travelPoint(q,t);
 // Approximate path tangent including winding and detour; regularize orientation at low speed.
 const vx=p.vx,vy=p.vy;let correction=0;
 // At very tight loops the direction becomes undefined as velocity vanishes; retain a stable forward tail.
 const ca=Math.cos(p.routeAngle),sa=Math.sin(p.routeAngle),vt=vx*ca+vy*sa,vn=-vx*sa+vy*ca;
 correction=Math.atan2(vn,Math.sqrt(vt*vt+S*S*.0004));
 const initial=Math.atan2(Math.sin(tr.angle+Math.PI-q.landingAngle),Math.cos(tr.angle+Math.PI-q.landingAngle));
 p.angle=initial+(p.routeAngle-tr.angle)+p.blend*correction;
 return p;
}
function build(){seed=729;W=cv.clientWidth;H=cv.clientHeight;const d=Math.min(devicePixelRatio||1,2);pixelRatio=d;cv.width=W*d;cv.height=H*d;main.setTransform(d,0,0,d,0,0);S=Math.min(W*.30,H*.37);const items=[];sprites=[];stage.width=cv.width;stage.height=cv.height;const still=stage.getContext('2d');still.setTransform(d,0,0,d,0,0);
buildRing();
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
// Extra strands stay beside existing bundles; the original seeded layout is unchanged.
const originals=items.length;
for(let i=0;i<originals;i++){
 if(sample(i,223)>=.30)continue;
 const q=items[i],ox=(sample(i,227)-.5)*S*.025,oy=(sample(i,229)-.5)*S*.025,oz=(sample(i,233)-.5)*.025;
 items.push({...q,p:{...q.p,x:q.p.x+ox,y:q.p.y+oy,z:q.p.z+oz},tail:{...q.tail,x:q.tail.x+ox,y:q.tail.y+oy,z:q.tail.z+oz}});
}
const generated=items.length;
for(let i=items.length-1;i>=0;i--){
 const q=items[i];
 if(sample(i,41)<.12){items.splice(i,1);continue;}
 const r=sample(i,79);
 q.tailScale=r<.16?1.55+sample(i,83)*.5:r<.72?.9+sample(i,89)*.2:.65+sample(i,97)*.18;
 q.bodyFraction=.27+sample(i,101)*.13;
 // Enlarge the streak around its existing head, not the heart itself.
 q.tail={...q.tail,x:q.p.x+(q.tail.x-q.p.x)*1.18,y:q.p.y+(q.tail.y-q.p.y)*1.18};
 q.width*=1.16;
 q.tailScale*=1.38;
}
cv.dataset.bundles='112';cv.dataset.generated=String(generated);cv.dataset.strands=String(items.length);
// Counts logged after the additional perimeter strands are generated.
items.sort((a,b)=>a.p.z-b.p.z);
// Keep rear bundles darker without additive blending; front strands cover their intersections.
const depthMin=Math.min(...items.map(q=>q.p.z)),depthMax=Math.max(...items.map(q=>q.p.z));
for(const q of items){const depth=(q.p.z-depthMin)/(depthMax-depthMin||1);q.alpha*=.5+.5*depth;q.width*=.86+.2*depth;}
// Preserve every original dancer's random key; add sparse outer strokes, not a uniform halo.
for(let i=0;i<items.length;i++)items[i].motionKey=i;
const outerCount=440,baseCount=items.length;
for(let i=0;i<outerCount;i++){
 const u=sample(i,311),p=ringAt(u),a=p.angle,band=.09+sample(i,313)*.19;
 const nx=ringSign*Math.sin(a),ny=-ringSign*Math.cos(a),wisp=sample(Math.floor(u*28),317);
 const offset=S*band*(.65+wisp*.6),x=p.x+nx*offset,y=p.y+ny*offset;
 const fan=(sample(i,331)-.5)*1.5,angle=a+fan,dx=Math.cos(angle),dy=Math.sin(angle),len=S*(.14+sample(i,337)*.23);
 items.push({p:{x,y,z:p.z+(sample(i,347)-.5)*.35},tail:{x:x+dx*len,y:y+dy*len},bend:(sample(i,349)-.5)*S*.012,width:(1.4+sample(i,353)*1.8)*Math.max(.65,S/280),color:palette[Math.floor(sample(i,359)*palette.length)],alpha:.37+sample(i,367)*.35,dots:sample(i,373)<.28,bodyFraction:.25+sample(i,379)*.12,tailScale:1.15+sample(i,383)*.6,motionKey:baseCount+i,outer:true});
}
// Modest density increase: retain the first 2975 dancers and their slots byte-for-byte.
const acceptedCount=items.length,extraCount=300;
for(let i=0;i<extraCount;i++){
 const source=items[Math.floor((i+.5)*acceptedCount/extraCount)],ox=(sample(i,401)-.5)*S*.028,oy=(sample(i,409)-.5)*S*.028;
 items.push({...source,p:{...source.p,x:source.p.x+ox,y:source.p.y+oy},tail:{...source.tail,x:source.tail.x+ox,y:source.tail.y+oy},motionKey:acceptedCount+i,extra:true});
}
cv.dataset.extraStrands=String(extraCount);cv.dataset.outerStrands=String(outerCount);cv.dataset.strands=String(items.length);cv.dataset.generated=String(generated+outerCount+extraCount);console.info('Three layers: anchors, traveling cores and spiral companions:',items.length,'visible strands;',outerCount,'outer strands');
for(let itemIndex=0;itemIndex<items.length;itemIndex++){const q=items[itemIndex],index=q.motionKey;let {p,tail}=q,dx=tail.x-p.x,dy=tail.y-p.y,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
// Extend the lit body, not merely a faint tail. Keep the landing heads unchanged.
const oldBody=q.bodyFraction;q.bodyFraction=Math.min(.78,oldBody*1.95);dx*=1.22;dy*=1.22;q.tailScale=1+(q.tailScale-1)*.82;
const endX=p.x+dx*Math.max(1,q.tailScale),endY=p.y+dy*Math.max(1,q.tailScale);
const pad=Math.abs(q.bend)+q.width+2,left=Math.floor(Math.min(p.x,endX)-pad),top=Math.floor(Math.min(p.y,endY)-pad);
const sw=Math.ceil(Math.abs(endX-p.x)+2*pad),sh=Math.ceil(Math.abs(endY-p.y)+2*pad);
const image=document.createElement('canvas');image.width=Math.max(1,Math.ceil(sw*d));image.height=Math.max(1,Math.ceil(sh*d));ctx=image.getContext('2d');ctx.setTransform(d,0,0,d,-left*d,-top*d);
sprites.push({extra:!!q.extra,outer:!!q.outer,image,x:left,y:top,w:sw,h:sh,hx:p.x-left,hy:p.y-top,targetX:p.x,targetY:p.y,targetZ:p.z,baseAngle:Math.atan2(dy,dx),bodyLength:l*1.22*q.bodyFraction,oldBodyLength:l*oldBody,phase:sample(index,139)*Math.PI*2,phaseY:sample(index,157)*Math.PI*2,speed:.65+sample(index,163)*.8,orbit:.35+sample(index,167)*.65,depthPhase:sample(index,173)*Math.PI*2,delay:sample(index,151)*.55,arrival:6.0+sample(index,179)*1.3,spin:(sample(index,181)-.5)*2});
const point=u=>{const head=q.bodyFraction,v=u<=head?u:head+(u-head)*q.tailScale;return {x:p.x+dx*v+nx*q.bend*Math.sin(u*Math.PI),y:p.y+dy*v+ny*q.bend*Math.sin(u*Math.PI)}};
// A single filled tapered silhouette avoids equal-width rods and segmented alpha seams.
// Both the luminous front and the long tail fade continuously; no opaque body overlay.
const radius=q.width*.53,profile=u=>({width:Math.pow(1-u,.80),alpha:Math.pow(1-u,1.55)});
const head=point(0),end=point(1),rgb=q.color.slice(1).match(/../g).map(c=>parseInt(c,16));
const fade=ctx.createLinearGradient(head.x,head.y,end.x,end.y);
for(const u of [0,.12,.32,.55,.78,.93,1]){
 const front=smooth(1-u/.55),dim=1-u*.22,color=rgb.map(c=>Math.round((c+(255-c)*front*.40)*dim));
 const alpha=Math.min(1,q.alpha*(1+front*.75))*profile(u).alpha;
 fade.addColorStop(u,'rgba('+color.join(',')+','+alpha+')');
}
ctx.globalAlpha=1;ctx.fillStyle=fade;
if(q.dots){
 // Keep a minority of beaded trails, with the same coarse-to-fine, bright-to-dark envelope.
 for(let j=0;j<25;j++){const u=j/24,p=point(u),r=radius*.72*profile(u).width;if(r<=0)continue;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();}
}else{
 ctx.beginPath();ctx.moveTo(head.x+nx*radius,head.y+ny*radius);
 for(let j=1;j<=48;j++){const u=j/48,p=point(u),r=radius*profile(u).width;ctx.lineTo(p.x+nx*r,p.y+ny*r);}
 for(let j=47;j>=0;j--){const u=j/48,p=point(u),r=radius*profile(u).width;ctx.lineTo(p.x-nx*r,p.y-ny*r);}
 const angle=Math.atan2(dy,dx);ctx.arc(head.x,head.y,radius,angle-Math.PI/2,angle-Math.PI*1.5,true);ctx.closePath();ctx.fill();
}
ctx.globalAlpha=1;still.drawImage(image,left,top,sw,sh);
}ctx=main;
// One-to-one local matching: no strand must cross the scene to reach its original arbitrary slot.
const slots=sprites.map(q=>({x:q.targetX,y:q.targetY,z:q.targetZ,angle:q.baseAngle,outer:q.outer,extra:q.extra}));
const available=new Set(slots.map((_,i)=>i));let originalTravel=0,localTravel=0;
for(const q of sprites){
 const time=q.arrival,free=flight(q,time);originalTravel+=Math.hypot(q.targetX-free.x,q.targetY-free.y);let best=-1,cost=Infinity;
 for(const i of available){const p=slots[i];if(p.outer!==q.outer||p.extra!==q.extra)continue;const dx=p.x-free.x,dy=p.y-free.y;const c=dx*dx+dy*dy;if(c<cost){cost=c;best=i;}}
 const slot=slots[best];available.delete(best);localTravel+=Math.sqrt(cost);
 q.targetX=slot.x;q.targetY=slot.y;q.targetZ=slot.z;q.landingAngle=slot.angle;
 const before=flight(q,time-.01),after=flight(q,time+.01),speed=Math.hypot(after.x-before.x,after.y-before.y)/.02;
 preparePath(q,before,after,speed);bindBreath(q);bindTwist(q);prepareHeading(q);
}
cv.dataset.originalTravel=(originalTravel/sprites.length).toFixed(2);cv.dataset.localTravel=(localTravel/sprites.length).toFixed(2);
formationEnd=Math.max(...sprites.map(q=>q.finish));cv.dataset.formationEnd=formationEnd.toFixed(2);bindTravel();bindMeteors();frameCache=sprites.map(q=>({q}));
}
function flight(q,time){const a=q.phase+time*q.speed;return {x:W*.5+Math.sin(a)*W*.36*q.orbit+Math.sin(a*1.73+q.phaseY)*W*.10,y:H*.46+Math.sin(time*q.speed*1.27+q.phaseY)*H*.32+Math.cos(a*1.9)*H*.08,z:Math.sin(time*q.speed*.7+q.depthPhase)};}
// Build a curved path and a cumulative arc-length table once per resize.
function preparePath(q,before,after,speed){
 const start=flight(q,q.arrival),dx=q.targetX-start.x,dy=q.targetY-start.y,dist=Math.hypot(dx,dy),v=Math.max(speed,1e-9);
 const handle=Math.max(dist*.3,S*.003),vx=(after.x-before.x)/.02,vy=(after.y-before.y)/.02;
 q.path={start,cx:start.x+vx/v*handle,cy:start.y+vy/v*handle,endX:q.targetX,endY:q.targetY,table:[0],length:0,speed};
 // When initial swimming points away from home, use a rounded cubic turn instead of a quadratic hairpin.
 if(dist>1&&(vx*dx+vy*dy)/(v*dist)<-.25){const side=Math.sin(q.phaseY)>=0?1:-1,tx=vx/v,ty=vy/v;q.path.c2x=start.x+dx*.65-ty*side*dist*.32;q.path.c2y=start.y+dy*.65+tx*side*dist*.32;}
 let prev=start;for(let i=1;i<=160;i++){const p=curve(q.path,i/160);q.path.length+=Math.hypot(p.x-prev.x,p.y-prev.y);q.path.table.push(q.path.length);prev=p;}
 // No global finish deadline: a short trip takes less time, not a six-second crawl.
 const duration=Math.max(.65,Math.min(4.8,1.6*q.path.length/Math.max(speed,S*.35)));
 q.finish=q.arrival+duration;
 const ratio=speed*duration/Math.max(q.path.length,1e-9);
 // Positive velocity profile with the exact incoming speed and a zero terminal relative speed.
 q.path.k=Math.max(2,Math.ceil(ratio*2));q.path.c=Math.max(0,6*(1-ratio/(q.path.k+1)));q.path.ratio=ratio;
}
function curve(p,u){const v=1-u;if(p.c2x!==undefined)return {x:v*v*v*p.start.x+3*v*v*u*p.cx+3*v*u*u*p.c2x+u*u*u*p.endX,y:v*v*v*p.start.y+3*v*v*u*p.cy+3*v*u*u*p.c2y+u*u*u*p.endY};return {x:v*v*p.start.x+2*v*u*p.cx+u*u*p.endX,y:v*v*p.start.y+2*v*u*p.cy+u*u*p.endY};}
// Analytic curve tangents are cached during build, never generated lazily inside animation frames.
function prepareHeading(q){
 const steps=Math.ceil(q.arrival*30),dt=q.arrival/steps;let angle=0;q.flightHeadings=new Float32Array(steps+1);q.headingDt=dt;
 for(let i=0;i<=steps;i++){const t=i*dt,a=q.phase+t*q.speed,vx=q.speed*(Math.cos(a)*W*.36*q.orbit+1.73*Math.cos(a*1.73+q.phaseY)*W*.10),vy=q.speed*(1.27*Math.cos(t*q.speed*1.27+q.phaseY)*H*.32-1.9*Math.sin(a*1.9)*H*.08),target=Math.atan2(vy,vx)+Math.PI;
 if(i===0)angle=target;else{const delta=Math.atan2(Math.sin(target-angle),Math.cos(target-angle)),confidence=smooth((Math.hypot(vx,vy)-S*.015)/(S*.06));angle+=Math.max(-3.8*dt,Math.min(3.8*dt,delta*confidence));}q.flightHeadings[i]=angle;}
 q.entryHeading=q.flightHeadings[steps];
 const target=q.landingAngle;q.headingDelta=Math.atan2(Math.sin(target-q.entryHeading),Math.cos(target-q.entryHeading));
 q.cosBase=Math.cos(q.baseAngle);q.sinBase=Math.sin(q.baseAngle);
}
// Reuse 120 existing anchor strands as six directional arrivals; no particle count increase.
function bindMeteors(){
 for(const q of sprites)q.meteor=null;
 const cx=W*.5,cy=H*.46,pi=Math.PI;
 const packets=[
  {name:'north-east',angle:-.78,start:7.05,duration:3.55,a:[W+S*.20,H*.04-S*.08],b:[W*.91,H*.12],c:[W*.77,H*.26]},
  {name:'north-west',angle:-2.36,start:7.35,duration:3.75,a:[-S*.20,H*.05-S*.08],b:[W*.09,H*.13],c:[W*.23,H*.27]},
  {name:'east',angle:-.08,start:7.62,duration:3.35,a:[W+S*.25,H*.40],b:[W*.92,H*.39],c:[W*.78,H*.43]},
  {name:'west',angle:3.22,start:7.92,duration:3.45,a:[-S*.25,H*.43],b:[W*.08,H*.44],c:[W*.22,H*.48]},
  {name:'south-east',angle:.78,start:8.18,duration:3.90,a:[W+S*.22,H*.91],b:[W*.91,H*.80],c:[W*.77,H*.66]},
  {name:'south-west',angle:2.36,start:8.45,duration:4.05,a:[-S*.22,H*.92],b:[W*.09,H*.80],c:[W*.23,H*.65]}
 ];
 const anchors=sprites.filter(q=>q.travel.mode==='anchor'),used=new Set();let serial=0;
 for(let g=0;g<packets.length;g++){
  const packet=packets[g],ranked=anchors.filter(q=>!used.has(q)).sort((a,b)=>{
   const aa=Math.atan2(a.targetY-cy,a.targetX-cx),bb=Math.atan2(b.targetY-cy,b.targetX-cx);
   const da=Math.abs(Math.atan2(Math.sin(aa-packet.angle),Math.cos(aa-packet.angle)));
   const db=Math.abs(Math.atan2(Math.sin(bb-packet.angle),Math.cos(bb-packet.angle)));return da-db;
  }).slice(0,20);
  for(let lane=0;lane<ranked.length;lane++){
   const q=ranked[lane];used.add(q);const stagger=(lane%5)*.055+Math.floor(lane/5)*.018,spread=(lane/19-.5)*S*.045;
   const targetAngle=q.entryHeading+q.headingDelta,entryAngle=Math.atan2(-(packet.b[1]-packet.a[1]),-(packet.b[0]-packet.a[0]));
   const winding=Math.round((targetAngle-entryAngle)/(Math.PI*2))*Math.PI*2;
   q.meteor={start:packet.start+stagger,duration:packet.duration+(lane%3)*.08,group:g,lane,serial:serial++,name:packet.name,entryAngle,winding,leader:lane===0,ox:spread,oy:Math.sin(lane*2.4+g)*S*.018,a:{x:packet.a[0],y:packet.a[1]},b:{x:packet.b[0],y:packet.b[1]},c:{x:packet.c[0]+spread*.4,y:packet.c[1]+Math.sin(lane)*S*.012},d:{x:q.targetX,y:q.targetY}};
  }
 }
 meteorEnd=Math.max(...anchors.filter(q=>q.meteor).map(q=>q.meteor.start+q.meteor.duration));cv.dataset.meteorStrands=String(used.size);cv.dataset.meteorPackets=String(packets.length);cv.dataset.meteorEnd=meteorEnd.toFixed(2);
}
function meteorFrame(v,t){
 const m=v.q.meteor;v.meteorAlpha=1;v.meteorLength=1;v.meteorMix=1;
 if(!m||t<6||t>=m.start+m.duration)return;
 if(t<m.start){v.meteorAlpha=1-smooth((t-6)/.7);return;}
 const u=clamp((t-m.start)/m.duration),k=1-u;
 const x=k*k*k*m.a.x+3*k*k*u*m.b.x+3*k*u*u*m.c.x+u*u*u*m.d.x+m.ox;
 const y=k*k*k*m.a.y+3*k*k*u*m.b.y+3*k*u*u*m.c.y+u*u*u*m.d.y+m.oy;
 const dx=3*k*k*(m.b.x-m.a.x)+6*k*u*(m.c.x-m.b.x)+3*u*u*(m.d.x-m.c.x);
 const dy=3*k*k*(m.b.y-m.a.y)+6*k*u*(m.c.y-m.b.y)+3*u*u*(m.d.y-m.c.y);
 // Keep one deterministic 2π branch through the merge; no per-frame shortest-angle snap.
 const h=clamp((u-.45)/.55),mix=h*h*h*(10+h*(-15+6*h)),raw=Math.atan2(-dy,-dx),heading=m.entryAngle+Math.atan2(Math.sin(raw-m.entryAngle),Math.cos(raw-m.entryAngle))+m.winding-v.q.baseAngle,delta=v.rotation-heading;
 v.x=x*(1-mix)+v.x*mix;v.y=y*(1-mix)+v.y*mix;v.rotation=heading+delta*mix;v.z=.35*(1-mix)+v.z*mix;
 v.foreshorten=1*(1-mix)+v.foreshorten*mix;v.breathScale=1*(1-mix)+v.breathScale*mix;v.depthFlow*=mix;v.cusp*=mix;v.settle=1*(1-mix)+v.settle*mix;
 v.meteorAlpha=smooth(u/.11)*(m.leader?1:(.38+.62*mix));v.meteorLength=1+(1-mix)*1.4;v.meteorMix=mix;
}
function strandAfterglow(q,t){
 const age=t-meteorEnd-.22,u=clamp(age/2.3);if(age<=0||age>=2.3)return 0;
 const center=u*1.16-.08,d=Math.abs(q.ringU-center),band=smooth(1-d/.085),envelope=smooth(u/.12)*(1-smooth((u-.86)/.14));
 return band*envelope*.32;
}
function stageCaption(t){
 const start=Math.max(formationEnd,meteorEnd)+.15,opacity=reduced.matches?1:smooth((t-start)/1.6),rounded=Math.round(opacity*1000)/1000;
 if(caption&&rounded!==captionOpacity){caption.style.opacity=String(rounded);captionOpacity=rounded;}
 cv.dataset.captionOpacity=String(rounded);
}
function draw(t){
stageCaption(t);main.setTransform(pixelRatio,0,0,pixelRatio,0,0);main.clearRect(0,0,W,H);main.globalAlpha=1;main.globalCompositeOperation='source-over';
if(reduced.matches){main.drawImage(stage,0,0,W,H);cv.dataset.phase='complete';return;}
// Each strand follows its own crossing orbit before independently steering home.
const frame=frameCache;
for(let index=0;index<sprites.length;index++){const q=sprites[index];
 // Quintic blends have zero first/second derivative at both ends.
 const ease=v=>{v=clamp(v);return v*v*v*(10+v*(-15+6*v));};
 // Different capture times keep the free-flight character instead of a synchronized morph.
 const settle=ease((t-q.arrival)/(q.finish-q.arrival));
 function position(time){
  if(time<=q.arrival)return flight(q,time);if(time>=q.finish)return {x:q.targetX,y:q.targetY,z:q.targetZ};
  const path=q.path,duration=q.finish-q.arrival,u=clamp((time-q.arrival)/duration);
  // Integrate positive speed over time, then invert the sampled arc-length table.
  const fraction=clamp(path.ratio*(1-Math.pow(1-u,path.k+1))/(path.k+1)+path.c*(u*u/2-u*u*u/3));
  const distance=fraction*path.length,table=path.table;let lo=0,hi=160;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(table[mid]<distance)lo=mid;else hi=mid;}
  const span=table[hi]-table[lo],v=(lo+(span?(distance-table[lo])/span:0))/160,point=curve(path,v);
  return {x:point.x,y:point.y,z:path.start.z+(q.targetZ-path.start.z)*fraction};
 }
 const p=position(t);let heading=q.entryHeading;
 if(t<q.arrival){const at=t/q.headingDt,i=Math.min(q.flightHeadings.length-2,Math.floor(at)),f=at-i;heading=q.flightHeadings[i]*(1-f)+q.flightHeadings[i+1]*f;}
 let x=p.x,y=p.y;
 // A small common radial breath, never an angular orbit. It fades in during landing.
 const moving=breathing(q,t),flow=moving.flow,clock=t*1.12*q.speed+q.phase,travel=transport(q,t),travelBlend=travel.blend;
 // The figure-eight is LOCAL: front/back crossing within a small patch of the heart.
 const spread=q.outer?1.12:1,tw=q.twist,w=tw.weight,phi=t*.98+tw.phase;
 const randomAlong=(Math.sin(clock)*.075+Math.sin(clock*1.71+q.phaseY)*.012)*spread;
 const randomAcross=Math.sin(clock*.71+q.phaseY)*.032*spread;
 const ribbonAlong=Math.sin(phi)*.062,ribbonAcross=Math.sin(phi*2)*.033;
 const a=q.landingAngle+w*tw.axis,quiet=1-travelBlend*.80,along=S*((1-w)*randomAlong+w*ribbonAlong)*.72*quiet,across=S*((1-w)*randomAcross+w*ribbonAcross)*.72*quiet;
 const localDepthFlow=flow*((1-w)*Math.sin(clock*.83+q.depthPhase)*.32+w*Math.cos(phi)*.38),depthFlow=localDepthFlow*(1-travel.helix)+(travel.helixDepth||0);
 // A rolling half-turn travels through each patch; intervening strands retain individual swimming.
 const randomTurn=Math.sin(clock*.80)*.52+Math.sin(clock*1.37+q.phaseY)*.10;
 const ribbonTurn=tw.axis*.55+Math.sin(phi)*.85+Math.sin(phi*2)*.12;
 const turn=flow*((1-w)*randomTurn+w*ribbonTurn)*(1-travelBlend)+travel.angle*travelBlend;
 const localPitch=flow*((1-w)*Math.sin(clock*.83+q.depthPhase)*.96+w*Math.sin(phi+.65)*1.02),pitch=localPitch*(1-travel.helix)+(travel.helixPitch||0),foreshorten=Math.cos(pitch);
 x+=moving.x-q.targetX+flow*moving.scale*(Math.cos(a)*along-Math.sin(a)*across)+depthFlow*S*.025;
 y+=moving.y-q.targetY+flow*moving.scale*(Math.sin(a)*along+Math.cos(a)*across)-depthFlow*S*.012;
 // Move only the selected third, preserving breathing and exact zero displacement at entry.
 if(q.travel.active&&travelBlend>0){x+=(travel.x-q.targetX)*moving.scale;y+=(travel.y-q.targetY)*moving.scale;}
 // A short landing must not squeeze one or more complete spins into 0.28 seconds.
 const u=clamp((t-q.arrival)/(q.finish-q.arrival)),align=smooth(u);
 const baseRotation=t<q.arrival?heading-q.baseAngle:q.entryHeading-q.baseAngle+q.headingDelta*align;
 const v=frame[index];Object.assign(v,{q,x,y,rotation:baseRotation+Math.sin(t*q.speed+q.phase)*.2*(1-settle)+turn,z:p.z*(1-settle)+(moving.z+(q.travel.active?(travel.z-moving.z)*travelBlend:0)+depthFlow)*settle,depthFlow,foreshorten,pitch,turn,travelBlend,travelShift:travel.shift,helix:travel.helix,helixDepth:travel.helixDepth||0,cusp:travel.cusp||0,detour:travel.detour||0,twistWeight:w,breathScale:moving.scale,settle});
}
for(const v of frame)meteorFrame(v,t);
const ordered=frame.slice().sort((a,b)=>a.z-b.z);
 for(const v of ordered){const q=v.q;
 main.globalAlpha=smooth((t-q.delay)/.75)*(.65+.35*(v.z+1)/2)*(1-v.settle)+v.settle;
 main.globalAlpha*=(1-Math.max(0,-v.depthFlow)*.8)*v.meteorAlpha;
 if(main.globalAlpha<.002)continue;
  // One affine transform replaces save/translate/3 rotates/2 scales/restore per strand.
 const depthScale=(1+v.z*.13*(1-v.settle)+v.depthFlow*.18*v.settle)*v.breathScale;
 const len=v.foreshorten*(1-v.cusp*v.settle*.24)*v.meteorLength,co=Math.cos(v.rotation),si=Math.sin(v.rotation),cb=q.cosBase,sb=q.sinBase;
 const aa=len*cb*cb+sb*sb,bb=(len-1)*cb*sb,dd=len*sb*sb+cb*cb;
 const ma=depthScale*(co*aa-si*bb),mb=depthScale*(si*aa+co*bb),mc=depthScale*(co*bb-si*dd),md=depthScale*(si*bb+co*dd);
 main.globalAlpha*=1-v.cusp*v.settle*.12;
 main.setTransform(pixelRatio*ma,pixelRatio*mb,pixelRatio*mc,pixelRatio*md,pixelRatio*v.x,pixelRatio*v.y);
 main.drawImage(q.image,-q.hx,-q.hy,q.w,q.h);
 const glow=strandAfterglow(q,t);if(glow>.001){const alpha=main.globalAlpha;main.globalCompositeOperation='lighter';main.globalAlpha=alpha*glow;main.drawImage(q.image,-q.hx,-q.hy,q.w,q.h);main.globalCompositeOperation='source-over';main.globalAlpha=alpha;}
}
main.globalAlpha=1;
cv.dataset.phase=t<6?'dance':t<formationEnd?'gather':'flow';cv.dataset.motion='six-direction-constellation-with-afterglow';
}

function tick(now){if(!running||destroyed)return;if(last)elapsed+=Math.min(.1,(now-last)/1000);last=now;draw(elapsed);raf=requestAnimationFrame(tick);}
function stop(){running=false;last=0;if(raf)cancelAnimationFrame(raf);raf=0;}
function resume(){if(!enabled||running||destroyed||document.hidden||reduced.matches)return;running=true;last=0;raf=requestAnimationFrame(tick);}
function park(){enabled=false;stop();}
function restart(){enabled=true;stop();elapsed=0;draw(reduced.matches?14:0);resume();}
function resize(){build();draw(reduced.matches?14:elapsed);}
function visibility(){if(document.hidden)stop();else resume();}
function preference(){stop();if(reduced.matches)draw(14);else{draw(elapsed);resume();}}
function seek(seconds){stop();elapsed=Math.max(0,Number(seconds)||0);draw(elapsed);}
function destroy(){stop();destroyed=true;removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',preference);sprites=[];stage.width=stage.height=0;}
addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',preference);
build();if(enabled)restart();else draw(reduced.matches?14:0);
return {stop,park,restart,resume,render:function(){draw(elapsed)},resize,destroy,seek,getState:function(){return {elapsed,running,strands:sprites.length}}};

};
