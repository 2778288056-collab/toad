'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  crowdSlideMs:900, crowdWalkMs:2600, crowdSensitivity:1.3,
  start: {x:960,y:850}, end: {x:960,y:230},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  firstChange:.35, toadAt:.73, firstEnd:.28, secondStart:.42, secondEnd:.70, thirdStart:.82,
  slideMs:1680, jumpMs:920, feedingSlideMs:1580, feedingMs:1200, feedingThreshold:.18,
  feedingEnd:.93, roadSlideMs:3600, roadJumpHeight:172,
  roadEnd:.96, nightStart:.975, nightSlideMs:1100, walkMs:3000, walkSensitivity:1,
  nightEnd:.986, crossingStart:.991, crossingSlideMs:950, crossingMs:2300,
  crossingSensitivity:1.25, carArrivalMs:4100,
  smoothing:10, frameMs:225, shallowAmplitude:14,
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
const ground=['草面1','草面2'].filter(name=>assetByTitle[name]);
const scenery=['左边草4','左边大石头','左边草3','右边大石头','左边小石头','右边小石头','右边草2','右边草1','左边草2','左边草1','右边草4','右边草3'];
// 取原画中央的连续水纹向两侧延伸。避免镜头推近后露出原图两道竖向切边。
function prepareWater(){
 const lake=images['湖面'];
 const layer=document.createElement('canvas');
 layer.width=canvas.width;
 layer.height=canvas.height;
 const c=layer.getContext('2d');
 const left=516,right=1372;
 c.drawImage(lake,left,8,right-left,1064,left,0,right-left,layer.height);
 c.scale(-1,1);
 c.drawImage(lake,left,8,left,1064,-left,0,left,layer.height);
 const width=layer.width-right;
 c.drawImage(lake,right-width,8,width,1064,-layer.width,0,width,layer.height);
 images['湖面']=layer;
}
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
function drawPlant(ctx,name,index,time){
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
let feedingInput=0;
let fed=false;
function advance(delta){
 if(!ready || dialog.open || !delta)return;
 const {firstEnd,secondStart,secondEnd,thirdStart,feedingEnd,roadEnd,nightStart,nightEnd,crossingStart}=CONFIG;
 if(crossing.result){
  if(crossing.result==='safe' && (delta>0 || crowd.active)){
   crowd.advance(delta);
   return;
  }
  if(delta<0){
   crowd.reset();
   crossing.reset();
   progress=target=crossingStart;
  }
  return;
 }
 if(progress>nightEnd && progress<crossingStart){
  target=delta<0?nightEnd:crossingStart;
  return;
 }
 if(target>=crossingStart){
  if(delta<0 && target===crossingStart)target=nightEnd;
  else target=Math.min(1,Math.max(crossingStart,target+delta*(1-crossingStart)*CONFIG.crossingSensitivity));
  return;
 }
 if(target===nightEnd && delta>0 && progress===nightEnd){target=crossingStart;return;}
 // 回到路边前吃掉多余的反向输入，避免惯性滚动越过第四幕。
 if(progress>roadEnd && (progress<nightStart || target===roadEnd)){
  target=delta<0?roadEnd:nightStart;
  return;
 }
 if(target>=nightStart){
  if(target===nightStart && delta<0)target=roadEnd;
  else target=Math.min(nightEnd,Math.max(nightStart,target+delta*(nightEnd-nightStart)*CONFIG.walkSensitivity));
  return;
 }
 if(target===roadEnd || progress>feedingEnd){
  if(delta<0)target=feedingEnd;
  else target=progress===roadEnd?nightStart:roadEnd;
  return;
 }
 if(target===feedingEnd){
  if(progress<feedingEnd)return;
  if(delta>0)target=roadEnd;
  else{
   // 跳过捕食时间段，带着吞咽后的姿势退回湖岸。
   progress=thirdStart;
   target=secondEnd;
   feedingInput=0;
  }
  return;
 }
 if(progress>secondEnd && progress<thirdStart && delta*(target-progress)<0){
  target=delta<0?secondEnd:thirdStart;
  return;
 }
 if(target===secondEnd && delta>0){target=thirdStart;return;}
 if(target===thirdStart){
  if(delta<0){feedingInput=0;target=secondEnd;return;}
  // 进场期间的滚动不计入捕食，确保先看到昆虫。
  if(progress<thirdStart)return;
  if(fed){progress=feedingEnd;target=roadEnd;return;}
  feedingInput+=delta;
  if(feedingInput>=CONFIG.feedingThreshold){
   target=CONFIG.feedingEnd;
   hint.previousElementSibling.textContent='小蛤蟆正在捕食';
   hint.textContent='观察它的舌头';
  }
  return;
 }
 // 每幕保留原有滚动手感。到达边界后一次滑动完整切幕，反向输入可中途折返。
 if(progress>firstEnd && progress<secondStart && target>=secondStart && delta<0) target=firstEnd;
 else if(progress>firstEnd && progress<secondStart && target<=firstEnd && delta>0) target=secondStart;
 else if(target===firstEnd && delta>0) target=secondStart;
 else if(target===secondStart && delta<0) target=firstEnd;
 else if(target<=firstEnd) target=Math.min(firstEnd,clamp(target+delta*firstEnd));
 else{
  // 一次越过起跳点就完整跳到岸上。回滚时从当前姿势原路返回。
  const takeoff=secondStart+CONFIG.toadAt*(secondEnd-secondStart);
  if(target===secondEnd && delta<0)target=takeoff;
  else{
   target=Math.max(secondStart,clamp(target+delta*(secondEnd-secondStart)));
   if(target>takeoff)target=secondEnd;
  }
 }
}
// 用行程时间来计算速度，跨过幕的边界也不会被强制刹停。
let velocity=0;
function move(dt){
 if(dialog.open)return;
 if(reduced.matches){progress=target;velocity=0;return}
 const {firstEnd,secondStart,secondEnd,thirdStart,slideMs,smoothing}=CONFIG;
 if(target>=CONFIG.feedingEnd){
  const {feedingEnd,roadEnd,nightStart,feedingMs,roadSlideMs,nightSlideMs,walkMs}=CONFIG;
  const gap=target-progress;
  const beyond=point=>progress>point || (progress===point && gap>0);
  const rate=beyond(CONFIG.crossingStart)?(1-CONFIG.crossingStart)/CONFIG.crossingMs:
    beyond(CONFIG.nightEnd)?(CONFIG.crossingStart-CONFIG.nightEnd)/CONFIG.crossingSlideMs:
    beyond(nightStart)?(CONFIG.nightEnd-nightStart)/walkMs:
    beyond(roadEnd)?(nightStart-roadEnd)/nightSlideMs:
    beyond(feedingEnd)?(roadEnd-feedingEnd)/roadSlideMs:
    (feedingEnd-thirdStart)/feedingMs;
  const step=dt*1000*rate;
  progress=Math.abs(gap)<=step?target:progress+Math.sign(gap)*step;
  return;
 }
 const gap=target-progress;
 const inSlide=(progress>firstEnd && progress<secondStart) ||
   (progress===firstEnd && gap>0) || (progress===secondStart && gap<0);
 // 靠岸时放慢，快速连滚时也给成长、蹬腿和落地留出时间。
 const local=(progress-secondStart)/(secondEnd-secondStart);
 const nearShore=smooth((local-.32)/.25);
 const jumpRate=(secondEnd-secondStart)*(1-CONFIG.toadAt)*1000/CONFIG.jumpMs;
 const approach=smooth((local-CONFIG.toadAt+.10)/.10);
 const after=point=>progress>point || (progress===point && gap>0);
 const rate=after(secondEnd) ? (thirdStart-secondEnd)*1000/CONFIG.feedingSlideMs :
   inSlide ? (secondStart-firstEnd)*1000/slideMs :
   (.46-.25*nearShore)*secondEnd*(1-approach)+jumpRate*approach;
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
function swimFrames(a,b,[x,y,w,h],tailRows){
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
 // 本地文件可能禁止读取画布像素。优先使用原图预先测量的逐行偏移。
 function offsets(){
  if(tailRows){
   return Array.from({length:h},(_,row)=>tailRows.offsets[row-tailRows.start]??0);
  }
  // 兼容没有偏移数据的素材表。
  let from,to;
  try{
   from=centerline(first);
   to=centerline(last);
  }catch(error){
   if(error.name==='SecurityError')return Array(h).fill(0);
   throw error;
  }
  return from.map((_,row)=>{
   let sum=0,n=0;
   for(let r=Math.max(0,row-3);r<=Math.min(h-1,row+3);r++){
    if(from[r]===null || to[r]===null)continue;
    sum+=to[r]-from[r];
    n++;
   }
   return n ? sum/n : 0;
  });
 }
 const shift=offsets();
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

function drawSwimFrame(c,frames,opacity,x,y,swing){
 const pos=swimWeight()*swing*(frames.length-1);
 const i=Math.floor(pos);
 const frac=pos-i;
 c.globalAlpha=opacity*(1-frac);
 c.drawImage(frames[i],x,y);
 if(frac>0){
  c.globalAlpha=opacity*frac;
  c.drawImage(frames[i+1],x,y);
 }
}
function drawSprite(c,index,opacity,swing=1){
 if(opacity<=0)return;
 const {frames}=sprites[index];
 c.save();
 const sway=reduced.matches ? 0 : Math.sin(phase)*swing;
 c.translate(1.7*sway,0);
 c.rotate(.026*sway);
 drawSwimFrame(c,frames,opacity,-frames[0].width/2,-frames[0].height/2,swing);
 c.restore();
}

// 对齐原图的躯干中心。俯视与侧视之间使用单独绘制的转身图集。
function drawTraveler(slide,x,y,zoom){
 const start=.21,end=.63;
 drawActor(ctx,x,y,c=>{
  c.scale(zoom,zoom);
  if(slide<start){
   const swing=1-smooth(slide/start);
   c.rotate(2.02*smooth(slide/end));
   c.translate(4,26);
   drawSprite(c,1,1,swing);
  }else if(slide<end){
   c.rotate(2.02*(smooth(slide/end)-1));
   shore.drawTurn(c,(slide-start)/(end-start));
  }else{
   shore.drawSwimmer(c,.77,1,smooth((slide-end)/.18));
  }
 });
}
// 转场中把草面、石块和草丛作为整体淡出，避免半透明的重叠层互相渗透。
const bankLayer=document.createElement('canvas');
bankLayer.width=canvas.width;
bankLayer.height=canvas.height;
const bankCtx=bankLayer.getContext('2d');
function paintScenery(c,time){
 scenery.forEach((name,index)=>{
  c.save();
  if(hover===name)c.filter='brightness(1.06) drop-shadow(0 0 4px #d9f4a5)';
  drawPlant(c,name,index,time);
  c.restore();
 });
}
function paintPond(time,p,showActor,bank=1){
 ctx.drawImage(images['湖面'],0,0);
 drawWater(time);
 if(bank<=0)return;
 if(!showActor && bank<1){
  bankCtx.clearRect(0,0,canvas.width,canvas.height);
  ground.forEach(name=>bankCtx.drawImage(images[name],0,0));
  paintScenery(bankCtx,time);
  ctx.save();
  ctx.globalAlpha=bank;
  ctx.drawImage(bankLayer,0,0);
  ctx.restore();
  return;
 }
 ground.forEach(name=>ctx.drawImage(images[name],0,0));
 if(showActor){
  const t=smooth(p);
  const x=CONFIG.start.x+(CONFIG.end.x-CONFIG.start.x)*t;
  const y=CONFIG.start.y+(CONFIG.end.y-CONFIG.start.y)*t;
  const fade=reduced.matches?Number(p>=CONFIG.firstChange):smooth((p-CONFIG.firstChange+.07)/.14);
  drawActor(ctx,x,y,c=>{
   drawSprite(c,0,1-fade);
   drawSprite(c,1,fade);
  });
  positionAnnotation(x,y);
 }
 paintScenery(ctx,time);
}
// 两幕各自沿水面跟拍，交接时共用同一条游动轨迹。
const incoming=document.createElement('canvas');
incoming.width=canvas.width;
incoming.height=canvas.height;
const shoreCtx=incoming.getContext('2d');
function paintTransition(time,slide){
 const w=canvas.width,h=canvas.height;
 const pan=smooth((slide-.23)/.77);
 const turn=smooth(slide/.43);
 const moveOut=smooth((slide-.14)/.48);
 const scale=1+.24*turn*(1-pan);
 const x=CONFIG.end.x-4+(shore.start.x-CONFIG.end.x+4)*pan+72*turn*(1-pan);
 const y=CONFIG.end.y-26+(shore.start.y-CONFIG.end.y+26)*pan
          -24*Math.sin(Math.PI*turn)+48*turn*(1-pan);

 // 第一幕先轻推镜头，拉开两侧的草丛，露出角色前方的水面。
 const reveal=smooth((slide-.21)/.68);
 if(reveal<1){
  const z=1+.36*turn+.12*moveOut;
  const dx=Math.max(w*(1-z),x+4-z*(CONFIG.end.x+174*moveOut));
  ctx.save();
  ctx.translate(Math.min(0,dx),-34*turn);
  ctx.scale(z,z);
  paintPond(time,1,false,1-smooth((slide-.22)/.35));
  ctx.restore();
 }
 if(reveal>0){
  const z=1+.23*(1-pan);
  const dx=Math.round((1-pan)*854*(1-.52*smooth((slide-.39)/.37)));
  shoreCtx.save();
  shoreCtx.fillStyle='#fff';
  shoreCtx.fillRect(0,0,w,h);
  shoreCtx.translate(dx,-48*(1-pan));
  shoreCtx.scale(z,z);
  shore.paint(shoreCtx,time,false,CONFIG);
  shoreCtx.restore();
  // 仅在镜头外缘补齐左侧浅水，保持水彩笔触的比例。
  if(dx>0){
   shoreCtx.save();
   shoreCtx.translate(dx,0);
   shoreCtx.scale(-1,1);
   shoreCtx.drawImage(incoming,dx,0,dx,h,0,0,dx,h);
   shoreCtx.restore();
  }
  if(reveal<1){
   // 柔和的弧形遮罩由右侧水域向外展开。
   const width=1080;
   const radius=(Math.hypot(w,h-365)+width)*reveal;
   const mask=shoreCtx.createRadialGradient(w,365,0,w,365,radius);
   for(let i=0;i<=16;i++){
    const alpha=smooth((1-i/16)*radius/width);
    mask.addColorStop(i/16,'rgba(0,0,0,'+alpha+')');
   }
   shoreCtx.save();
   shoreCtx.globalCompositeOperation='destination-in';
   shoreCtx.fillStyle=mask;
   shoreCtx.fillRect(0,0,w,h);
   shoreCtx.restore();
  }
  ctx.drawImage(incoming,0,0);
 }
 drawTraveler(slide,x,y,scale);
}
const hint=document.querySelector('.hints p+p');
const state=document.querySelector('#state');
function render(time){
 const dt=Math.min((time-last)/1000,.05);
 last=time;
 if(crowd.active){
  crowd.render(dt,reduced.matches);
  requestAnimationFrame(render);
  return;
 }
 move(dt);
 if(progress>=CONFIG.feedingEnd)fed=true;
 else if(progress<=CONFIG.secondEnd)fed=false;
 if(!reduced.matches){
  phase+=Math.PI*dt*1000/CONFIG.frameMs*(.62+.48*Math.abs(velocity));
 }
 const {firstEnd,secondStart,secondEnd,thirdStart}=CONFIG;
 const first=clamp(progress/firstEnd);
 const slide=clamp((progress-firstEnd)/(secondStart-firstEnd));
 const second=clamp((progress-secondStart)/(secondEnd-secondStart));
 const reveal=clamp((progress-secondEnd)/(thirdStart-secondEnd));
 const hunt=fed?1:clamp((progress-thirdStart)/(CONFIG.feedingEnd-thirdStart));
 // 各图层按自己的时间段缓动，回退时从同一时间点反向播放。
 const road=clamp((progress-CONFIG.feedingEnd)/(CONFIG.roadEnd-CONFIG.feedingEnd));
 const dusk=smooth((progress-CONFIG.roadEnd)/(CONFIG.nightStart-CONFIG.roadEnd));
 const walk=clamp((progress-CONFIG.nightStart)/(CONFIG.nightEnd-CONFIG.nightStart));
 const street=smooth((progress-CONFIG.nightEnd)/(CONFIG.crossingStart-CONFIG.nightEnd));
 const across=clamp((progress-CONFIG.crossingStart)/(1-CONFIG.crossingStart));
 ctx.fillStyle='#fff';
 ctx.fillRect(0,0,canvas.width,canvas.height);
 if(street>0){
  if(street<.5)night.paint(ctx,1,reduced.matches);
  else crossing.paint(ctx,across,dt,reduced.matches,CONFIG);
  if(street<1){
   ctx.save();
   ctx.globalAlpha=1-Math.abs(2*street-1);
   ctx.fillStyle='#10192d';
   ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.restore();
  }
  if(crossing.result)target=progress;
 }else if(dusk>0){
  // 在夜色最深时切换视角，避免两幅原画中的角色同时出现。
  if(dusk<.5)feeding.paint(ctx,time,reduced.matches,CONFIG,1);
  else night.paint(ctx,walk,reduced.matches);
  ctx.save();
  ctx.globalAlpha=1-Math.abs(2*dusk-1);
  ctx.fillStyle='#10192d';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.restore();
 }else if(road>0){
  feeding.paint(ctx,time,reduced.matches,CONFIG,road);
 }else if(reveal===1){
  feeding.paint(ctx,time,reduced.matches,CONFIG);
  feeding.actor(ctx,reduced.matches,hunt);
 }else if(reveal>0){
  feeding.transition(ctx,time,reveal,CONFIG,fed);
 }else if(slide===0){
  paintPond(time,first,true);
 }else if(slide===1){
  shore.paint(ctx,time,reduced.matches,CONFIG);
  shore.actor(ctx,time,reduced.matches,second,CONFIG);
 }else{
  paintTransition(time,slide);
 }
 const act=street>=.5?'6':dusk>=.5?'5':road===1?'4':reveal===1?'3':slide===0?'1':slide===1?'2':'slide';
 if(scene.dataset.act!==act){
  scene.dataset.act=act;
  hotspots.style.display=act==='1'?'':'none';
  hover=null;
  hint.textContent=act==='1'?'点击两侧草丛，了解它的家':act==='3'?'捕食开始后将自动播完':'向上滚动，沿原路返回';
  hint.previousElementSibling.textContent=act==='3'?'向下滚动，观察小蛤蟆捕食':'向下滚动，跟随小蝌蚪成长';
  canvas.setAttribute('aria-label',act==='3'?'第三幕，小蛤蟆在浅滩边的石头上捕食昆虫':act==='1'?'左右草丛环绕的池塘，一只小蝌蚪在水中成长':'第二幕，蝌蚪游向岸边，长成小蛤蟆');
  if(act==='4'){
   canvas.setAttribute('aria-label','第四幕，小蛤蟆藏在池塘边的石头后，面向弯曲的道路');
   hint.previousElementSibling.textContent='向下滚动，跟随小蛤蟆走入夜色';
   hint.textContent='向上滚动，返回浅滩';
  }else if(act==='5'){
   canvas.setAttribute('aria-label','第五幕，夜色中的小蛤蟆转身沿弯曲的人行道走远');
   hint.previousElementSibling.textContent='向下滚动，跟随小蛤蟆沿弯道走远';
   hint.textContent='向上滚动，沿原路返回';
  }
 }
 const next=act==='6'?(crossing.result==='hit'?16:crossing.result==='safe'?15:across>0?14:13):act==='5'?(walk===1?12:walk>.39?11:10):act==='4'?9:reveal===1?(fed?8:hunt>=.42?7:6):slide===0?(first<CONFIG.firstChange?1:2):slide<1?3:shore.isToad(second,CONFIG)?5:4;
 if(stage!==next){
  stage=next;
  state.textContent=['','蝌蚪1','蝌蚪2','池塘与湖岸之间','第二幕，蝌蚪游向岸边','第二幕，蝌蚪在空中变成小蛤蟆，落到岸上','第三幕，小蛤蟆发现昆虫','小蛤蟆伸舌捕食','小蛤蟆吞下昆虫','第四幕，小蛤蟆来到路边','第五幕，小蛤蟆来到夜晚的人行道','小蛤蟆转身向远处走去','小蛤蟆走到了弯道远端'][stage];
  if(act==='5')hint.previousElementSibling.textContent=stage===12?'继续向下滚动，来到马路边':'向下滚动，跟随小蛤蟆沿弯道走远';
  if(act==='6'){
   const message=['向下滚动，帮助小蛤蟆过马路','继续向下滚动，前往右侧护栏','小蛤蟆安全到达了马路对面','小蛤蟆被汽车撞倒，没能活下来'][stage-13];
   state.textContent='第六幕，'+message;
   canvas.setAttribute('aria-label',state.textContent);
   hint.previousElementSibling.textContent=message;
   hint.textContent=stage===15?'向下滚动进入人群，向上滚动重新尝试':crossing.result?'向上滚动或点击后退，重新尝试':'向上滚动可后退';
  }
  scene.dataset.stage=String(stage);
  if(stage===8){
   hint.previousElementSibling.textContent='小蛤蟆吞下了昆虫';
   hint.textContent='向下滚动前往路边，向上滚动返回湖岸';
  }
 }
 const feedingNow=target===CONFIG.feedingEnd && progress<target;
 back.disabled=target<=0 || feedingNow;
 forward.disabled=(target===1 && crossing.result!=='safe') || feedingNow || crossing.result==='hit';
 scene.dataset.progress=progress.toFixed(5);
 requestAnimationFrame(render);
}
window.addEventListener('wheel',e=>{if(dialog.open)return;e.preventDefault();const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;advance(Math.max(-100,Math.min(100,e.deltaY*units))*CONFIG.wheelSensitivity)},{passive:false});
let touchY=null;
scene.addEventListener('touchstart',e=>{touchY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
scene.addEventListener('touchmove',e=>{if(dialog.open||touchY===null)return;e.preventDefault();const y=e.touches[0].clientY;advance(Math.max(-60,Math.min(60,touchY-y))*CONFIG.touchSensitivity);touchY=y},{passive:false});
scene.addEventListener('touchend',()=>touchY=null);
back.onclick=()=>advance(-CONFIG.buttonStep);forward.onclick=()=>advance(CONFIG.buttonStep);
window.addEventListener('keydown',e=>{if(dialog.open)return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();advance((e.key==='ArrowDown'||e.key==='PageDown'?1:-1)*CONFIG.buttonStep)}});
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
 prepareWater();
 for(const sprite of sprites){
  sprite.frames=swimFrames(...sprite.names.map(name=>images[name]),sprite.box,assetByTitle[sprite.names[0]].tailRows);
  for(const name of sprite.names)delete images[name];
 }
 ready=true;scene.setAttribute('aria-busy','false');document.querySelector('#loading').remove();requestAnimationFrame(render);
 crowd.preload();
}
const previewScene=new URLSearchParams(location.search).get('scene');
const startup=previewScene==='9'?crowd.previewPond():previewScene==='2-1'
 ? crowd.previewThrow()
 : Promise.all([shore.load(),feeding.load(),night.load(),crossing.load()]).then(loadAssets);
startup.catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
