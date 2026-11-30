/* Accepted static reference study, integrated without changing its seeded geometry or palette. */
window.DSHHeartBundles=function(opts){
opts=opts||{};

'use strict';
const cv=opts.canvas||document.getElementById('cv'),ctx=cv.getContext('2d');
let seed=729;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}function between(a,b){return a+(b-a)*rand()}
const palette=['#cd91ae','#d9a3bc','#b47d9e','#94658f','#b68fb3','#795779','#6f587c','#d8b3c6','#bb98b1'];
function heart(t){return {x:16*Math.sin(t)**3/17,y:(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17}}
function geometry(t){const p=heart(t),a=heart(t-.002),b=heart(t+.002),dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return {x:p.x,y:p.y,nx:-dy/l,ny:dx/l,tx:dx/l,ty:dy/l}}
function project(x,y,z,S,W,H){const ry=-.24,rx=.12;let X=x*Math.cos(ry)+z*Math.sin(ry),Z=-x*Math.sin(ry)+z*Math.cos(ry),Y=y*Math.cos(rx)-Z*Math.sin(rx);Z=y*Math.sin(rx)+Z*Math.cos(rx);const f=3.8/(3.8-Z);return {x:W*.5+X*S*f,y:H*.46-Y*S*f,z:Z,f}}
function render(){seed=729;const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(devicePixelRatio||1,2);cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,W,H);const S=Math.min(W*.30,H*.37),items=[];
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
for(const q of items){let {p,tail}=q,dx=tail.x-p.x,dy=tail.y-p.y,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;
const point=u=>{const head=q.bodyFraction,v=u<=head?u:head+(u-head)*q.tailScale;return {x:p.x+dx*v+nx*q.bend*Math.sin(u*Math.PI),y:p.y+dy*v+ny*q.bend*Math.sin(u*Math.PI)}};
ctx.lineCap='round';ctx.lineJoin='round';
if(q.dots){for(let j=0;j<17;j++){let u=j/16,v=point(u);ctx.globalAlpha=q.alpha*(1-u*.85);ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(v.x,v.y,Math.max(.25,q.width*.4*(1-u*.8)),0,Math.PI*2);ctx.fill()}}
else{for(let j=11;j>=0;j--){let u=j/12,a=point(u),b=point((j+1)/12);ctx.globalAlpha=q.alpha*(1-u*.94);ctx.strokeStyle=q.color;ctx.lineWidth=Math.max(.3,q.width*(1-u*.92));ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
// Opaque rounded head, short enough to remain a discrete particle.
const a=point(0),b=point(q.bodyFraction);ctx.globalAlpha=q.alpha;ctx.strokeStyle=q.color;ctx.lineWidth=q.width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
}ctx.globalAlpha=1;
}addEventListener('resize',render);render();
return {stop:function(){},restart:render,render:render,resize:render,destroy:function(){removeEventListener('resize',render);ctx.clearRect(0,0,cv.width,cv.height);}};

};
