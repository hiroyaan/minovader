'use strict';
(() => {
const $=id=>document.getElementById(id),canvas=$('game'),ctx=canvas.getContext('2d');
const W=420,H=560,MAX_WAVE=5,settings={easy:{lives:5,speed:20,enemyShot:1.1,bullet:120,cool:.18},normal:{lives:3,speed:29,enemyShot:.8,bullet:155,cool:.22},hard:{lives:3,speed:39,enemyShot:.58,bullet:185,cool:.24}};
let mode='title',cfg=settings.easy,level=1,score=0,lives=5,best=0,shipX=W/2,invincible=0,shotTimer=0,enemyTimer=1,transition=0,direction=1,elapsed=0,last=0,drag=null;
let enemies=[],shots=[],enemyShots=[],particles=[],keys=new Set(),held={left:new Set(),right:new Set(),fire:new Set()};
let difficulty='easy',helpResume=false;
const ITEM_TYPES={
 rapid:{label:'連射アップ',symbol:'速',caption:'連射',color:'#ffcd69',seconds:10},
 shield:{label:'バリア',symbol:'盾',caption:'バリア',color:'#75dfff',seconds:8},
 double:{label:'得点2倍',symbol:'×2',caption:'得点',color:'#d3b1ff',seconds:12},
 heal:{label:'ライフ回復',symbol:'+1',caption:'回復',color:'#ff99b4',seconds:0}
};
const powers={rapid:0,shield:0,double:0};
let items=[],killsThisWave=0,noticeTime=0;
// The sprite atlas has twelve zodiac rows followed by Halloween and Christmas,
// and four columns in the exact item order below. Dates use Japan Standard Time.
const ZODIAC_NAMES=['ねずみ','うし','とら','うさぎ','たつ','へび','うま','ひつじ','さる','とり','いぬ','いのしし'];
const SPRITE_COLS={rapid:0,shield:1,double:2,heal:3};
const SPRITE_SIZE=112;
function seasonFor(date){
 const jst=new Date(date.getTime()+9*60*60*1000);
 const year=jst.getUTCFullYear(),day=(jst.getUTCMonth()+1)*100+jst.getUTCDate();
 if(day>=1115&&day<=1225)return {row:13,name:'クリスマス',year};
 if(day>=915&&day<=1114)return {row:12,name:'ハロウィーン',year};
 const zodiacYear=day>=1226?year+1:year;
 const row=((zodiacYear-2020)%12+12)%12;
 return {row,name:zodiacYear+'年の干支・'+ZODIAC_NAMES[row],year:zodiacYear};
}
let currentSeason=seasonFor(new Date()),seasonCheckTime=-Infinity;
const characterAtlas=typeof Image==='function'?new Image():null;
if(characterAtlas)characterAtlas.src='./character-sprites.png?v=6';
function refreshSeason(force=false){
 const now=Date.now();
 if(!force&&now>=seasonCheckTime&&now-seasonCheckTime<1000)return;
 seasonCheckTime=now;const season=seasonFor(new Date(now));
 if(!force&&currentSeason.row===season.row&&currentSeason.name===season.name)return;
 currentSeason=season;
 for(const id of ['seasonName','helpSeasonName']){
  const el=$(id);if(el)el.textContent=season.name;
 }
 const pos=season.row*100/13+'%';
 for(const id of ['seasonPreview','helpSeason']){
  const el=$(id);if(el)el.setAttribute('style','--sprite-y:'+pos);
 }
}
// Original chiptune and effects, synthesized locally with the Web Audio API.
// AudioContext is created/resumed only inside a user interaction.
function createGameAudio(){
 const button=$('sound');
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 const key='minovader-audio-v1';
 let enabled=true;
 try{enabled=localStorage.getItem(key)!=='off';}catch{}
 let ac=null,master=null,musicBus=null,fxBus=null,noise=null;
 let wantsMusic=false,nextBeat=0,beatIndex=0,unlockPending=null,revision=0;
 const musicVoices=new Set(),effectVoices=new Set();
 // Original 8-bar loop, two square/triangle voices with soft noise percussion.
 // Each entry is one eighth note. Zero means a rest.
 const melody=[
  69,0,72,76,74,72,69,67,  65,0,69,72,74,72,69,0,
  67,71,74,0,76,74,71,67,  64,0,67,71,72,71,67,0,
  72,76,79,76,74,0,72,69,  74,77,81,77,76,74,72,0,
  71,0,74,77,76,74,71,67,  69,72,76,0,74,71,67,0
 ];
 const bassRoots=[57,53,55,52,57,53,55,52];
 const chordIntervals=[[0,3,7],[0,4,7],[0,4,7],[0,3,7],[0,3,7],[0,4,7],[0,4,7],[0,4,7]];
 const beat=60/124/2;
 const hz=n=>440*Math.pow(2,(n-69)/12);
 function renderButton(){
  if(!button)return;
  button.textContent=enabled?'音 ON':'音 OFF';
  button.setAttribute('aria-pressed',String(enabled));
  button.setAttribute('title',enabled?'効果音とBGMをオフにする':'効果音とBGMをオンにする');
  if(!AudioContextClass){button.disabled=true;button.textContent='音 非対応';button.setAttribute('aria-pressed','false');}
 }
 function createContext(){
  ac=new AudioContextClass();
  master=ac.createGain();master.gain.value=.55;master.connect(ac.destination);
  musicBus=ac.createGain();musicBus.gain.value=.22;musicBus.connect(master);
  fxBus=ac.createGain();fxBus.gain.value=.42;fxBus.connect(master);
  const length=Math.max(1,Math.floor(ac.sampleRate*.25));
  noise=ac.createBuffer(1,length,ac.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<length;i++)data[i]=Math.random()*2-1;
  // A temporary interruption (e.g. phone call) must not leave queued notes.
  ac.addEventListener('statechange',()=>{
   if(ac.state!=='running'){stopVoices(musicVoices);stopVoices(effectVoices);nextBeat=0;}
  });
 }
 function unlock(){
  if(!enabled||!AudioContextClass)return Promise.resolve(false);
  try{
   if(!ac)createContext();
   if(ac.state==='running')return Promise.resolve(true);
   const current=ac;
   // Calling resume during the click/tap itself is essential on iOS.
   const pending=Promise.resolve(current.resume()).then(()=>current.state==='running').catch(()=>false).finally(()=>{if(unlockPending===pending)unlockPending=null;});
   unlockPending=pending;return pending;
  }catch{return Promise.resolve(false);}
 }
 function ready(){return enabled&&ac&&ac.state==='running';}
 function keepVoice(source,gain,set,end){
  set.add(source);
  source.onended=()=>{set.delete(source);try{source.disconnect();gain.disconnect();}catch{}};
  source.stop(end);
 }
 function tone(set,bus,at,duration,frequency,volume,type='square',endFrequency=null){
  if(!ready()||duration<=0)return;
  const osc=ac.createOscillator(),g=ac.createGain(),end=at+duration;
  osc.type=type;osc.frequency.setValueAtTime(frequency,at);
  if(endFrequency)osc.frequency.exponentialRampToValueAtTime(endFrequency,end);
  g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(volume,at+Math.min(.008,duration/4));
  g.gain.exponentialRampToValueAtTime(.0001,end);
  osc.connect(g);g.connect(bus);osc.start(at);keepVoice(osc,g,set,end+.006);
 }
 function noiseHit(set,bus,at,duration,volume,cutoff=1700){
  if(!ready())return;
  const src=ac.createBufferSource(),g=ac.createGain(),filter=ac.createBiquadFilter();
  src.buffer=noise;filter.type='lowpass';filter.frequency.value=cutoff;
  g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.0001,at+duration);
  src.connect(filter);filter.connect(g);g.connect(bus);src.start(at);
  keepVoice(src,g,set,at+duration);
  const done=src.onended;src.onended=()=>{done();try{filter.disconnect();}catch{}};
 }
 function stopVoices(set){
  for(const s of set){try{s.stop();}catch{}}
  set.clear();
 }
 function stopMusic(){stopVoices(musicVoices);nextBeat=0;}
 function silence(){revision++;stopMusic();stopVoices(effectVoices);}
 function setPlaying(playing,reset=false){
  wantsMusic=playing;
  if(!playing)silence();
  if(reset){silence();beatIndex=0;}
 }
 function tick(){
  if(!wantsMusic||!ready()||document.hidden){if(nextBeat)stopMusic();return;}
  const now=ac.currentTime;
  if(!nextBeat||nextBeat<now-.05)nextBeat=now+.04;
  while(nextBeat<now+.12){
   const i=beatIndex%melody.length,bar=Math.floor(i/8),step=i%8,m=melody[i];
   if(m)tone(musicVoices,musicBus,nextBeat,beat*.73,hz(m),.085);
   const bass=bassRoots[bar]+(step===4?7:step===6?12:0)-12;
   if(step%2===0)tone(musicVoices,musicBus,nextBeat,beat*1.48,hz(bass),.17,'triangle');
   if(step%2===1){
    const chord=bassRoots[bar]+chordIntervals[bar][(step>>1)%3]+12;
    tone(musicVoices,musicBus,nextBeat,beat*.35,hz(chord),.038,'square');
   }
   if(step===0||step===4)tone(musicVoices,musicBus,nextBeat,.09,125,.09,'sine',46);
   if(step===2||step===6)noiseHit(musicVoices,musicBus,nextBeat,.065,.055,2600);
   beatIndex=(beatIndex+1)%melody.length;nextBeat+=beat;
  }
 }
 function effect(name){
  if(!ready()||document.hidden)return;
  const t=ac.currentTime+.006;
  const blip=(at,d,f,v,type='square',end=null)=>tone(effectVoices,fxBus,at,d,f,v,type,end);
  const jingle=(notes,spacing,vol)=>notes.forEach((n,i)=>blip(t+i*spacing,spacing*.86,hz(n),vol));
  switch(name){
   case 'start': jingle([72,76,81,84],.105,.17); break;
   case 'move': blip(t,.045,380,.045,'triangle',470); break;
   case 'shot': blip(t,.075,1150,.12,'square',290); break;
   case 'hit': blip(t,.10,480,.15,'triangle',170);noiseHit(effectVoices,fxBus,t,.075,.10,2100);break;
   case 'damage': blip(t,.20,230,.19,'sawtooth',64);noiseHit(effectVoices,fxBus,t,.19,.13,1100);break;
   case 'wave': jingle([72,74,77,81],.08,.16);break;
   case 'win': jingle([72,76,79,84,81,84,88],.13,.17);break;
   case 'lost': jingle([72,69,65,60,57],.18,.15);break;
   case 'toggle': blip(t,.085,660,.12,'triangle',880);break;
   case 'item': jingle([76,81,84],.065,.14);break;
   case 'block': blip(t,.10,950,.12,'triangle',460);break;
  }
 }
 // Do not queue rapid in-game effects during an interruption. A start/toggle
 // cue may wait for the user-gesture unlock, but is cancelled by pause/mute.
 function cue(name){
  if(ready()){effect(name);return;}
  if(!enabled||!unlockPending)return;
  const expected=revision;
  unlockPending.then(ok=>{if(ok&&revision===expected)effect(name);});
 }
 function toggle(){
  if(!AudioContextClass)return;
  enabled=!enabled;renderButton();
  try{localStorage.setItem(key,enabled?'on':'off');}catch{}
  if(!enabled){silence();return;}
  unlock();cue('toggle');
 }
 renderButton();
 if(button)button.onclick=toggle;
 return {unlock,tick,effect,cue,setPlaying,silence};
}

const audio=createGameAudio();
try{best=Number(localStorage.getItem('hoshizora-best-v1'))||0;}catch{}
const stars=Array.from({length:65},(_,i)=>({x:(i*137.51)%W,y:(i*83.37)%H,r:i%4===0?1.5:.7,s:7+i%15}));
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d);}
new ResizeObserver(resize).observe(canvas);
function resetInput(){clearGameSelection();keys.clear();Object.values(held).forEach(s=>s.clear());drag=null;document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'));}
function hud(){$('score').textContent=String(score).padStart(5,'0');$('best').textContent=String(Math.max(best,score)).padStart(5,'0');$('wave').textContent=String(level).padStart(2,'0')+' / 05';$('lives').textContent='♥'.repeat(Math.max(0,lives));$('lives').setAttribute('aria-label','残り'+lives+'機');}
function save(){best=Math.max(best,score);try{localStorage.setItem('hoshizora-best-v1',String(best));}catch{}}
function powerHud(){
 for(const kind of Object.keys(powers)){
  const seconds=Math.ceil(powers[kind]),el=$('power-'+kind),timer=$('time-'+kind);
  const value=seconds?seconds+'秒':'—';
  if(timer.textContent!==value){timer.textContent=value;el.setAttribute('data-active',String(seconds>0));}
 }
}
function resetItems(){
 items=[];killsThisWave=0;noticeTime=0;
 for(const kind of Object.keys(powers))powers[kind]=0;
 $('itemNotice').textContent='';powerHud();
}
function dropItem(enemy){
 killsThisWave++;
 // First defeat of each wave guarantees a drop; later defeats have a 30% chance.
 // Do not drop a reward after the very last enemy, when the game is already won.
 if((killsThisWave!==1&&Math.random()>=.30)||items.length>=4||
    (level===MAX_WAVE&&!enemies.some(e=>e.alive)))return;
 const choices=lives<cfg.lives?['rapid','shield','double','heal']:['rapid','shield','double'];
 const kind=choices[Math.floor(Math.random()*choices.length)];
 items.push({kind,x:Math.max(33,Math.min(W-33,enemy.x)),y:enemy.y});
}
function collectItem(kind){
 const spec=ITEM_TYPES[kind];if(!spec)return;
 let message=spec.label+'！';
 if(kind==='heal'){
  if(lives<cfg.lives){lives++;message='ライフ +1！';}
  else message='ライフ満タン！';
  hud();
 }else{
  // Repeated pickups refresh the duration, rather than multiplying the power.
  powers[kind]=spec.seconds;
  if(kind==='rapid')shotTimer=Math.min(shotTimer,cfg.cool/2);
 }
 $('itemNotice').textContent=message;$('itemNotice').setAttribute('data-kind',kind);
 noticeTime=1.7;powerHud();
 burst(shipX,H-43,spec.color,12);audio.effect('item');
}
function updateItems(dt){
 for(const kind of Object.keys(powers))powers[kind]=Math.max(0,powers[kind]-dt);
 if(noticeTime>0){noticeTime=Math.max(0,noticeTime-dt);if(!noticeTime)$('itemNotice').textContent='';}
 // A falling item remains collectable through a wave transition.
 const remaining=[];
 for(const item of items){
  const prevY=item.y;item.y+=105*dt;
  if(Math.abs(item.x-shipX)<=34&&prevY<=H-43+30&&item.y>=H-43-30){
   collectItem(item.kind);
  }else if(item.y<H+32)remaining.push(item);
 }
 items=remaining;powerHud();
}
function spawn(){enemies=[];shots=[];enemyShots=[];enemyTimer=1;killsThisWave=0;const count=7+Math.floor((level-1)/2);for(let c=0;c<count;c++){const anchor=30+c*(W-60)/(count-1);enemies.push({x:anchor,y:72+(c*43+level*17)%100,anchor,phase:c*1.8,type:c%3,alive:true});}transition=1.4;$('toast').textContent='WAVE '+level;if(level>1)audio.effect('wave');}
function start(){refreshSeason(true);difficulty=$('difficulty').value;cfg=settings[difficulty];score=0;lives=cfg.lives;level=1;shipX=W/2;invincible=1.5;shotTimer=0;particles=[];elapsed=0;resetItems();mode='playing';resetInput();$('overlay').hidden=true;$('pause').textContent='一時停止';audio.setPlaying(true,true);spawn();hud();audio.cue('start');}
function screen(title,message,button,home=false){$('title').textContent=title;$('message').textContent=message;$('start').textContent=button;$('options').hidden=home;$('home').hidden=!home;const seasonal=$('seasonPreview');if(seasonal)seasonal.hidden=mode!=='title';$('overlay').hidden=false;}
function pause(){if(mode==='playing'){mode='paused';audio.setPlaying(false);resetInput();screen('ひとやすみ','準備ができたら、つづけよう。','つづける',true);$('pause').textContent='つづける';}else if(mode==='paused'){mode='playing';audio.setPlaying(true);resetInput();$('overlay').hidden=true;$('pause').textContent='一時停止';}}
function finish(win){mode=win?'won':'lost';resetItems();audio.setPlaying(false);audio.effect(win?'win':'lost');save();resetInput();$('toast').textContent='';screen(win?'大成功！ 全部クリア！':'またチャレンジしよう！','スコア '+score+' 点 ／ ベスト '+best+' 点','もういちど',true);$('pause').textContent='一時停止';hud();}
function burst(x,y,color,count=14){for(let i=0;i<count;i++){let a=Math.random()*Math.PI*2,s=30+Math.random()*90;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,t:.55,color});}}
function damage(){if(powers.shield>0){burst(shipX,H-43,ITEM_TYPES.shield.color,8);audio.effect('block');return;}if(invincible>0)return;lives--;audio.effect('damage');burst(shipX,H-43,'#ff91ab',20);invincible=2;enemyShots=[];hud();if(lives<=0)finish(false);}
function update(dt){if(mode==='playing'||mode==='title')elapsed+=dt;for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.t-=dt;}particles=particles.filter(p=>p.t>0);if(mode!=='playing')return;
 invincible=Math.max(0,invincible-dt);shotTimer-=dt;
 let move=(held.right.size||keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(held.left.size||keys.has('ArrowLeft')||keys.has('KeyA')?1:0);shipX=Math.max(20,Math.min(W-20,shipX+move*260*dt));
 updateItems(dt);
 if((held.fire.size||keys.has('Space'))&&shotTimer<=0){shots.push({x:shipX,y:H-62});shotTimer=powers.rapid>0?cfg.cool/2:cfg.cool;audio.effect('shot');}
 if(transition>0){transition-=dt;if(transition<=0)$('toast').textContent='';return;}
 const alive=enemies.filter(e=>e.alive);if(!alive.length){if(level===MAX_WAVE){finish(true);return;}level++;spawn();hud();return;}
 const speed=(cfg.speed*.23+(level-1)*1.2)*(1+(1-alive.length/enemies.length)*.3);
 for(const e of alive){e.y+=speed*dt;e.x=e.anchor+Math.sin(elapsed*1.35+e.phase)*Math.min(11,e.y*.045);}
 if(alive.some(e=>e.y>=H-85)){finish(false);return;}
 enemyTimer-=dt;if(enemyTimer<=0){let bottom=alive.filter(e=>!alive.some(o=>Math.abs(o.x-e.x)<10&&o.y>e.y));const e=bottom[Math.floor(Math.random()*bottom.length)];enemyShots.push({x:e.x,y:e.y+16});enemyTimer=cfg.enemyShot/(1+(level-1)*.12);}
 for(const b of shots){b.y-=430*dt;for(const e of alive){if(e.alive&&Math.abs(b.x-e.x)<16&&Math.abs(b.y-e.y)<25){e.alive=false;b.y=-99;score+=(3-e.type)*10*(powers.double>0?2:1);dropItem(e);audio.effect('hit');burst(e.x,e.y,['#ceab73','#b6c985','#c48d62'][e.type]);hud();break;}}}
 shots=shots.filter(b=>b.y>-20);for(const b of enemyShots){b.y+=(cfg.bullet+(level-1)*10)*dt;if(Math.abs(b.x-shipX)<17&&Math.abs(b.y-(H-43))<17){b.y=H+99;damage();if(mode!=='playing')break;}}enemyShots=enemyShots.filter(b=>b.y<H+20);
}
function ship(){
 if(powers.shield>0){
  ctx.save();ctx.translate(shipX,H-43);ctx.beginPath();ctx.arc(0,0,31,0,Math.PI*2);
  ctx.fillStyle='#75dfff18';ctx.fill();ctx.strokeStyle=ITEM_TYPES.shield.color;ctx.lineWidth=2.4;
  ctx.globalAlpha=powers.shield<2?.55+.35*Math.sin(elapsed*18):.95;ctx.stroke();ctx.restore();
 }
 ctx.save();ctx.translate(shipX,H-43);if(invincible>0&&Math.floor(elapsed*12)%2===0)ctx.globalAlpha=.35;ctx.fillStyle='#80f4d1';ctx.beginPath();ctx.moveTo(0,-20);ctx.lineTo(19,14);ctx.lineTo(8,10);ctx.lineTo(0,14);ctx.lineTo(-8,10);ctx.lineTo(-19,14);ctx.closePath();ctx.fill();ctx.fillStyle='#f6ffff';ctx.fillRect(-4,-5,8,13);ctx.fillStyle='#ffbc75';ctx.fillRect(-4,15,8,6+Math.sin(elapsed*25)*3);ctx.restore();}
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
function drawItems(){
 for(const item of items){
  const spec=ITEM_TYPES[item.kind];ctx.save();ctx.translate(item.x,item.y);
  ctx.shadowBlur=8;ctx.shadowColor=spec.color;
  ctx.beginPath();ctx.arc(0,-4,29,0,Math.PI*2);ctx.fillStyle='#203d35ee';ctx.fill();
  ctx.strokeStyle=spec.color;ctx.lineWidth=2.6;ctx.stroke();ctx.shadowBlur=0;
  const loaded=characterAtlas&&characterAtlas.complete&&characterAtlas.naturalWidth===448&&characterAtlas.naturalHeight===1568;
  if(loaded){
   ctx.drawImage(characterAtlas,SPRITE_COLS[item.kind]*SPRITE_SIZE,currentSeason.row*SPRITE_SIZE,
    SPRITE_SIZE,SPRITE_SIZE,-29,-34,58,58);
  }else{
   // Always remain playable, even if the artwork could not be loaded.
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 25px system-ui,sans-serif';
   ctx.fillStyle=spec.color;ctx.fillText(spec.symbol,0,-4);
  }
  const caption=spec.symbol+' '+spec.caption;
  ctx.beginPath();ctx.moveTo(-27,23);ctx.lineTo(27,23);ctx.quadraticCurveTo(32,23,32,28);
  ctx.lineTo(32,36);ctx.quadraticCurveTo(32,41,27,41);ctx.lineTo(-27,41);
  ctx.quadraticCurveTo(-32,41,-32,36);ctx.lineTo(-32,28);ctx.quadraticCurveTo(-32,23,-27,23);ctx.closePath();
  ctx.fillStyle='#102923';ctx.fill();ctx.strokeStyle=spec.color;ctx.lineWidth=1.3;ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui,sans-serif';
  ctx.fillStyle=spec.color;ctx.fillText(caption,0,32);
  ctx.restore();
 }
}
function draw(){const cw=canvas.width,ch=canvas.height;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cw,ch);const scale=Math.min(cw/W,ch/H),ox=(cw-W*scale)/2,oy=(ch-H*scale)/2;ctx.setTransform(scale,0,0,scale,ox,oy);
 ctx.fillStyle='#bbd89d';for(const s of stars){ctx.globalAlpha=.1+s.r*.1;ctx.beginPath();ctx.arc(s.x+Math.sin(elapsed*.25+s.x)*4,(s.y+elapsed*s.s*.2)%H,s.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
 // A branch across the top makes each silk thread's anchor visible.
 ctx.lineCap='round';ctx.strokeStyle='#68543d';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(-12,13);ctx.bezierCurveTo(120,29,270,9,435,23);ctx.stroke();
 for(let i=0;i<9;i++){ctx.save();ctx.translate(16+i*49,17);ctx.rotate((i%2?1:-1)*.45);ctx.fillStyle=i%2?'#4f7957':'#6c8c5e';ctx.beginPath();ctx.ellipse(0,9,6,14,.5,0,Math.PI*2);ctx.fill();ctx.restore();}ctx.lineCap='butt';
 ctx.strokeStyle='#4a6c57';ctx.setLineDash([3,7]);ctx.beginPath();ctx.moveTo(12,H-83);ctx.lineTo(W-12,H-83);ctx.stroke();ctx.setLineDash([]);
 for(const e of enemies){if(e.alive)bagworm(e);}
 drawItems();
 ctx.shadowBlur=8;ctx.shadowColor='#b1ffef';ctx.fillStyle='#b1ffef';for(const b of shots)ctx.fillRect(b.x-2,b.y-8,4,14);ctx.shadowColor='#ffc083';ctx.fillStyle='#ffc083';for(const b of enemyShots){ctx.beginPath();ctx.ellipse(b.x,b.y,3,6,.3,0,Math.PI*2);ctx.fill();}ctx.shadowBlur=0;
 for(const p of particles){ctx.globalAlpha=Math.max(0,p.t/.55);ctx.fillStyle=p.color;ctx.fillRect(p.x-2,p.y-2,4,4);}ctx.globalAlpha=1;ship();}
function frame(now){const dt=Math.min((now-last)/1000||0,.04);last=now;refreshSeason();update(dt);draw();audio.tick();requestAnimationFrame(frame);}
// Game UI must not enter the iOS text-selection / context-menu mode.
const app=$('gameApp'),controls=$('gameControls'),hint=$('gameHint');
const padIds=['left','right','fire'];
function preventNative(e){if(e.cancelable!==false)e.preventDefault();}
function clearGameSelection(){
 const selection=document.getSelection?.();
 if(selection&&selection.rangeCount&&!selection.isCollapsed)selection.removeAllRanges();
}
for(const ev of ['selectstart','contextmenu','dragstart'])app.addEventListener(ev,preventNative);
document.addEventListener('selectionchange',()=>{if(mode==='playing')clearGameSelection();});

// Prefer Touch Events for actual fingers in iOS Safari and WKWebView.
// Pointer-only touch devices, mice and pens keep the Pointer Events path.
// Separate IDs support simultaneous left/right and fire without duplication.
const touchEvents='ontouchstart' in window;
const touchKey=t=>'t:'+t.identifier,pointerKey=e=>'p:'+e.pointerId;
const isTouchPointer=e=>touchEvents&&e.pointerType==='touch';
function pressed(key){return drag===key||padIds.some(id=>held[id].has(key));}
function pressPad(id,key){
 if(mode!=='playing')return;
 clearGameSelection();
 const first=held[id].size===0;
 held[id].add(key);$(id).classList.add('pressed');
 audio.unlock();if(id!=='fire'&&first)audio.effect('move');
}
function releaseInput(key){
 for(const id of padIds){
  if(held[id].delete(key)&&!held[id].size)$(id).classList.remove('pressed');
 }
 if(drag===key)drag=null;
}
function capture(el,e){try{el.setPointerCapture?.(e.pointerId);}catch{/* document-level cleanup remains active */}}
function point(e){const r=canvas.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);return Math.max(20,Math.min(W-20,(e.clientX-r.left-(r.width-W*s)/2)/s));}
function startDrag(key,e){
 if(mode!=='playing'||drag!==null)return;
 clearGameSelection();drag=key;shipX=point(e);
 audio.unlock();audio.effect('move');
}
const nonPassive={passive:false};
for(const id of padIds){
 const b=$(id);
 b.addEventListener('pointerdown',e=>{
  if(isTouchPointer(e)||(e.pointerType==='mouse'&&e.button!==0))return;
  preventNative(e);if(mode!=='playing')return;
  pressPad(id,pointerKey(e));capture(b,e);
 });
 // iOS must receive preventDefault on the actual touchstart, not only pointerdown.
 b.addEventListener('touchstart',e=>{
  if(!touchEvents)return;
  preventNative(e);
  for(const t of Array.from(e.changedTouches))pressPad(id,touchKey(t));
 },nonPassive);
 b.addEventListener('lostpointercapture',e=>releaseInput(pointerKey(e)));
}
canvas.addEventListener('pointerdown',e=>{
 if(isTouchPointer(e)||(e.pointerType==='mouse'&&e.button!==0))return;
 preventNative(e);if(mode!=='playing')return;
 startDrag(pointerKey(e),e);capture(canvas,e);
});
canvas.addEventListener('touchstart',e=>{
 if(!touchEvents)return;
 preventNative(e);
 for(const t of Array.from(e.changedTouches))startDrag(touchKey(t),t);
},nonPassive);
canvas.addEventListener('lostpointercapture',e=>releaseInput(pointerKey(e)));

// Gaps between buttons and the on-screen hint must not start a native gesture.
for(const el of [controls,hint]){
 for(const ev of ['touchstart','touchmove'])el.addEventListener(ev,preventNative,nonPassive);
}
// Release tracking at document level, including a finger lifted off its button.
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,e=>releaseInput(pointerKey(e)),true);
document.addEventListener('pointermove',e=>{
 if(mode==='playing'&&drag===pointerKey(e))shipX=point(e);
},true);
document.addEventListener('touchmove',e=>{
 let active=false;
 for(const t of Array.from(e.changedTouches)){
  const key=touchKey(t);
  if(pressed(key)){active=true;if(mode==='playing'&&drag===key)shipX=point(t);}
 }
 if(active)preventNative(e);
},{capture:true,passive:false});
for(const ev of ['touchend','touchcancel'])document.addEventListener(ev,e=>{
 for(const t of Array.from(e.changedTouches))releaseInput(touchKey(t));
},true);
document.addEventListener('keydown',e=>{if(e.target.matches('select,input,textarea')||$('instructions').open)return;if(['ArrowLeft','ArrowRight','Space','KeyA','KeyD'].includes(e.code)&&mode==='playing'){e.preventDefault();audio.unlock();if(!e.repeat&&e.code!=='Space')audio.effect('move');keys.add(e.code);}if(e.code==='KeyP'&&!e.repeat){audio.unlock();pause();}});document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{if(mode==='playing')pause();else audio.silence();resetInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='playing')pause();else audio.silence();}else refreshSeason(true);});window.addEventListener('pagehide',()=>{if(mode==='playing')pause();else audio.silence();save();resetInput();});
$('start').onclick=()=>{audio.unlock();mode==='paused'?pause():start();};$('pause').onclick=()=>{audio.unlock();pause();};$('home').onclick=()=>{save();mode='title';audio.setPlaying(false,true);resetInput();resetItems();enemies=[];shots=[];enemyShots=[];$('toast').textContent='';$('pause').textContent='一時停止';screen('みのむし、ぶらりん！','全5ウェーブにチャレンジしよう。','あそぶ');};
$('help').onclick=()=>{helpResume=mode==='playing';if(helpResume)pause();$('instructions').showModal();};$('closeHelp').onclick=()=>{audio.unlock();$('instructions').close();};$('instructions').addEventListener('close',()=>{if(helpResume&&mode==='paused')pause();helpResume=false;});
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
refreshSeason(true);powerHud();hud();resize();requestAnimationFrame(frame);
})();
