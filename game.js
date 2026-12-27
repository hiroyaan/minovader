'use strict';
(() => {
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
const W=420,H=560,MAX_WAVE=5,settings={easy:{lives:5,speed:20,enemyShot:1.1,bullet:120,cool:.18},normal:{lives:3,speed:29,enemyShot:.8,bullet:155,cool:.22},hard:{lives:3,speed:39,enemyShot:.58,bullet:185,cool:.24}};
let mode='title',cfg=settings.easy,level=1,score=0,lives=5,best=0,shipX=W/2,invincible=0,shotTimer=0,enemyTimer=1,transition=0,direction=1,elapsed=0,last=0,drag=null;
let enemies=[],shots=[],enemyShots=[],particles=[],keys=new Set(),held={left:new Set(),right:new Set(),fire:new Set()};
let difficulty='easy',helpResume=false;
try{best=Number(localStorage.getItem('hoshizora-best-v1'))||0;}catch{}
const stars=Array.from({length:65},(_,i)=>({x:(i*137.51)%W,y:(i*83.37)%H,r:i%4===0?1.5:.7,s:7+i%15}));
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);}
new ResizeObserver(resize).observe(canvas);
function resetInput(){keys.clear();Object.values(held).forEach(s=>s.clear());drag=null;document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'));}
function hud(){$('score').textContent=String(score).padStart(5,'0');$('best').textContent=String(Math.max(best,score)).padStart(5,'0');$('wave').textContent=String(level).padStart(2,'0')+' / 05';$('lives').textContent='♥'.repeat(Math.max(0,lives));$('lives').setAttribute('aria-label','残り'+lives+'機');}
function save(){best=Math.max(best,score);try{localStorage.setItem('hoshizora-best-v1',String(best));}catch{}}
function spawn(){enemies=[];shots=[];enemyShots=[];enemyTimer=1;const count=7+Math.floor((level-1)/2);for(let c=0;c<count;c++){const anchor=30+c*(W-60)/(count-1);enemies.push({x:anchor,y:72+(c*43+level*17)%100,anchor,phase:c*1.8,type:c%3,alive:true});}transition=1.4;$('toast').textContent='WAVE '+level;}
function start(){difficulty=$('difficulty').value;cfg=settings[difficulty];score=0;lives=cfg.lives;level=1;shipX=W/2;invincible=1.5;shotTimer=0;particles=[];elapsed=0;mode='playing';resetInput();$('overlay').hidden=true;$('pause').textContent='一時停止';spawn();hud();}
function screen(title,message,button,home=false){$('title').textContent=title;$('message').textContent=message;$('start').textContent=button;$('options').hidden=home;$('home').hidden=!home;$('overlay').hidden=false;}
function pause(){if(mode==='playing'){mode='paused';resetInput();screen('ひとやすみ','準備ができたら、つづけよう。','つづける',true);$('pause').textContent='つづける';}else if(mode==='paused'){mode='playing';resetInput();$('overlay').hidden=true;$('pause').textContent='一時停止';}}
function finish(win){mode=win?'won':'lost';save();resetInput();$('toast').textContent='';screen(win?'大成功！ 全部クリア！':'またチャレンジしよう！','スコア '+score+' 点 ／ ベスト '+best+' 点','もういちど',true);$('pause').textContent='一時停止';hud();}
function burst(x,y,color,count=14){for(let i=0;i<count;i++){let a=Math.random()*Math.PI*2,s=30+Math.random()*90;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:.55,color});}}
function damage(){if(invincible>0)return;lives--;burst(shipX,H-43,'#ff91ab',20);invincible=2;enemyShots=[];hud();if(lives<=0)finish(false);}
function update(dt){if(mode==='playing'||mode==='title')elapsed+=dt;for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.t-=dt;}particles=particles.filter(p=>p.t>0);if(mode!=='playing')return;
 invincible=Math.max(0,invincible-dt);shotTimer-=dt;
 let move=(held.right.size||keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(held.left.size||keys.has('ArrowLeft')||keys.has('KeyA')?1:0);shipX=Math.max(20,Math.min(W-20,shipX+move*260*dt));
 if((held.fire.size||keys.has('Space'))&&shotTimer<=0){shots.push({x:shipX,y:H-62});shotTimer=cfg.cool;}
 if(transition>0){transition-=dt;if(transition<=0)$('toast').textContent='';return;}
 const alive=enemies.filter(e=>e.alive);if(!alive.length){if(level===MAX_WAVE){finish(true);return;}level++;spawn();hud();return;}
 const speed=(cfg.speed*.23+(level-1)*1.2)*(1+(1-alive.length/enemies.length)*.3);
 for(const e of alive){e.y+=speed*dt;e.x=e.anchor+Math.sin(elapsed*1.35+e.phase)*Math.min(11,e.y*.045);}
 if(alive.some(e=>e.y>=H-85)){finish(false);return;}
 enemyTimer-=dt;if(enemyTimer<=0){let bottom=alive.filter(e=>!alive.some(o=>Math.abs(o.x-e.x)<10&&o.y>e.y));const e=bottom[Math.floor(Math.random()*bottom.length)];enemyShots.push({x:e.x,y:e.y+16});enemyTimer=cfg.enemyShot/(1+(level-1)*.12);}
 for(const b of shots){b.y-=430*dt;for(const e of alive){if(e.alive&&Math.abs(b.x-e.x)<16&&Math.abs(b.y-e.y)<25){e.alive=false;b.y=-99;score+=(3-e.type)*10;burst(e.x,e.y,['#ceab73','#b6c985','#c48d62'][e.type]);hud();break;}}}
 shots=shots.filter(b=>b.y>-20);for(const b of enemyShots){b.y+=(cfg.bullet+(level-1)*10)*dt;if(Math.abs(b.x-shipX)<17&&Math.abs(b.y-(H-43))<17){b.y=H+99;damage();if(mode!=='playing')break;}}enemyShots=enemyShots.filter(b=>b.y<H+20);
}
function ship(){ctx.save();ctx.translate(shipX,H-43);if(invincible>0&&Math.floor(elapsed*12)%2===0)ctx.globalAlpha=.35;ctx.fillStyle='#80f4d1';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(19,14);ctx.lineTo(8,10);ctx.lineTo(0,14);ctx.lineTo(-8,10);ctx.lineTo(-19,14);ctx.closePath();ctx.fill();ctx.fillStyle='#f6ffff';ctx.fillRect(-4,-5,8,13);ctx.fillStyle='#ffbc75';ctx.fillRect(-4,15,8,6+Math.sin(elapsed*25)*3);ctx.restore();}
function bagworm(e){
 const palette=[['#b18a58','#e0bd85','#74603b'],['#91a16d','#ced79e','#54623b'],['#b07b58','#e0b28a','#71513a']][e.type];
 const angle=Math.atan2(e.x-e.anchor,e.y-20);
 ctx.strokeStyle='#e7ead3bb';ctx.lineWidth=1.15;ctx.beginPath();ctx.moveTo(e.anchor,20);ctx.lineTo(e.x,e.y-22);ctx.stroke();
 ctx.save();ctx.translate(e.x,e.y);ctx.rotate(-angle);
 // A dark head peeks out of the opening in the leafy case.
 ctx.fillStyle='#423527';ctx.beginPath();ctx.ellipse(0,-20,6.5,7,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#a4b67c';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-4,-23);ctx.lineTo(-7,-29);ctx.moveTo(4,-23);ctx.lineTo(7,-29);ctx.stroke();
 ctx.fillStyle='#fff6d8';ctx.beginPath();ctx.arc(-2.3,-21.5,1.6,0,Math.PI*2);ctx.arc(2.3,-21.5,1.6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#28251c';ctx.fillRect(-2.8,-22,1.1,1.8);ctx.fillRect(1.7,-22,1.1,1.8);
 ctx.fillStyle=palette[2];ctx.beginPath();ctx.ellipse(0,2,12,23,0,0,Math.PI*2);ctx.fill();
 // Overlapping tapered leaves and twigs, all drawn for this game.
 for(let r=0;r<5;r++){for(let side=-1;side<=1;side+=2){const x=side*(r%2?4:6),y=-14+r*8;ctx.fillStyle=palette[(r+(side===1?1:0))%2];ctx.beginPath();ctx.ellipse(x,y,4.7,9,side*.43,0,Math.PI*2);ctx.fill();ctx.strokeStyle=palette[2];ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x-side*2,y-5);ctx.lineTo(x+side*2,y+6);ctx.stroke();}}
 ctx.strokeStyle=palette[1];ctx.lineWidth=2.3;ctx.beginPath();ctx.moveTo(-11,-10);ctx.lineTo(-8,7);ctx.moveTo(7,-4);ctx.lineTo(12,12);ctx.moveTo(-3,7);ctx.lineTo(0,24);ctx.stroke();ctx.restore();
}
function draw(){const cw=canvas.width,ch=canvas.height;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cw,ch);const scale=Math.min(cw/W,ch/H),ox=(cw-W*scale)/2,oy=(ch-H*scale)/2;ctx.setTransform(scale,0,0,scale,ox,oy);
 ctx.fillStyle='#bbd89d';for(const s of stars){ctx.globalAlpha=.1+s.r*.1;ctx.beginPath();ctx.arc(s.x+Math.sin(elapsed*.25+s.x)*4,(s.y+elapsed*s.s*.2)%H,s.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
 // A branch across the top makes each silk thread's anchor visible.
 ctx.lineCap='round';ctx.strokeStyle='#68543d';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-12,13);ctx.bezierCurveTo(120,29,270,9,435,23);ctx.stroke();
 for(let i=0;i<9;i++){ctx.save();ctx.translate(16+i*49,17);ctx.rotate((i%2?1:-1)*.45);ctx.fillStyle=i%2?'#4f7957':'#6c8c5e';ctx.beginPath();ctx.ellipse(0,9,6,14,.5,0,Math.PI*2);ctx.fill();ctx.restore();}ctx.lineCap='butt';
 ctx.strokeStyle='#4a6c57';ctx.setLineDash([3,7]);ctx.beginPath();ctx.moveTo(12,H-83);ctx.lineTo(W-12,H-83);ctx.stroke();ctx.setLineDash([]);
 for(const e of enemies){if(e.alive)bagworm(e);}
 ctx.shadowBlur=8;ctx.shadowColor='#b1ffef';ctx.fillStyle='#b1ffef';for(const b of shots)ctx.fillRect(b.x-2,b.y-8,4,14);ctx.shadowColor='#ffc083';ctx.fillStyle='#ffc083';for(const b of enemyShots){ctx.beginPath();ctx.ellipse(b.x,b.y,3,6,.3,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;
 for(const p of particles){ctx.globalAlpha=Math.max(0,p.t/.55);ctx.fillStyle=p.color;ctx.fillRect(p.x-2,p.y-2,4,4);}ctx.globalAlpha=1;ship();}
function frame(now){const dt=Math.min((now-last)/1000||0,.04);last=now;update(dt);draw();requestAnimationFrame(frame);}
for(const id of ['left','right','fire']){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='playing')return;b.setPointerCapture(e.pointerId);held[id].add(e.pointerId);b.classList.add('pressed');});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>{held[id].delete(e.pointerId);if(!held[id].size)b.classList.remove('pressed');});}
function point(e){const r=canvas.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);return Math.max(20,Math.min(W-20,(e.clientX-r.left-(r.width-W*s)/2)/s));}
canvas.addEventListener('pointerdown',e=>{if(mode!=='playing')return;e.preventDefault();drag=e.pointerId;canvas.setPointerCapture(e.pointerId);shipX=point(e);});canvas.addEventListener('pointermove',e=>{if(mode==='playing'&&e.pointerId===drag)shipX=point(e);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{if(e.pointerId===drag)drag=null;});
document.addEventListener('keydown',e=>{if(e.target.matches('select,input,textarea')||$('instructions').open)return;if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD'].includes(e.code)&&mode==='playing'){e.preventDefault();keys.add(e.code);}if(e.code==='KeyP'&&!e.repeat)pause();});document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{if(mode==='playing')pause();resetInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause();});window.addEventListener('pagehide',()=>{save();resetInput();});
$('start').onclick=()=>mode==='paused'?pause():start();$('pause').onclick=pause;$('home').onclick=()=>{save();mode='title';resetInput();enemies=[];shots=[];enemyShots=[];$('toast').textContent='';$('pause').textContent='一時停止';screen('みのむし、ぶらりん！','全5ウェーブにチャレンジしよう。','あそぶ');};
$('help').onclick=()=>{helpResume=mode==='playing';if(helpResume)pause();$('instructions').showModal();};$('closeHelp').onclick=()=>$('instructions').close();$('instructions').addEventListener('close',()=>{if(helpResume&&mode==='paused')pause();helpResume=false;});
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
hud();resize();requestAnimationFrame(frame);
})();
