'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  start: {x:960,y:850}, end: {x:960,y:230},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  firstChange:.35, toadAt:.73, firstEnd:.4, secondStart:.6, slideMs:1150, jumpMs:920, smoothing:10, frameMs:225,
  windStrength:0.032, windSpeed:0.00075, maxSwayPx:12,
  waterAmplitude:24, waterPeriodMs:6500,
};
const canvas=document.querySelector('#pond'),ctx=canvas.getContext('2d');
const scene=document.querySelector('#scene'),hotspots=document.querySelector('#plant-hotspots');
const dialog=document.querySelector('#info'),back=document.querySelector('#back'),forward=document.querySelector('#forward');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const assets=window.SCENE_ASSETS;
const assetByTitle=Object.fromEntries(assets.map(a=>[a.title,a]));
const images={},hotspotNodes={}; let progress=0,target=0,stage=0,last=0,hover=null,ready=false,returnFocus;
const clamp=n=>Math.max(0,Math.min(1,n));
const ground=['草面1','草面2'];
const scenery=['左边草4','左边大石头','左边草3','右边大石头','左边小石头','右边小石头','右边草2','右边草1','左边草2','左边草1','右边草4','右边草3'];
function drawWater(time){
 const wave=images['湖面波1-1'];
 const margin=CONFIG.waterAmplitude;
 const offset=reduced.matches?0:margin*Math.sin(time*2*Math.PI/CONFIG.waterPeriodMs);
 // 等比留出两侧移动余量，保证换向时水波仍覆盖画布。
 const width=canvas.width+2*margin;
 const height=canvas.height*width/canvas.width;
 ctx.drawImage(wave,offset-margin,(canvas.height-height)/2,width,height);
}
// edge = -1 左侧截边，1 右侧截边。预留完整摆幅和 2px 抗锯齿余量。
function plantMatrix(root, reach, edge, wind, strength=1){
 const amplitude=Math.min(CONFIG.windStrength*strength,CONFIG.maxSwayPx/reach);
 const shear=amplitude*wind;
 const margin=edge*(amplitude*reach+2);
 return [1,0,shear,1,margin-shear*root,0];
}
function drawPlant(name,index,time){
 const b=assetByTitle[name].bounds;
 if(!name.includes('边草')){ctx.drawImage(images[name],...b,...b);return;}
 const edge=b[0]===0?-1:b[0]+b[2]===canvas.width?1:0;
 const wind=reduced.matches?0:Math.sin(time*CONFIG.windSpeed+index*.6);
 const matrix=plantMatrix(b[1]+b[3],b[3],edge,wind);
 hotspotNodes[name]?.setAttribute('transform',`matrix(${matrix.join(' ')})`);
 ctx.transform(...matrix);
 ctx.drawImage(images[name],...b,...b);
}
function positionAnnotation(x,y){
 if(!dialog.open)return;
 const r=canvas.getBoundingClientRect(),scale=r.width/1920,cx=r.left+x*scale,cy=r.top+y*scale,radius=Math.max(19,95*scale);
 dialog.style.setProperty('--card-left',`${Math.min(innerWidth-290,r.left+r.width*.64)}px`);
 dialog.style.setProperty('--card-top',`${r.top+r.height*.07}px`);
 const card=dialog.querySelector('.dialog-content').getBoundingClientRect();
 const ring=document.querySelector('#tracking-ring');ring.setAttribute('cx',cx);ring.setAttribute('cy',cy);ring.setAttribute('r',radius);
 const ex=innerWidth<=700?card.left+card.width*.75:card.left,ey=innerWidth<=700?card.top:Math.min(card.bottom-28,Math.max(card.top+28,cy));
 const angle=Math.atan2(ey-cy,ex-cx),sx=cx+Math.cos(angle)*radius,sy=cy+Math.sin(angle)*radius;
 document.querySelector('#tracking-line').setAttribute('d',`M ${sx} ${sy} L ${ex} ${ey}`);
}
function smooth(value) {
 const t=clamp(value);
 return t*t*(3-2*t);
}
function advance(delta){
 if(!ready || dialog.open || !delta)return;
 const {firstEnd,secondStart}=CONFIG;
 // 每幕保留原有滚动手感。到达边界后一次滑动完整切幕，反向输入可中途折返。
 if(target===firstEnd && delta>0) target=secondStart;
 else if(target===secondStart && delta<0) target=firstEnd;
 else if(target<=firstEnd) target=Math.min(firstEnd,clamp(target+delta*firstEnd));
 else{
  // 一次越过起跳点就完整跳到岸上。回滚时从当前姿势原路返回。
  const takeoff=secondStart+CONFIG.toadAt*(1-secondStart);
  if(target===1 && delta<0)target=takeoff;
  else{
   target=Math.max(secondStart,clamp(target+delta*(1-secondStart)));
   if(target>takeoff)target=1;
  }
 }
}
// 用行程时间来计算速度，跨过幕的边界也不会被强制刹停。
let velocity=0;
function move(dt){
 if(dialog.open)return;
 if(reduced.matches){progress=target;velocity=0;return}
 const {firstEnd,secondStart,slideMs,smoothing}=CONFIG;
 const gap=target-progress;
 const inSlide=(progress>firstEnd && progress<secondStart) ||
   (progress===firstEnd && gap>0) || (progress===secondStart && gap<0);
 // 靠岸时放慢，快速连滚时也给成长、蹬腿和落地留出时间。
 const local=(progress-secondStart)/(1-secondStart);
 const nearShore=smooth((local-.32)/.25);
 const jumpRate=(1-secondStart)*(1-CONFIG.toadAt)*1000/CONFIG.jumpMs;
 const approach=smooth((local-CONFIG.toadAt+.10)/.10);
 const rate=inSlide ? (secondStart-firstEnd)*1000/slideMs :
   (.46-.25*nearShore)*(1-approach)+jumpRate*approach;
 const desired=Math.max(-1,Math.min(1,gap*smoothing/rate));
 velocity+=(desired-velocity)*(1-Math.exp(-4*smoothing*dt));
 const next=clamp(progress+velocity*rate*dt);
 if(Math.abs(gap)<.0001 || (target-next)*gap<=0){
  progress=target;
  velocity=0;
 }else{
  progress=next;
 }
}
// Recalculate each stage's shared crop from the current asset manifest.
function spriteBounds(names){
 const boxes=names.map(name=>assetByTitle[name].bounds);
 const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
 return [x,y,Math.max(...boxes.map(b=>b[0]+b[2]))-x,Math.max(...boxes.map(b=>b[1]+b[3]))-y];
}
const sprites=[['蝌蚪1-1','蝌蚪1-2'],['蝌蚪2-1','蝌蚪2-2']].map(names=>({names,box:spriteBounds(names)}));
// 同一个时钟驱动两幕的摆尾。停下时慢慢游动，加速时加快摆尾。
let phase=0;
function swimWeight(){
 return reduced.matches ? 0 : (1-Math.cos(phase))/2;
}

// 在透明小画布上按权重相加。重合的身体保持实色，不透出水面。
const actorLayer=document.createElement('canvas');
actorLayer.width=actorLayer.height=512;
const ink=actorLayer.getContext('2d');
function drawActor(ctx,x,y,paint){
 ink.clearRect(0,0,512,512);
 ink.save();
 ink.translate(256,256);
 ink.globalCompositeOperation='lighter';
 paint(ink);
 ink.restore();
 ctx.drawImage(actorLayer,x-256,y-256);
}

// 在两张摆尾原画间补 11 帧。逐行对齐尾部再着色，避免左右两条半透明的尾巴。
// 只在素材加载时计算，播放时按相邻帧权重取样。
function swimFrames(a,b,[x,y,w,h]){
 const pad=4;
 function layer(){
  const el=document.createElement('canvas');
  el.width=w+pad*2;
  el.height=h+pad*2;
  return el;
 }
 function crop(image){
  const el=layer();
  el.getContext('2d').drawImage(image,x,y,w,h,pad,pad,w,h);
  return el;
 }
 const first=crop(a),last=crop(b);
 function centerline(el){
  const pixels=el.getContext('2d').getImageData(pad,pad,w,h).data;
  const xs=[];
  for(let row=0;row<h;row++){
   let mass=0,sum=0;
   for(let col=0;col<w;col++){
    // 降低投影和透明边缘的权重。
    const alpha=pixels[4*(row*w+col)+3]/255;
    mass+=alpha*alpha;
    sum+=col*alpha*alpha;
   }
   xs.push(mass>.5 ? sum/mass : null);
  }
  return xs;
 }
 let from,to;
 try{
  from=centerline(first);
  to=centerline(last);
 }catch(error){
  // 部分浏览器禁止 file:// 读取像素，仍可用原画连续混合。
  if(error.name==='SecurityError')return [first,last];
  throw error;
 }
 const shift=from.map((_,row)=>{
  let sum=0,n=0;
  for(let r=Math.max(0,row-3);r<=Math.min(h-1,row+3);r++){
   if(from[r]===null || to[r]===null)continue;
   sum+=to[r]-from[r];
   n++;
  }
  return n ? sum/n : 0;
 });
 const frames=[first];
 for(let i=1;i<12;i++){
  const f=i/12;
  const el=layer(),c=el.getContext('2d');
  c.globalCompositeOperation='lighter';
  for(const [source,offset,weight] of [[first,f,1-f],[last,f-1,f]]){
   c.globalAlpha=weight;
   for(let row=0;row<h;row++){
    const top=pad+row;
    c.drawImage(source,0,top,el.width,1,shift[row]*offset,top,el.width,1);
   }
  }
  frames.push(el);
 }
 frames.push(last);
 return frames;
}

function drawSwimFrame(c,frames,opacity,x,y){
 const pos=swimWeight()*(frames.length-1);
 const i=Math.floor(pos);
 const frac=pos-i;
 c.globalAlpha=opacity*(1-frac);
 c.drawImage(frames[i],x,y);
 if(frac>0){
  c.globalAlpha=opacity*frac;
  c.drawImage(frames[i+1],x,y);
 }
}
function drawSprite(c,index,opacity){
 if(opacity<=0)return;
 const {frames}=sprites[index];
 c.save();
 const sway=reduced.matches ? 0 : Math.sin(phase);
 c.translate(1.7*sway,0);
 c.rotate(.026*sway);
 drawSwimFrame(c,frames,opacity,-frames[0].width/2,-frames[0].height/2);
 c.restore();
}

function drawTraveler(t,x,y){
 const turn=smooth((t-.46)/.25);
 drawActor(ctx,x,y,c=>{
  // 从俯视转到侧面。先绕头部转向右方，再换成侧面的身体和尾巴。
  const angle=smooth((t-.04)/.55);
  const pivot=19;
  c.save();
  c.translate(0,-pivot*(1-angle));
  c.rotate(2.02*angle);
  c.scale(1-.18*angle,1-.25*angle);
  c.translate(0,pivot);
  drawSprite(c,1,1-turn);
  c.restore();
  shore.drawSwimmer(c,.77,turn);
 });
}
function paintPond(time,p,showActor){
 ctx.drawImage(images['湖面'],0,0);
 drawWater(time);
 ground.forEach(name=>ctx.drawImage(images[name],0,0));
 const t=smooth(p);
 const x=CONFIG.start.x+(CONFIG.end.x-CONFIG.start.x)*t;
 const y=CONFIG.start.y+(CONFIG.end.y-CONFIG.start.y)*t;
 if(showActor){
  const fade=reduced.matches?Number(p>=CONFIG.firstChange):smooth((p-CONFIG.firstChange+.07)/.14);
  drawActor(ctx,x,y,c=>{
   drawSprite(c,0,1-fade);
   drawSprite(c,1,fade);
  });
 }
 scenery.forEach((name,index)=>{
  ctx.save();
  if(hover===name)ctx.filter='brightness(1.06) drop-shadow(0 0 4px #d9f4a5)';
  drawPlant(name,index,time);
  ctx.restore();
 });
 positionAnnotation(x,y);
}
// 两景重叠的水域使用渐变遮罩，两个端点仍显示完整原图。
const incoming=document.createElement('canvas');
incoming.width=canvas.width;
incoming.height=canvas.height;
const shoreCtx=incoming.getContext('2d');
function paintTransition(time,slide){
 const t=smooth(slide);
 const w=canvas.width,h=canvas.height;
 const overlap=Math.round(360*Math.sin(Math.PI*t));
 const left=Math.round((w-overlap)*(1-t));
 ctx.save();
 ctx.translate(left+overlap-w,0);
 paintPond(time,1,false);
 ctx.restore();

 shoreCtx.save();
 shoreCtx.beginPath();
 shoreCtx.rect(0,0,w-left,h);
 shoreCtx.clip();
 shoreCtx.fillStyle='#fff';
 shoreCtx.fillRect(0,0,w,h);
 shore.paint(shoreCtx,time,false,CONFIG);
 if(overlap>0){
  const mask=shoreCtx.createLinearGradient(0,0,overlap,0);
  mask.addColorStop(0,'transparent');
  mask.addColorStop(1,'black');
  shoreCtx.globalCompositeOperation='destination-in';
  shoreCtx.fillStyle=mask;
  shoreCtx.fillRect(0,0,overlap,h);
 }
 shoreCtx.restore();
 if(left<w)ctx.drawImage(incoming,0,0,w-left,h,left,0,w-left,h);
 // 主角单独沿弧线游过接缝，镜头运动不再把它带出画面。
 const x=CONFIG.end.x+(shore.start.x-CONFIG.end.x)*t;
 const y=CONFIG.end.y+(shore.start.y-CONFIG.end.y)*t+55*Math.sin(Math.PI*t);
 drawTraveler(t,x,y);
}

const hint=document.querySelector('.hints p+p');
const state=document.querySelector('#state');
function render(time){
 const dt=Math.min((time-last)/1000,.05);
 last=time;
 move(dt);
 if(!reduced.matches){
  phase+=Math.PI*dt*1000/CONFIG.frameMs*(.62+.48*Math.abs(velocity));
 }
 const {firstEnd,secondStart}=CONFIG;
 const first=clamp(progress/firstEnd);
 const slide=clamp((progress-firstEnd)/(secondStart-firstEnd));
 const second=clamp((progress-secondStart)/(1-secondStart));
 ctx.fillStyle='#fff';
 ctx.fillRect(0,0,canvas.width,canvas.height);
 if(slide===0){
  paintPond(time,first,true);
 }else if(slide===1){
  shore.paint(ctx,time,reduced.matches,CONFIG);
  shore.actor(ctx,time,reduced.matches,second,CONFIG);
 }else{
  paintTransition(time,slide);
 }
 const act=slide===0?'1':slide===1?'2':'slide';
 if(scene.dataset.act!==act){
  scene.dataset.act=act;
  hotspots.style.display=act==='1'?'':'none';
  hover=null;
  hint.textContent=act==='1'?'点击两侧草丛，了解它的家':'向上滚动，沿原路返回';
  canvas.setAttribute('aria-label',act==='1'?'左右草丛环绕的池塘，一只小蝌蚪在水中成长':'第二幕，蝌蚪游向岸边，长成小蛤蟆');
 }
 const next=slide===0?(first<CONFIG.firstChange?1:2):slide<1?3:shore.isToad(second,CONFIG)?5:4;
 if(stage!==next){
  stage=next;
  state.textContent=['','蝌蚪1','蝌蚪2','池塘与湖岸之间','第二幕，蝌蚪游向岸边','第二幕，蝌蚪在空中变成小蛤蟆，落到岸上'][stage];
  scene.dataset.stage=String(stage);
 }
 back.disabled=target<=0;forward.disabled=target>=1;
 scene.dataset.progress=progress.toFixed(5);
 requestAnimationFrame(render);
}
window.addEventListener('wheel',e=>{if(dialog.open)return;e.preventDefault();const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;advance(Math.max(-100,Math.min(100,e.deltaY*units))*CONFIG.wheelSensitivity)},{passive:false});
let touchY=null;
scene.addEventListener('touchstart',e=>{touchY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
scene.addEventListener('touchmove',e=>{if(dialog.open||touchY===null)return;e.preventDefault();const y=e.touches[0].clientY;advance(Math.max(-60,Math.min(60,touchY-y))*CONFIG.touchSensitivity);touchY=y},{passive:false});
scene.addEventListener('touchend',()=>touchY=null);
back.onclick=()=>advance(-CONFIG.buttonStep);forward.onclick=()=>advance(CONFIG.buttonStep);
window.addEventListener('keydown',e=>{if(dialog.open||e.target.closest('button'))return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();advance((e.key==='ArrowDown'||e.key==='PageDown'?1:-1)*CONFIG.buttonStep)}});
function openInfo(){if(!ready||scene.dataset.act!=='1')return;returnFocus=document.activeElement;target=progress;velocity=0;dialog.showModal();document.querySelector('#close').focus()}
for(const name of scenery){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d',assetByTitle[name].hitPath);path.dataset.asset=name;
 if(name.includes('边草')){
  path.classList.add('plant-hotspot');path.setAttribute('role','button');path.setAttribute('tabindex','0');path.setAttribute('aria-label',`${name}：蝌蚪生活在哪里？`);
  path.onpointerenter=()=>hover=name;path.onpointerleave=()=>hover=null;path.onfocus=()=>hover=name;path.onblur=()=>hover=null;
  path.onclick=()=>{path.focus();openInfo()};path.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openInfo()}};
 }else{path.classList.add('stone-hit-blocker');path.setAttribute('aria-hidden','true');}
 hotspots.append(path);hotspotNodes[name]=path;
}
document.querySelector('#close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>returnFocus?.focus());
async function loadAssets(){
 // Sequential decode and immediate downsampling keep the large originals out of memory.
 for(const asset of assets){
  await new Promise((resolve,reject)=>{
   const img=new Image();
   img.onload=()=>{const layer=document.createElement('canvas');layer.width=1920;layer.height=1080;const c=layer.getContext('2d');const scale=Math.min(1920/img.naturalWidth,1080/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale;c.drawImage(img,(1920-w)/2,(1080-h)/2,w,h);images[asset.title]=layer;img.onload=null;img.src='';resolve()};
   img.onerror=()=>reject(new Error('素材加载失败：'+asset.title+'（'+asset.file+'）'));
   img.src=asset.file.split('/').map(encodeURIComponent).join('/')+'?v='+asset.version;
  });
 }
 for(const sprite of sprites){
  sprite.frames=swimFrames(...sprite.names.map(name=>images[name]),sprite.box);
  for(const name of sprite.names)delete images[name];
 }
 ready=true;scene.setAttribute('aria-busy','false');document.querySelector('#loading').remove();requestAnimationFrame(render);
}
shore.load().then(loadAssets).catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
