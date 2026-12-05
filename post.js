(() => {
'use strict';
const KEY = 'birthday.starPost.v1';
// 清理交付前的试写记录，仅执行一次；之后新写的信照常保存。
try {
 const resetKey = 'birthday.starPost.reset.20261205';
 if (!localStorage.getItem(resetKey)) {
  localStorage.removeItem(KEY);
  localStorage.setItem(resetKey, '1');
 }
} catch (error) {}
const THEMES = [
 {id:'curiosity',name:'好奇',x:21,y:36,line:'愿我还会为没见过的风景停下脚步。'},
 {id:'courage',name:'勇气',x:46,y:17,line:'愿我有勇气，慢慢靠近想做的事。'},
 {id:'ease',name:'自在',x:77,y:30,line:'愿我可以按自己的节奏生活。'},
 {id:'joy',name:'快乐',x:81,y:66,line:'愿寻常日子里，也有小小的快乐。'},
 {id:'meeting',name:'相遇',x:54,y:77,line:'愿我遇见友善的人，也善待自己。'},
 {id:'blank',name:'留白',x:29,y:69,line:'愿我允许未来，有一些尚未写好的空白。'}
];
const SEALS = {star:'✧',moon:'☾',flower:'❀'};
const STEPS = ['welcome','choose','connect','write','preview','done'];
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const node=document.createElement(tag); if(text!==undefined) node.textContent=text; if(cls) node.className=cls; return node; };
const theme = id => THEMES.find(t=>t.id===id);
const starCount = letter => letter.starCount === 4 ? 4 : 3;
const starWord = letter => starCount(letter) === 4 ? '四' : '三';
const closedConstellation = letter => starCount(letter) === 4 && letter.order.length === 4;
const constellationPath = letter => letter.order.map((id,i)=>{const t=theme(id);return (i?'L':'M')+(t.x*10)+' '+(t.y*5);}).join(' ') + (closedConstellation(letter)?' Z':'');
const empty = () => ({starCount:4,selected:[],notes:{},order:[],body:'',seal:'star',constellationName:'',step:'choose'});
const suggestedName = letter => letter.selected.includes('courage')?'小小勇气座':letter.selected.includes('ease')||letter.selected.includes('blank')?'慢慢来座':letter.selected.includes('joy')?'小小欢喜座':'温柔启程座';
const constellationName = letter => letter.constellationName?.trim() || suggestedName(letter);
let caret=0, draftUnstored=false;
const leavingRisksContent = () => !!(current&&!current.saved) || (draftUnstored&&['choose','connect','write','preview'].includes(step));
let activeStar=null, archiveCurrent=null, lineFrame=0, lineLast=0, lineElapsed=0, lineAnimating=false;
const emptyStore = () => ({version:1,draft:null,letters:[]});
let store=emptyStore(), draft=empty(), step='welcome', current=null, corruptRaw=null, storageBroken=false;
let flight=null, frame=0, lastFrame=0, elapsed=0, promptIndex=0, txtURL=null;
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
const isObj = v => v!==null && typeof v==='object' && !Array.isArray(v);
function validDraft(v) {
 return isObj(v) && (v.starCount===undefined || v.starCount===3 || v.starCount===4) && (v.constellationName===undefined || (typeof v.constellationName==='string' && v.constellationName.length<=12)) && Array.isArray(v.selected) && v.selected.length<=starCount(v) && new Set(v.selected).size===v.selected.length && v.selected.every(id=>!!theme(id)) && isObj(v.notes) && Object.keys(v.notes).every(id=>!!theme(id) && typeof v.notes[id]==='string' && v.notes[id].length<=120) && Array.isArray(v.order) && v.order.length<=starCount(v) && new Set(v.order).size===v.order.length && v.order.every(id=>v.selected.includes(id)) && typeof v.body==='string' && v.body.length<=1200 && Object.hasOwn(SEALS,v.seal) && ['choose','connect','write','preview'].includes(v.step) && (v.step==='choose' || v.selected.length===starCount(v)) && (!['write','preview'].includes(v.step) || v.order.length===starCount(v));
}
function validLetter(v) {
 return validDraft({...v,step:'preview'}) && typeof v.id==='string' && v.id.length>0 && v.id.length<100 && typeof v.date==='string' && Number.isFinite(Date.parse(v.date));
}
function parseStore(raw) {
 if(raw===null) return emptyStore();
 if(raw.length>1000000) throw new Error('存档大小异常');
 const v=JSON.parse(raw);
 if(!isObj(v)||v.version!==1||!Array.isArray(v.letters)||v.letters.length>10||!v.letters.every(validLetter)||new Set(v.letters.map(l=>l.id)).size!==v.letters.length||(v.draft!==null&&!validDraft(v.draft))) throw new Error('存档结构异常');
 return v;
}
function status(text) { $('storage-status').textContent=text; }
function loadStore() {
 try { const raw=localStorage.getItem(KEY); try {store=parseStore(raw);} catch(error) {corruptRaw=raw;storageBroken=true;status('本机存档损坏或版本不兼容，原记录未被覆盖。本次仍可写信、下载；请先备份再重建。');$('repair-storage').hidden=false;} }
 catch(error) {storageBroken=true;status('浏览器拒绝读取存储。本次可写信和下载，但刷新后可能丢失，请下载留存。');}
 updateCount();
}
function latestStore() {
 const raw=localStorage.getItem(KEY);
 try {return parseStore(raw);} catch(error) {corruptRaw=raw;storageBroken=true;$('repair-storage').hidden=false;throw new Error('存档发生变化且无法读取，已停止覆盖。');}
}
function commit(next, message) {
 const encoded=JSON.stringify(next);
 localStorage.setItem(KEY,encoded);
 if(localStorage.getItem(KEY)!==encoded) throw new Error('写入未通过核对');
 store=next;updateCount(); if(message) status(message); return true;
}
function saveDraft() {
 draft.step=['choose','connect','write','preview'].includes(step)?step:draft.step;
 if(storageBroken) {draftUnstored=true;return false;}
 try {const next=latestStore();next.draft=JSON.parse(JSON.stringify(draft));const saved=commit(next,'草稿已保存在当前浏览器。');draftUnstored=!saved;return saved;}
 catch(error) {draftUnstored=true;status('草稿保存失败：可能是存储空间不足或浏览器限制。内容仍在当前页面，请在完成后下载信件。');return false;}
}
function updateCount() { $('mail-count').textContent=String(store.letters.length);$('resume').hidden=!store.draft; }
function showStep(next, focus=true) {
 step=next;document.body.dataset.step=next;
 if(next==='done'){try{if(window.BirthdayProgress)window.BirthdayProgress.mark('post');}catch(e){}}
 STEPS.forEach(id=>{$(id).hidden=id!==next;});
 $('sky-caption').textContent=next==='connect'?'依次点'+starWord(draft)+'颗星，连起「'+constellationName(draft)+'」。':next==='done'?constellationName(draft)+' · 十九岁寄出的微光':'为明年的自己，留下一个小小的星座。';
 $('star-float').hidden=next!=='choose';
 if(next==='write') renderPaper();
 renderSky();
 if(focus) { const title=$(next).querySelector('h2');title.focus({preventScroll:true});if(window.matchMedia('(orientation: portrait)').matches || ['write','preview'].includes(next)) $('desk-panel').scrollIntoView({block:next==='write'?'start':'nearest',behavior:motion.matches?'auto':'smooth'}); }
}
function fitStarLabels(root){
 const stage=$('sky-stage');if(!stage||!root)return;
 const box=stage.getBoundingClientRect();if(!box.width)return;
 const items=[...root.children].filter(b=>b.lastElementChild);
 if(!items.length)return;
 const centre=b=>{const r=b.querySelector('.spark').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
 const points=new Map(items.map(b=>[b.dataset.theme,centre(b)]));
 const order=draft.order.filter(id=>points.has(id));
 const segs=[];
 if(order.length>1){for(let i=0;i<order.length;i++){const a=points.get(order[i]),c=points.get(order[(i+1)%order.length]);if(a&&c&&(i<order.length-1||order.length>2))segs.push([a,c]);}}
 const focus=order.length?order.map(id=>points.get(id)):[...points.values()];
 const cx=focus.reduce((s,p)=>s+p.x,0)/focus.length;
 const crosses=(rect,seg)=>{
  for(let k=0;k<=32;k++){
   const x=seg[0].x+(seg[1].x-seg[0].x)*k/32,y=seg[0].y+(seg[1].y-seg[0].y)*k/32;
   if(x>rect.left-3&&x<rect.right+3&&y>rect.top-3&&y<rect.bottom+3)return true;
  }
  return false;
 };
 // Measure labels together; candidate placement below uses the same geometry
 // without forcing a style/layout flush for every side/offset combination.
 items.forEach(b=>{b.dataset.side='right';b.lastElementChild.style.setProperty('--dx','0px');b.lastElementChild.style.setProperty('--dy','0px');});
 const labels=new Map(items.map(b=>[b,b.lastElementChild.getBoundingClientRect()]));
 items.forEach(b=>{
  const p=points.get(b.dataset.theme),base=labels.get(b);
  const pref=p.x<=cx?'left':'right';
  let best=null;
  const label=b.lastElementChild;
  [pref,pref==='left'?'right':'left'].forEach(side=>{
   [36,50,64,80,96].forEach(dx=>{
    [0,-10,10,-20,20,-30,30,-40,40,-50,50,-60,60].forEach(dy=>{
     const left=side==='left'?base.left-dx-base.width:base.left+dx;
     const rect={left,right:left+base.width,top:base.top+dy,bottom:base.bottom+dy};
     const outside=rect.left<box.left+2||rect.right>box.right-2||rect.top<box.top+2||rect.bottom>box.bottom-2;
     const hits=segs.reduce((n,seg)=>n+(crosses(rect,seg)?1:0),0);
     const score=hits*100+(outside?1000:0)+(side===pref?0:6)+Math.abs(dy)*0.15+(dx-36)*0.1;
     if(!best||score<best.score)best={side,dx,dy,score};
    });
   });
  });
  b.dataset.side=best.side;
  label.style.setProperty('--dx',best.dx+'px');
  label.style.setProperty('--dy',best.dy+'px');
 });
}
function renderSky() {
 const root=$('theme-stars');root.replaceChildren();
 THEMES.forEach(t=>{
  const chosen=draft.selected.includes(t.id), linked=draft.order.includes(t.id);
  const b=el('button',undefined,'theme-star'+(linked?' linked':'')+(['connect','write','preview','done'].includes(step)&&!chosen?' dim':''));
  b.type='button';b.dataset.theme=t.id;b.style.left=t.x+'%';b.style.top=t.y+'%';b.dataset.side=t.x<50?'left':'right';b.setAttribute('aria-pressed',String(chosen));
  b.setAttribute('aria-label',t.name+(step==='connect'?(linked?'，已连线':'，点击连线'):(chosen?'，已选择':'，选择主题星')));
  b.append(el('span','✦','spark'),el('span',t.name+(step==='connect'&&linked?' · '+(draft.order.indexOf(t.id)+1):'')));
  b.disabled=!['choose','connect'].includes(step)|| (step==='connect'&&(!chosen||linked));
  b.addEventListener('click',()=>{ if(step==='choose') toggleStar(t.id);else if(step==='connect') connectStar(t.id); });root.append(b);
 });
 fitStarLabels(root);
 // Shared geometry keeps legacy three-star maps open and closes completed four-star maps.
 $('constellation').setAttribute('d',constellationPath(draft));
 document.body.classList.toggle('constellation-ready',draft.order.length===starCount(draft));
 renderFloat();
}
function toggleStar(id) {
 if(draft.selected.includes(id)) {draft.selected=draft.selected.filter(x=>x!==id);delete draft.notes[id];}
 else if(draft.selected.length<starCount(draft)) {draft.selected.push(id);draft.notes[id]=theme(id).line;}
 else {$('choose-hint').textContent='已经选好'+starWord(draft)+'颗了。可以先取消一颗，再选新的。';return;}
 clearLine();$('theme-stars').classList.remove('breathe');draft.order=[];activeStar=draft.selected.includes(id)?id:(draft.selected.at(-1)||null);renderSky();renderNotes();saveDraft();
 const star=[...$('theme-stars').children].find(b=>b.getAttribute('aria-label').startsWith(theme(id).name));if(star)star.focus({preventScroll:true});
}
function renderFloat() {
 const root=$('star-float');
 const t=theme(activeStar);root.hidden=step!=='choose'||!t||!draft.selected.includes(t.id);if(root.hidden)return;
 const sky=$('sky-stage');const maxLeft=Math.max(4,sky.clientWidth-root.offsetWidth-4);root.style.left=Math.max(4,Math.min(maxLeft,sky.clientWidth*(t.x-12)/100))+'px';root.style.top=(t.y>52?t.y-37:t.y+12)+'%';
 let title=root.querySelector('strong'),sentence=root.querySelector(':scope > span');if(!title){title=el('strong');sentence=el('span');root.prepend(title,sentence);}title.textContent=t.name;sentence.textContent=draft.notes[t.id]||'只留一个词，也很好。';
}
function renderNotes() {
 const root=$('star-notes');root.replaceChildren();
 const word=starWord(draft);$('choose').querySelector('.folio').textContent='01 / 选择'+word+'颗星';$('choose').querySelector('h2').textContent='把喜欢的'+word+'个词，留在天空';$('connect').querySelector('h2').textContent='依次点亮这'+word+'颗星';$('desk-dial').textContent=Array(starCount(draft)).fill('✧').join(' · ');
 if(!draft.selected.includes(activeStar))activeStar=draft.selected.at(-1)||null;
 draft.selected.forEach(id=>{const b=el('button',theme(id).name,'note-tab');b.type='button';b.setAttribute('aria-pressed',String(activeStar===id));b.addEventListener('click',()=>{activeStar=id;renderFloat();renderNotes();});root.append(b);});
 const id=activeStar;
 if(id&&draft.selected.includes(id)){
  const t=theme(id),row=el('div',undefined,'note-row'),label=el('label',t.name+'星愿'),select=el('select');
  select.id='note-mode-'+id;label.htmlFor=select.id;select.setAttribute('aria-label',t.name+'星的一句话');
  [['preset','用这句祝愿'],['custom','自己写一句'],['none','只留主题词']].forEach(([value,text])=>{const o=el('option',text);o.value=value;select.append(o);});
  const value=draft.notes[id]||'';select.value=value===t.line?'preset':value?'custom':'none';
  const input=el('input');input.type='text';input.maxLength=120;input.placeholder='给这颗星一句话';input.setAttribute('aria-label',t.name+'星的自写句子，最多120字');input.value=select.value==='custom'?value:'';input.hidden=select.value!=='custom';
  select.addEventListener('change',()=>{input.hidden=select.value!=='custom';draft.notes[id]=select.value==='preset'?t.line:select.value==='custom'?input.value:'';renderFloat();saveDraft();if(select.value==='custom')input.focus();});
  input.addEventListener('input',()=>{draft.notes[id]=input.value.slice(0,120);renderFloat();saveDraft();});row.dataset.theme=id;row.append(label,select,input);$('star-float').querySelector('.note-row')?.remove();$('star-float').append(row);renderFloat();
 }
 $('selection-count').textContent='已选 '+draft.selected.length+' / '+starCount(draft);$('to-connect').disabled=draft.selected.length!==starCount(draft);
 $('desk-dial').classList.toggle('lit',draft.selected.length===starCount(draft));
 $('constellation-name').value=draft.constellationName||'';$('constellation-name').placeholder=suggestedName(draft);
}
function renderConnections() {
 const root=$('connect-buttons');root.replaceChildren();
 draft.selected.forEach(id=>{const n=draft.order.indexOf(id);const b=el('button',(n<0?'':(n+1)+' · ')+theme(id).name,'quiet');b.disabled=n>=0;b.addEventListener('click',()=>connectStar(id));root.append(b);});
 $('connection-status').textContent=draft.order.length===starCount(draft)?'「'+constellationName(draft)+'」完成。愿这'+starWord(draft)+'颗星，陪你向下一岁出发。':'已连 '+draft.order.length+' / '+starCount(draft)+' 颗';
 $('to-write').disabled=draft.order.length!==starCount(draft);
}
function animateLine() {
 if(lineFrame)cancelAnimationFrame(lineFrame);lineFrame=0;lineLast=0;lineElapsed=0;
 const path=$('constellation'),length=path.getTotalLength(),points=draft.order.map(theme);
 if(points.length<2||motion.matches)return;
 const previous=points.slice(0,-1).reduce((n,t,i,a)=>i?n+Math.hypot((t.x-a[i-1].x)*10,(t.y-a[i-1].y)*5):n,0);
 path.style.strokeDasharray=String(length);path.style.strokeDashoffset=String(length-previous);lineAnimating=true;
 if(!document.hidden)lineFrame=requestAnimationFrame(tickLine);
}
function tickLine(time){if(!lineAnimating)return;if(lineLast)lineElapsed+=time-lineLast;lineLast=time;const path=$('constellation'),length=path.getTotalLength(),points=draft.order.map(theme),previous=points.slice(0,-1).reduce((n,t,i,a)=>i?n+Math.hypot((t.x-a[i-1].x)*10,(t.y-a[i-1].y)*5):n,0),segment=length-previous;path.style.strokeDashoffset=String(segment*(1-Math.min(1,lineElapsed/480)));if(lineElapsed>=480){clearLine();if(draft.order.length===starCount(draft))$('theme-stars').classList.add('breathe');}else lineFrame=requestAnimationFrame(tickLine);}
function clearLine(){if(lineFrame)cancelAnimationFrame(lineFrame);lineFrame=0;lineAnimating=false;lineLast=0;$('constellation').style.strokeDasharray='';$('constellation').style.strokeDashoffset='';}
function connectStar(id) {if(!draft.selected.includes(id)||draft.order.includes(id))return;clearLine();draft.order.push(id);renderSky();renderConnections();animateLine();saveDraft();const next=draft.order.length===starCount(draft)?$('to-write'):$('connect-buttons').querySelector('button:not(:disabled)');if(next)next.focus({preventScroll:true});}
function renderPaper(){
 $('paper-name').textContent=constellationName(draft);const map=$('paper-map');map.replaceChildren();const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',constellationPath(draft));$('paper-wishes').setAttribute('aria-label',starWord(draft)+'句星愿');p.setAttribute('fill','none');p.setAttribute('stroke','#c4a06c');p.setAttribute('stroke-width','2');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');map.append(p);draft.selected.forEach(id=>{const t=theme(id),c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',t.x*10);c.setAttribute('cy',t.y*5);c.setAttribute('r','7');c.setAttribute('fill','#d4b47d');map.append(c);});
 const wishes=$('paper-wishes');wishes.replaceChildren();draft.selected.forEach(id=>wishes.append(el('span',theme(id).name+' · '+(draft.notes[id]||'留一处空白'))));
}
function populateForm() { $('letter-body').value=draft.body;caret=draft.body.length;$('body-count').textContent=draft.body.length+' / 1200';$('constellation-name').value=draft.constellationName||'';$('constellation-name').placeholder=suggestedName(draft);document.querySelectorAll('[name=seal]').forEach(r=>{r.checked=r.value===draft.seal;});renderPaper(); }
function fullText(letter) {
 const date=new Date(letter.date||Date.now()).toLocaleString('zh-CN',{hour12:false});
 const nl=String.fromCharCode(10);
 return ['十九岁星空邮局','给二十岁的葛成璐','来自十九岁的我','记录日期：'+date,'',constellationName(letter)+'：'+[...letter.order,...(closedConstellation(letter)?[letter.order[0]]:[])].map(id=>theme(id).name).join(' → '),...letter.selected.map(id=>theme(id).name+'：'+(letter.notes[id]||'（留白）')),'',letter.body||'（这封信没有正文，只有一个寄给未来的星座。）','','火漆：'+({star:'星',moon:'月',flower:'花'}[letter.seal]),'愿你带着好奇与自在，慢慢走向喜欢的生活。','','这是一份本机留存，不会自动投递或跨设备同步。'].join(nl);
}
function preview() { $('preview-seal').textContent=SEALS[draft.seal];$('preview-keywords').textContent=constellationName(draft)+' · '+draft.selected.map(id=>theme(id).name).join(' · ');$('preview-text').textContent=fullText(draft);showStep('preview');saveDraft(); }
function persistLetter(letter) {
 if(storageBroken) {status('这封信尚未保存到本机信匣。请下载完整 TXT 留存，或重试保存。');return false;}
 try {
  const next=latestStore();
  if(next.letters.some(l=>l.id===letter.id)) return true;
  if(next.letters.length>=10) {
   if(!window.confirm('本机已有10封信。继续会移除最早的一封本机记录（已下载的文件不受影响）。建议先取消并从信匣下载旧信。确定移除最早一封，再保存这封新信吗？')) {status('未保存新信：信匣已满，旧信均已保留。请先下载留存，或重试并确认替换最早记录。');return false;}
   next.letters.shift();
  }
  next.letters.push(JSON.parse(JSON.stringify(letter)));next.draft=null;
  return commit(next,'这封信已封存在当前浏览器。也可以下载一份留存。');
 }catch(error){status('信件保存失败：可能是存储被拒绝、空间不足或记录损坏。这封信仍在当前页面，请下载完整 TXT；旧存档未被主动删除。');return false;}
}
function send() {
 if(flight)return;
 current={...JSON.parse(JSON.stringify(draft)),constellationName:constellationName(draft),id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),date:new Date().toISOString()};
 current.saved=persistLetter(current);$('send-letter').disabled=true;document.body.classList.add('sending');window.scrollTo({top:0,behavior:'instant'});
 clearLine();flight=$('flight-envelope');$('flight-seal').textContent=SEALS[current.seal];
 elapsed=0;lastFrame=0;document.body.dataset.ritual='fold';ritualPosition(0);flight.classList.add('flying');
 if(motion.matches){finishFlight();return;}if(!document.hidden)frame=requestAnimationFrame(tickFlight);
}
function ritualPosition(progress){
 const sky=$('sky-stage').getBoundingClientRect(),env=$('preview-envelope').getBoundingClientRect(),points=draft.order.map(theme);
 const centers=draft.order.map(id=>{const rect=$('theme-stars').querySelector('[data-theme='+id+'] .spark').getBoundingClientRect();return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};});
 const endX=centers.reduce((n,p)=>n+p.x,0)/centers.length,endY=centers.reduce((n,p)=>n+p.y,0)/centers.length;
 const startX=Math.max(85,Math.min(window.innerWidth-85,env.left+env.width/2)),startY=Math.max(190,Math.min(window.innerHeight-72,env.top+env.height/2)),p=Math.max(0,Math.min(1,progress));
 const controlX=startX+(endX-startX)*.12-55,controlY=Math.min(startY,endY)-95;
 const x=(1-p)*(1-p)*startX+2*(1-p)*p*controlX+p*p*endX,y=(1-p)*(1-p)*startY+2*(1-p)*p*controlY+p*p*endY;
 flight.style.left=x+'px';flight.style.top=y+'px';flight.style.transform='translate(-50%,-50%) scale('+(1-p*.86)+') rotate('+(-5+p*16)+'deg)';flight.style.opacity=p>=1?'0':'1';
 $('arrival-ring').style.left=(endX-sky.left)+'px';$('arrival-ring').style.top=(endY-sky.top)+'px';
}
function tickFlight(time) {
 if(!flight)return;if(lastFrame)elapsed+=time-lastFrame;lastFrame=time;
 const stage=elapsed<650?'fold':elapsed<1250?'seal':elapsed<2600?'fly':elapsed<3300?'stars':'ring';document.body.dataset.ritual=stage;
 ritualPosition((elapsed-1450)/1150);
 document.querySelectorAll('.theme-star').forEach(b=>{const n=draft.order.indexOf(b.dataset.theme);b.classList.toggle('arrived',n>=0&&elapsed>=2660+n*210);});
 if(elapsed>=3950)finishFlight();else frame=requestAnimationFrame(tickFlight);
}
function finishFlight() {
 if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;if(flight)flight.classList.remove('flying');flight=null;
 delete document.body.dataset.ritual;document.body.classList.remove('sending');$('send-letter').disabled=false;showDone();
}
function showDone() {
 if(!current)return;
 draft={...(current.starCount===undefined?{}:{starCount:current.starCount}),selected:[...current.selected],notes:{...current.notes},order:[...current.order],body:current.body,seal:current.seal,constellationName:constellationName(current),step:'preview'};
 $('done-title').textContent=current.saved?'星光已经收好':'星光已成，记得下载留存';
 $('done-message').textContent=current.saved?'十九岁的这一刻，已经留好了。愿下一岁的你，仍然喜欢自己的光。':'本机保存尚未成功。信件仍在这页，下载 TXT 后再离开会更稳妥。';
 $('done-keywords').textContent=constellationName(current)+' · '+current.selected.map(id=>theme(id).name).join(' · ');$('retry-save').hidden=!!current.saved;showStep('done');
}
function openDialog(id) {$(id).showModal();}
function renderArchive() {
 const root=$('archive-list');root.replaceChildren();$('archive-empty').hidden=store.letters.length>0;
 [...store.letters].reverse().forEach(letter=>{const b=el('button',undefined,'quiet archive-item');b.append(el('span',SEALS[letter.seal]+' '+constellationName(letter)),el('span',new Date(letter.date).toLocaleDateString('zh-CN')+' · '+letter.selected.map(id=>theme(id).name).join(' / ')),el('span','看信封 →'));b.addEventListener('click',()=>{
  // The active draft and any unsaved current letter stay untouched in memory.
  archiveCurrent={...JSON.parse(JSON.stringify(letter)),saved:true};$('archive-dialog').close();$('old-envelope-name').textContent=constellationName(letter);$('old-envelope-seal').textContent=SEALS[letter.seal];$('old-envelope-themes').textContent=letter.selected.map(id=>theme(id).name).join(' · ');openDialog('old-envelope-dialog');
 });root.append(b);});
}
function withArchive(action){if(!archiveCurrent)return;const active=current;current=archiveCurrent;try{action();}finally{current=active;}}
function requestDownload(url,name) {const a=el('a');a.href=url;a.download=name;document.body.append(a);try{a.click();return true;}catch(error){return false;}finally{a.remove();}}
function downloadTXT() {
 if(!current)return;
 try {if(txtURL)URL.revokeObjectURL(txtURL);txtURL=URL.createObjectURL(new Blob(['﻿'+fullText(current)],{type:'text/plain;charset=utf-8'}));
  const ok=requestDownload(txtURL,'葛成璐-十九岁星空信-'+current.id+'.txt');
  $('read-text').textContent=fullText(current);openDialog('read-dialog');
  let fallback=$('txt-fallback');if(!fallback){fallback=el('a','再次下载完整 TXT','primary');fallback.id='txt-fallback';$('read-dialog').append(fallback);}fallback.href=txtURL;fallback.download='十九岁星空信-'+current.id+'.txt';
  status(ok?'已请求下载 TXT；若浏览器未下载，可在信纸下方重试，或选中正文复制留存。':'浏览器未能启动 TXT 下载。请在信纸下方重试，或选中正文复制留存。');
 }catch(error){$('read-text').textContent=fullText(current);openDialog('read-dialog');status('TXT 下载失败。完整信已展开，请选中文字复制留存。');}
}
function receipt() {
 if(!current)return;
 try {
 const c=document.createElement('canvas');c.width=1000;c.height=1380;const x=c.getContext('2d');if(!x)throw new Error('Canvas不可用');
 const gradient=x.createLinearGradient(0,0,1000,1380);gradient.addColorStop(0,'#101d3d');gradient.addColorStop(1,'#1b2336');x.fillStyle=gradient;x.fillRect(0,0,1000,1380);
 x.strokeStyle='#c3a472';x.lineWidth=2;
 for(const inset of [48,61]){x.beginPath();x.moveTo(inset,1328);x.lineTo(inset,472);x.bezierCurveTo(inset,-100,1000-inset,-100,1000-inset,472);x.lineTo(1000-inset,1328);x.closePath();x.stroke();}
 x.textAlign='center';x.fillStyle='#e9c790';x.font='20px Georgia';x.fillText('NIGHT POST OFFICE  /  019',500,145);
 x.font='42px "Songti SC",serif';x.fillText('十九岁的星光回执',500,232);
 x.fillStyle='#f6e9cc';x.font='32px "Songti SC",serif';x.fillText('葛成璐 · 19 岁',500,305);
 x.fillStyle='#aebed8';x.font='21px sans-serif';x.fillText('记录于 '+new Date(current.date).toLocaleDateString('zh-CN'),500,354);
 // Draw the same chosen stars and the same click order; never draw body or notes.
 for(let i=0;i<30;i++){const px=110+(i*173%780),py=430+(i*97%385);x.fillStyle=i%3?'#b8c7df55':'#f1d39777';x.beginPath();x.arc(px,py,i%3?1:2,0,Math.PI*2);x.fill();}
 const pt=id=>{const t=theme(id);return {x:100+t.x*8,y:410+t.y*4.5};};
 x.strokeStyle='#f0d69c';x.lineWidth=3;x.beginPath();current.order.forEach((id,i)=>{const p=pt(id);i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y);});if(closedConstellation(current))x.closePath();x.stroke();
 current.selected.forEach(id=>{const p=pt(id);x.fillStyle='#f6dda8';x.shadowBlur=20;x.shadowColor='#f8d895';x.beginPath();x.arc(p.x,p.y,7,0,Math.PI*2);x.fill();x.shadowBlur=0;x.font='23px "Songti SC",serif';x.fillText(theme(id).name,p.x,p.y+43);});
 x.fillStyle='#e9c790';x.font='25px "Songti SC",serif';x.fillText(constellationName(current),500,910);x.font='30px "Songti SC",serif';x.fillText(current.selected.map(id=>theme(id).name).join('   ·   '),500,984);
 x.fillStyle='#f6e9cc';x.font='26px "Songti SC",serif';x.fillText('愿你带着自己的光，',500,1090);x.fillText('慢慢走向喜欢的生活。',500,1136);
 x.save();x.translate(195,1138);x.fillStyle='#955457';x.strokeStyle='#d4a37b';x.lineWidth=3;x.beginPath();for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?51:55;i?x.lineTo(Math.cos(a)*r,Math.sin(a)*r):x.moveTo(Math.cos(a)*r,Math.sin(a)*r);}x.closePath();x.fill();x.stroke();x.beginPath();x.arc(0,0,42,0,Math.PI*2);x.stroke();x.fillStyle='#f4d8b2';x.font='43px serif';x.fillText(SEALS[current.seal],0,16);x.restore();
 x.save();x.translate(790,1140);x.rotate(-.15);x.strokeStyle='#c3a472';x.lineWidth=2;x.beginPath();x.arc(0,0,86,0,Math.PI*2);x.stroke();x.beginPath();x.arc(0,0,77,0,Math.PI*2);x.stroke();x.fillStyle='#e9c790';x.font='16px serif';x.fillText('十九岁星空邮局',0,-25);x.font='42px serif';x.fillText(SEALS[current.seal],0,20);x.font='14px serif';x.fillText('19 → 20 · 留存',0,53);x.restore();
 x.fillStyle='#aebed8';x.font='18px sans-serif';x.fillText('19 → 20  /  给下一岁的自己',500,1224);x.font='16px sans-serif';x.fillText('本回执不含信件正文 · 本机留存纪念',500,1267);
 const url=c.toDataURL('image/png');$('receipt-image').alt='葛成璐十九岁星空邮局回执，包含日期、'+starWord(current)+'颗主题星与生日祝福，不含信件正文';$('receipt-image').src=url;$('receipt-link').href=url;
 const ok=requestDownload(url,'葛成璐-十九岁星光回执.png');$('download-status').textContent=ok?'已请求浏览器下载；若未出现文件，可长按图片或右键另存为。':'浏览器未能启动下载。可长按下方图片或右键另存为。';openDialog('receipt-dialog');
 }catch(error){status('PNG 回执生成失败，浏览器可能不支持 Canvas 导出。完整信仍可下载 TXT。');}
}
function newLetter() {
 if(current&&!current.saved&&!window.confirm('当前这封信还未保存到本机。请先下载 TXT 留存；确认已经留存并开始一封新信吗？'))return;
 if(store.draft&&!window.confirm('已有一份未寄出的草稿。开始新信会替换该草稿，信匣里的旧信不会覆盖。确定开始吗？'))return;
 clearLine();$('theme-stars').classList.remove('breathe');activeStar=null;current=null;draft=empty();renderNotes();populateForm();showStep('choose');saveDraft();
}
document.querySelector('.back').addEventListener('click',event=>{if(leavingRisksContent()&&!window.confirm('这页还有尚未保存的信。建议先下载 TXT 留存；仍要离开星空邮局吗？'))event.preventDefault();});
window.addEventListener('beforeunload',event=>{if(leavingRisksContent()){event.preventDefault();event.returnValue='';}});
$('light').addEventListener('click',newLetter);
$('resume').addEventListener('click',()=>{if(!store.draft)return;draft=JSON.parse(JSON.stringify(store.draft));const legacy=starCount(draft)!==4;if(legacy){draft.starCount=4;draft.step='choose';}renderNotes();renderConnections();populateForm();if(draft.step==='preview')preview();else showStep(draft.step);if(legacy){saveDraft();status('旧草稿文字与星愿已保留；再选一颗星，补齐四颗后继续。');}});
$('to-connect').addEventListener('click',()=>{if(draft.selected.length!==starCount(draft))return;showStep('connect');renderConnections();saveDraft();});
$('back-choose').addEventListener('click',()=>{clearLine();showStep('choose');renderNotes();saveDraft();});
$('reset-lines').addEventListener('click',()=>{clearLine();$('theme-stars').classList.remove('breathe');draft.order=[];renderSky();renderConnections();saveDraft();});
$('to-write').addEventListener('click',()=>{if(draft.order.length!==starCount(draft))return;populateForm();showStep('write');saveDraft();});
$('back-connect').addEventListener('click',()=>{showStep('connect');renderConnections();saveDraft();});
$('letter-body').addEventListener('input',event=>{draft.body=event.target.value.slice(0,1200);$('body-count').textContent=draft.body.length+' / 1200';saveDraft();});
for(const radio of document.querySelectorAll('[name=seal]'))radio.addEventListener('change',()=>{if(radio.checked){draft.seal=radio.value;saveDraft();}});
const prompts=['最近有什么小事，让你觉得生活还不错？','有什么想尝试的事？不用急着给出答案。','希望明年的自己，仍然保留哪一个习惯？','如果只留一句话，你想对二十岁的自己说什么？'];
$('constellation-name').addEventListener('input',event=>{draft.constellationName=event.target.value.slice(0,12);renderConnections();$('sky-caption').textContent='依次点'+starWord(draft)+'颗星，连起「'+constellationName(draft)+'」。';saveDraft();});
for(const event of ['select','keyup','click','input','blur'])$('letter-body').addEventListener(event,()=>{caret=$('letter-body').selectionStart;});
for(const b of document.querySelectorAll('[data-starter]'))b.addEventListener('click',()=>{const area=$('letter-body'),start=Math.min(caret,area.value.length),room=1200-area.value.length;if(room<=0){$('prompt-text').textContent='信纸已写满 1200 字，删去一些字后再插入。';return;}const text=b.dataset.starter.slice(0,room);area.setRangeText(text,start,start,'end');caret=area.selectionStart;draft.body=area.value;$('body-count').textContent=draft.body.length+' / 1200';saveDraft();area.focus({preventScroll:true});});
$('open-old-letter').addEventListener('click',()=>withArchive(()=>{$('read-text').textContent=fullText(current);const link=$('txt-fallback');if(link)link.remove();openDialog('read-dialog');}));
$('old-save-png').addEventListener('click',()=>withArchive(receipt));$('old-save-txt').addEventListener('click',()=>withArchive(downloadTXT));
$('writing-prompt').addEventListener('click',()=>{$('prompt-text').textContent=prompts[++promptIndex%prompts.length];});
$('to-preview').addEventListener('click',preview);$('edit-letter').addEventListener('click',()=>{showStep('write');saveDraft();});$('send-letter').addEventListener('click',send);
$('save-png').addEventListener('click',receipt);$('save-txt').addEventListener('click',downloadTXT);
$('reread').addEventListener('click',()=>{if(!current)return;$('read-text').textContent=fullText(current);const link=$('txt-fallback');if(link)link.remove();openDialog('read-dialog');});
$('new-letter').addEventListener('click',newLetter);
$('retry-save').addEventListener('click',()=>{if(!current)return;if(corruptRaw===null)storageBroken=false;current.saved=persistLetter(current);showDone();});
$('open-archive').addEventListener('click',()=>{if(!storageBroken){try{store=latestStore();updateCount();}catch(error){status('无法读取信匣，原记录未覆盖。');}}renderArchive();openDialog('archive-dialog');});
for(const button of document.querySelectorAll('[data-close]'))button.addEventListener('click',()=>$(button.dataset.close).close());
$('repair-storage').addEventListener('click',()=>{
 if(corruptRaw===null)return;
 try {const backup=URL.createObjectURL(new Blob([corruptRaw],{type:'text/plain;charset=utf-8'}));if(txtURL)URL.revokeObjectURL(txtURL);txtURL=backup;requestDownload(backup,'星空邮局-损坏存档备份.txt');
 if(!window.confirm('已请求下载原始记录备份。请确认下载成功后再继续；重建会清空损坏的本机记录（无法读取的旧信也会移除）。确定已经取得备份，并重建吗？'))return;
 const next=emptyStore();if(validDraft(draft)&&step!=='welcome'&&step!=='done')next.draft=JSON.parse(JSON.stringify(draft));commit(next,'本机存档已重建；请保留刚下载的原始备份。');corruptRaw=null;storageBroken=false;$('repair-storage').hidden=true;
 }catch(error){status('备份或重建失败，原记录未被主动清除。请继续使用下载留存。');}
});
window.addEventListener('resize',()=>{if(step==='choose')renderFloat();fitStarLabels($('theme-stars'));});
document.addEventListener('visibilitychange',()=>{document.body.classList.toggle('page-hidden',document.hidden);if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;if(lineFrame)cancelAnimationFrame(lineFrame);lineFrame=0;lineLast=0;}else{if(flight)frame=requestAnimationFrame(tickFlight);if(lineAnimating)lineFrame=requestAnimationFrame(tickLine);}});
motion.addEventListener('change',()=>{if(motion.matches){clearLine();if(flight)finishFlight();}});
window.addEventListener('pagehide',()=>{clearLine();if(flight)finishFlight();if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;if(txtURL){URL.revokeObjectURL(txtURL);txtURL=null;}});
window.addEventListener('pageshow',()=>{if(flight&&!frame&&!document.hidden)frame=requestAnimationFrame(tickFlight);});
window.addEventListener('storage',event=>{if(event.key===KEY) {try{store=parseStore(event.newValue);updateCount();status('本机信匣已在另一标签页更新。当前编辑内容仍保留，继续操作前请确认草稿。');}catch(error){corruptRaw=event.newValue;storageBroken=true;$('repair-storage').hidden=false;status('另一标签页写入的存档无法读取，已停止覆盖。');}}});
// Sparse static points: no interval, no perpetual particle renderer.
for(let i=0;i<18;i++){const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',String(110+i*137%780));dot.setAttribute('cy',String(40+i*73%350));dot.setAttribute('r',i%4?'1.2':'2');dot.setAttribute('fill',i%3?'#c6d9f555':'#f3d49c77');$('sky-specks').append(dot);}
loadStore();renderSky();
})();
