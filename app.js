'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  start: {x:960,y:850}, end: {x:960,y:230},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  firstChange:.35, toadAt:.73, firstEnd:.4, secondStart:.6, slideMs:950, smoothing:11, fadeMs:140, frameMs:150,
  windStrength:0.032, windSpeed:0.00075, maxSwayPx:12,
  waterAmplitude:24, waterPeriodMs:6500,
};
const canvas=document.querySelector('#pond'),ctx=canvas.getContext('2d');
const scene=document.querySelector('#scene'),hotspots=document.querySelector('#plant-hotspots');
const dialog=document.querySelector('#info'),back=document.querySelector('#back'),forward=document.querySelector('#forward');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const assets=window.SCENE_ASSETS;
const names=assets.map(a=>a.title),assetByTitle=Object.fromEntries(assets.map(a=>[a.title,a]));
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
 if(!name.includes('边草')){ctx.drawImage(images[name],0,0);return;}
 const b=assetByTitle[name].bounds;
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
 else target=Math.max(secondStart,clamp(target+delta*(1-secondStart)));
}
function move(dt){
 if(dialog.open)return;
 if(reduced.matches){progress=target;return}
 const {firstEnd,secondStart,slideMs}=CONFIG;
 const gap=target-progress;
 const boundary=gap>0?firstEnd:secondStart;
 if((progress>=firstEnd && progress<=secondStart) &&
    ((gap>0 && progress<secondStart)||(gap<0 && progress>firstEnd))){
  const step=(secondStart-firstEnd)*dt*1000/slideMs;
  progress=gap>0?Math.min(secondStart,progress+step):Math.max(firstEnd,progress-step);
 }else{
  const goal=(progress-boundary)*(target-boundary)<0?boundary:target;
  const amount=Math.min(Math.abs(goal-progress)*(1-Math.exp(-CONFIG.smoothing*dt)),dt*.55);
  progress+=Math.sign(goal-progress)*amount;
  if(Math.abs(goal-progress)<.0005)progress=goal;
 }
}
// Recalculate each stage's shared crop from the current asset manifest.
function spriteBounds(names){
 const boxes=names.map(name=>assetByTitle[name].bounds);
 const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
 return [x,y,Math.max(...boxes.map(b=>b[0]+b[2]))-x,Math.max(...boxes.map(b=>b[1]+b[3]))-y];
}
const sprites=[['蝌蚪1-1','蝌蚪1-2'],['蝌蚪2-1','蝌蚪2-2']].map(names=>({names,box:spriteBounds(names)}));
function drawSprite(index,opacity,time,x,y){if(opacity<=0)return;const s=sprites[index],b=s.box;const frame=!reduced.matches?Math.floor(time/CONFIG.frameMs)%s.names.length:0;ctx.globalAlpha=opacity;ctx.drawImage(images[s.names[frame]],...b,x-b[2]/2,y-b[3]/2,b[2],b[3]);ctx.globalAlpha=1}
function paintPond(time,p){
 ctx.drawImage(images['湖面'],0,0);
 drawWater(time);
 ground.forEach(name=>ctx.drawImage(images[name],0,0));
 const t=smooth(p);
 const x=CONFIG.start.x+(CONFIG.end.x-CONFIG.start.x)*t;
 const y=CONFIG.start.y+(CONFIG.end.y-CONFIG.start.y)*t;
 const fade=reduced.matches?Number(p>=CONFIG.firstChange):smooth((p-CONFIG.firstChange+.035)/.07);
 drawSprite(0,1-fade,time,x,y);
 drawSprite(1,fade,time,x,y);
 scenery.forEach((name,index)=>{
  ctx.save();
  if(hover===name)ctx.filter='brightness(1.06) drop-shadow(0 0 4px #d9f4a5)';
  drawPlant(name,index,time);
  ctx.restore();
 });
 positionAnnotation(x,y);
}
const hint=document.querySelector('.hints p+p');
const state=document.querySelector('#state');
function render(time){
 const dt=Math.min((time-last)/1000,.05);
 last=time;
 move(dt);
 const {firstEnd,secondStart}=CONFIG;
 const first=clamp(progress/firstEnd);
 const slide=clamp((progress-firstEnd)/(secondStart-firstEnd));
 const second=clamp((progress-secondStart)/(1-secondStart));
 const shift=Math.round(canvas.width*smooth(slide));
 ctx.fillStyle='#fff';
 ctx.fillRect(0,0,1920,1080);
 if(shift<1920){
  ctx.save();
  ctx.translate(-shift,0);
  ctx.beginPath();ctx.rect(0,0,1920,1080);ctx.clip();
  paintPond(time,first);
  ctx.restore();
 }
 if(shift>0){
  ctx.save();
  ctx.translate(1920-shift,0);
  ctx.beginPath();ctx.rect(0,0,1920,1080);ctx.clip();
  shore.paint(ctx,time,reduced.matches,CONFIG);
  // 第一幕主角完全离开后，第二幕主角才从屏幕左侧水域游入。
  if(slide>.78){
   ctx.translate(shift-1920,0);
   shore.actor(ctx,time,reduced.matches,second,smooth((slide-.78)/.22),CONFIG);
  }
  ctx.restore();
 }
 const act=slide===0?'1':slide===1?'2':'slide';
 if(scene.dataset.act!==act){
  scene.dataset.act=act;
  hotspots.style.display=act==='1'?'':'none';
  hover=null;
  hint.textContent=act==='1'?'点击两侧草丛，了解它的家':'向上滚动，沿原路返回';
  canvas.setAttribute('aria-label',act==='1'?'左右草丛环绕的池塘，一只小蝌蚪在水中成长':'第二幕，蝌蚪游向岸边，长成小蛤蟆');
 }
 const next=slide===0?(first<CONFIG.firstChange?1:2):slide<1?3:second<CONFIG.toadAt?4:5;
 if(stage!==next){
  stage=next;
  state.textContent=['','蝌蚪1','蝌蚪2','池塘与湖岸之间','第二幕，蝌蚪游向岸边','第二幕，小蛤蟆上岸'][stage];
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
function openInfo(){if(!ready||scene.dataset.act!=='1')return;returnFocus=document.activeElement;target=progress;dialog.showModal();document.querySelector('#close').focus()}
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
 ready=true;scene.setAttribute('aria-busy','false');document.querySelector('#loading').remove();requestAnimationFrame(render);
}
shore.load().then(loadAssets).catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
