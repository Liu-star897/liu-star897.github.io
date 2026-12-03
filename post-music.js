/* Post office owns its own song; leaving the scene pauses it, coming back resumes. */
(function(){
'use strict';
if(new URLSearchParams(location.search).get('embed')==='1')return;
var audio=document.createElement('audio'),button=document.createElement('button');
audio.id='postBgm';audio.src='bgm/haebollae.mp3?v=20261203';audio.loop=true;audio.preload='auto';audio.setAttribute('playsinline','');
button.id='postMusic';button.type='button';button.style.cssText='position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:30;min-width:40px;min-height:40px;padding:8px 12px;border-radius:24px;border:1px solid #eac58b44;background:#101a2fbb;color:#e9dcbe;cursor:pointer;font:14px serif';
document.body.appendChild(audio);document.body.appendChild(button);
var off=false,gone=false,pending=false,blocked=false,failed=false,serial=0,rampTimer=null;
var TARGET=.5;
function ping(state){if(parent!==window)parent.postMessage({dshPostBgm:state},location.protocol==='file:'?'*':location.origin);}
function paint(on){button.textContent=failed?'♪ 重试':on?'♪':'♪ 播放音乐';button.title=on?'暂停音乐':'播放音乐';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(on));button.style.opacity=off?'.55':'1';}
function clearRamp(){clearInterval(rampTimer);rampTimer=null;}
function fade(ms){clearRamp();var start=performance.now(),from=audio.volume;rampTimer=setInterval(function(){var u=Math.min(1,(performance.now()-start)/ms);audio.volume=from+(TARGET-from)*u;if(u===1)clearRamp();},40);}
function pause(){serial++;pending=false;clearRamp();audio.pause();ping('off');paint(false);}
function play(){
 if(off||gone||document.hidden||pending)return;
 if(!audio.paused&&!blocked){paint(true);return;}
 var id=++serial;pending=true;blocked=false;failed=false;audio.volume=0;audio.muted=false;var p;
 try{p=audio.play();}catch(e){reject();return;}
 function reject(){if(id!==serial)return;pending=false;blocked=true;paint(false);}
 function ready(){if(id!==serial)return;pending=false;if(off||gone||document.hidden){pause();return;}blocked=false;paint(true);ping('on');fade(1500);}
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
