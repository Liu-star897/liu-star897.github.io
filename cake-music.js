/* Cake scene owns Celebrate; replay changes the scene, never the audio position. */
(function(){
'use strict';
if(new URLSearchParams(location.search).get('embed')==='1')return;
var audio=document.createElement('audio'),button=document.createElement('button');
audio.id='cakeBgm';audio.src='bgm/celebrate.mp3?v=20261202';audio.loop=true;audio.preload='auto';audio.setAttribute('playsinline','');
button.id='cakeMusic';button.type='button';button.style.cssText='position:fixed;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));z-index:30;min-width:44px;min-height:44px;padding:10px 14px;border-radius:28px;border:1px solid #ffc0df55;background:#160e25bb;color:#f7dcec;cursor:pointer;font:14px serif';
document.body.appendChild(audio);document.body.appendChild(button);
var off=false,gone=false,pending=false,blocked=false,failed=false,serial=0,rampTimer=null;
/* 进入蛋糕场景时从前奏之后开始：第 9 秒。只对齐一次，循环与重播不动播放位置。 */
var START_AT=9,seeded=false;
function seedStart(){
 if(seeded)return;
 try{if(audio.readyState<1||!isFinite(audio.duration)||audio.duration<=START_AT)return;audio.currentTime=START_AT;seeded=true;}catch(e){}
}
audio.addEventListener('loadedmetadata',seedStart);
audio.addEventListener('canplay',seedStart);
audio.addEventListener('playing',seedStart);
function ping(state){if(parent!==window)parent.postMessage({dshCakeBgm:state},location.protocol==='file:'?'*':location.origin);}
function paint(on){button.textContent=failed?'♪ 重试音乐':on?'♪':'♪ 播放音乐';button.title=on?'暂停音乐':'播放 Celebrate';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(on));button.style.opacity=off?'.6':'1';}
function clearRamp(){clearInterval(rampTimer);rampTimer=null;}
function fade(ms){clearRamp();var start=performance.now(),from=audio.volume;rampTimer=setInterval(function(){var u=Math.min(1,(performance.now()-start)/ms);audio.volume=from+(.4-from)*u;if(u===1)clearRamp();},40);}
function pause(){serial++;pending=false;clearRamp();audio.pause();ping('off');paint(false);}
function play(){
 if(off||gone||document.hidden||pending)return;
 if(!audio.paused&&!blocked){paint(true);return;}
 var id=++serial;pending=true;blocked=false;failed=false;audio.volume=0;audio.muted=false;seedStart();var p;
 try{p=audio.play();}catch(e){reject();return;}
 function reject(){if(id!==serial)return;pending=false;blocked=true;paint(false);}
 function ready(){if(id!==serial)return;pending=false;if(off||gone||document.hidden){pause();return;}blocked=false;seedStart();paint(true);ping('on');fade(1500);}
 if(p&&p.then)p.then(ready).catch(reject);else ready();
}
function kick(e){if(e&&e.target===button)return;if(!off&&(blocked||audio.paused))play();}
button.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(!off&&!audio.paused){off=true;pause();}else{off=false;if(failed){failed=false;audio.load();}play();}});
for(var type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,kick,true);
audio.addEventListener('error',function(){serial++;pending=false;blocked=true;failed=true;clearRamp();paint(false);});
document.addEventListener('visibilitychange',function(){if(document.hidden)pause();else play();});
addEventListener('pagehide',function(){gone=true;pause();});addEventListener('pageshow',function(){gone=false;play();});
paint(false);play();
})();
