'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  encounterMs:5410, sniffMs:3650, reachMs:4600, palmMs:5100, crowdSlideMs:900, streetPanMs:5650, crowdWalkMs:5500, crowdSensitivity:1.3,
  start: {x:960,y:850}, end: {x:960,y:230},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  firstChange:.35, toadAt:.73, firstEnd:.28, secondStart:.42, secondEnd:.70, thirdStart:.82,
  slideMs:1680, jumpMs:920, feedingSlideMs:1580, feedingMs:1200, feedingThreshold:.18,
  feedingEnd:.93, roadSlideMs:4800, roadJumpHeight:144,
  roadEnd:.96, nightStart:.975, nightSlideMs:4200, walkMs:11000,
  nightEnd:.986, crossingStart:.991, crossingSlideMs:2350, crossingMs:7400,
  crossingSensitivity:1.25, carArrivalMs:7900,
  smoothing:10, frameMs:225, shallowAmplitude:14,
  windStrength:0.032, windSpeed:0.00075, maxSwayPx:12,
  waterAmplitude:24, waterPeriodMs:6500,
  // 左右两片大草丛各由两层叶片组成。
  insectCooldownMs:8000, insectPlants:[['左边草1','左边草2'],['右边草3','右边草4']],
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
let lastWheel=0,startedOnCurb=false,retryStop=false;
function advance(delta){
 if(!ready || dialog.open || !delta)return;
 retryStop=false;
 const {firstEnd,secondStart,secondEnd,thirdStart,feedingEnd,roadEnd,nightStart,nightEnd,crossingStart}=CONFIG;
 if(previewScene==='3-5'||previewScene==='5'){
  if(progress<feedingEnd){
   if(delta>0)target=roadEnd;
   return;
  }
  const stops=previewScene==='5'?[nightStart,nightEnd]:[feedingEnd,roadEnd,nightStart,nightEnd];
  target=delta>0?(stops.find(x=>x>progress+1e-8)??nightEnd)
    :(stops.reverse().find(x=>x<progress-1e-8)??(previewScene==='5'?nightStart:feedingEnd));
  return;
 }
 if(previewScene==='3-4'){
  target=delta>0?roadEnd:feedingEnd;
  return;
 }
 if((crossPreview || streetPreview) && target<=nightEnd && progress<=nightEnd){
  if(delta>0 && progress===nightEnd)target=crossingStart;
  else target=delta>0?nightEnd:nightStart;
  return;
 }
 if(crossing.result){
  if(crossPreview && delta>0)return;
  if((previewScene==='7'||encounterPreview) && delta<0 && !crowd.active)return;
  if(crossing.result==='safe' && (delta>0 || crowd.active)){
   if(delta<0 && crowd.retryDeath()){retryStop=true;return;}
   crowd.advance(delta);
   return;
  }
  if(delta<0){
   retryStop=crossing.result==='hit';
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
  else if(progress>=crossingStart){
   const p=clamp((target-crossingStart)/(1-crossingStart));
   target=crossingStart+(1-crossingStart)*crossing.next(p,delta,CONFIG);
  }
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
  else {
   // 一次操作完成一段完整动作，避免小蛤蟆停在半空或转身途中。
   const stops=night.stops.map(f=>nightStart+f*(nightEnd-nightStart));
   target=delta>0?(stops.find(x=>x>progress+1e-8)??nightEnd)
    :(stops.reverse().find(x=>x<progress-1e-8)??nightStart);
  }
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
  const previous=progress;
  progress=Math.abs(gap)<=step?target:progress+Math.sign(gap)*step;
  if(previous<feedingEnd && progress>feedingEnd)progress=feedingEnd;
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
// 只响应指针实际移动，避免草叶随风经过静止的鼠标时反复惊起昆虫。
const activeFlies=new Map(),lastFlight=new Map();
const pondVisitors=[
 {name:'小黄蝶',width:78,duration:2100,flutter:23,reach:310},
 {name:'小蜜蜂',width:58,duration:1620,flutter:10,reach:335},
 {name:'红蜻蜓',width:86,duration:1480,flutter:4,reach:435}
];
let nextVisitor=Math.floor(Math.random()*pondVisitors.length);
async function loadVisitors(){
 await Promise.all(pondVisitors.map(async visitor=>{
  const image=new Image();
  image.src='assets/images/第一幕/小飞虫/'+visitor.name+'.svg';
  try{
   await image.decode();
   const tile=document.createElement('canvas');
   tile.width=180;tile.height=150;
   tile.getContext('2d').drawImage(image,0,0,180,150);
   visitor.image=tile;
  }catch{console.warn('未能载入'+visitor.name+'，改用原有飞虫');}
 }));
}
function disturbGrass(event){
 if(!ready || scene.dataset.act!=='1' || dialog.open || reduced.matches ||
    event.pointerType==='touch' || !feeding.insect)return;
 const now=performance.now(),plant=event.currentTarget.dataset.plant;
 if(now-(lastFlight.get(plant)??-Infinity)<CONFIG.insectCooldownMs)return;
 const matrix=hotspots.getScreenCTM();
 if(!matrix)return;
 const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
 const dir=x<960?1:-1;
 lastFlight.set(plant,now);
 const visitor=pondVisitors[nextVisitor];
 nextVisitor=(nextVisitor+1)%pondVisitors.length;
 const bug=visitor.image?visitor:null;
 activeFlies.set(plant,{x,y,dir,bug,start:now,duration:bug?.duration??1500,
  distance:bug?.reach??220,lift:95+Math.random()*90,
  drift:y<230?130:-100,scale:.85,angle:Math.random()*Math.PI*2});
}
function paintFlies(time){
 if(!activeFlies.size)return;
 for(const [plant,f] of activeFlies){
  const p=(time-f.start)/f.duration;
  if(dialog.open || reduced.matches || p>=1){activeFlies.delete(plant);continue;}
  if(p<=0)continue;
  const rise=1-(1-p)**3,flutter=Math.sin(p*15+f.angle);
  const x=f.x+f.dir*(f.distance*(.55*rise+.45*p)+13*flutter);
  const y=f.y-Math.min(f.lift,f.y*.65)*Math.sin(Math.PI*rise*.85)
    +f.drift*smooth(p)+(f.bug?.flutter??11)*Math.sin(p*19+f.angle);
  ctx.save();
  ctx.globalAlpha=smooth(p/.09)*(1-smooth((p-.64)/.36));
  ctx.translate(x,y);
  const scale=f.bug?1:f.scale;
  ctx.scale(f.dir*scale,scale);
  ctx.rotate(f.bug?-.31+.57*rise+.12*flutter:.38*rise+.18*flutter);
  if(f.bug){
   const w=f.bug.width,h=w*5/6;
   ctx.drawImage(f.bug.image,-w/2,-h/2,w,h);
  }else ctx.drawImage(feeding.insect,-17.5,-16);
  ctx.restore();
 }
}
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
// 只在经过叙事节点时更新页脚；回滚时同步还原。
let lastRoadCue=-1;
function updateRoadHint(road,dusk){
 if(progress<CONFIG.feedingEnd || dusk>0){lastRoadCue=-1;return}
 const cue=road===0?0:road<.35?1:road<.64?2:road<1?3:4;
 if(cue===lastRoadCue)return;
 lastRoadCue=cue;
 const messages=['在池塘边，小蛤蟆能捉到虫子，也有草丛藏身。','石板沿着土路铺开，路旁的草丛被清走了。','脚下的石头也被移走了，小蛤蟆赶紧跳开。','它在路边停下来，回头望着池塘。','一条宽阔的石板路，隔开了它和水边的家。'];
 const instruction=previewScene==='3-4'
  ?(cue===0?'点击前进或向下滚动，观察浅滩的变化':'点击后退或向上滚动，恢复原来的浅滩')
  :previewScene==='3-5'?(cue===0?'点击前进或向下滚动，看看浅滩发生了什么变化':'前进走入夜色，后退回到浅滩')
  :cue===4?'向下滚动走入夜色，向上滚动返回浅滩':cue===0?'向下滚动前往路边，向上滚动返回湖岸':'向上滚动，返回浅滩';
 hint.previousElementSibling.textContent=messages[cue];
 hint.textContent=instruction;
 canvas.setAttribute('aria-label',messages[cue]);
 state.textContent=messages[cue];
}
let lastDeparture='';
function updateDepartureHint(dusk,walk,street){
 if(dusk<=0 || street>=.5){lastDeparture='';return}
 const cue=dusk<.38?0:dusk<.85?1:walk<night.beats.turn?2:walk<night.beats.away?3:walk<night.beats.bend?4:walk<1?5:6;
 const key=cue+'-'+stage+'-'+scene.dataset.act;
 if(key===lastDeparture)return;
 lastDeparture=key;
 const message=['天色暗了，树丛后面露出一排排楼房。','岸边的水渐渐退去，露出干硬的泥地。','熟悉的藏身处没了，小蛤蟆只好离开。','它转过身，踏上冰凉的人行道。','它沿着弯道走远，寻找一片湿润的草地。','前面就是马路了，它放慢了脚步。','小蛤蟆在马路边停下，望着对面的草丛。'][cue];
 hint.previousElementSibling.textContent=message;
 hint.textContent=cue===6?(previewScene==='5'?'后退可重看这一段':previewScene==='3-5'?'点击后退，沿原路回到池塘':'向下滚动，帮助小蛤蟆过马路')
  :'向下滚动继续，向上滚动沿原路返回';
 canvas.setAttribute('aria-label',message);
 state.textContent=message;
}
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
  if(street<1)crossing.transition(ctx,street,reduced.matches,time,CONFIG);
  else crossing.paint(ctx,across,dt,reduced.matches,CONFIG,time);
  if(crossing.result)target=progress;
 }else if(dusk>0){
  if(dusk<1)night.transition(ctx,time,reduced.matches,CONFIG,dusk);
  else night.paint(ctx,walk,reduced.matches,time);
 }else if(road>0){
  feeding.paint(ctx,time,reduced.matches,CONFIG,road);
 }else if(reveal===1){
  feeding.paint(ctx,time,reduced.matches,CONFIG);
  feeding.actor(ctx,reduced.matches,hunt);
 }else if(reveal>0){
  feeding.transition(ctx,time,reveal,CONFIG,fed);
 }else if(slide===0){
  paintPond(time,first,true);
  paintFlies(time);
 }else if(slide===1){
  shore.paint(ctx,time,reduced.matches,CONFIG);
  shore.actor(ctx,time,reduced.matches,second,CONFIG);
 }else{
  paintTransition(time,slide);
 }
 const act=street>=.5?'6':dusk>=.5?'5':road===1?'4':reveal===1?'3':slide===0?'1':slide===1?'2':'slide';
 if(scene.dataset.act!==act){
  activeFlies.clear();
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
 const next=act==='6'?(crossing.result==='hit'?16:crossing.result==='safe'?15:across>0?14:13):act==='5'?(walk===1?12:walk>=night.beats.away?11:10):act==='4'?9:reveal===1?(fed?8:hunt>=.42?7:6):slide===0?(first<CONFIG.firstChange?1:2):slide<1?3:shore.isToad(second,CONFIG)?5:4;
 if(stage!==next){
  stage=next;
  state.textContent=['','蝌蚪1','蝌蚪2','池塘与湖岸之间','第二幕，蝌蚪游向岸边','第二幕，蝌蚪在空中变成小蛤蟆，落到岸上','第三幕，小蛤蟆发现昆虫','小蛤蟆伸舌捕食','小蛤蟆吞下昆虫','第四幕，小蛤蟆来到路边','第五幕，小蛤蟆来到夜晚的人行道','小蛤蟆转身向远处走去','小蛤蟆停在马路边'][stage];
  if(act==='5')hint.previousElementSibling.textContent=stage===12?'继续向下滚动，帮助小蛤蟆过马路':'向下滚动，跟随小蛤蟆沿弯道走远';
  if(act==='6'){
   const message=['远处亮起了车灯，小蛤蟆停在树下的路沿。','车子越来越近了，快爬到右侧护栏旁！','小蛤蟆安全到达了马路对面','小蛤蟆被汽车撞倒，没能活下来'][stage-13];
   state.textContent='第六幕，'+message;
   canvas.setAttribute('aria-label',state.textContent);
   hint.previousElementSibling.textContent=message;
   hint.textContent=stage===13?'连续向下滚动或点击前进，帮助它过街':stage===15?(previewScene==='7'?'点击前进，跟它一起走进街道':crossPreview?'点击后退，重新尝试过街':'向下滚动进入人群，向上滚动重新尝试'):crossing.result?'向上滚动或点击后退，重新尝试':'连续向下滚动或点击前进';
  }
  scene.dataset.stage=String(stage);
  if(stage===8){
   hint.previousElementSibling.textContent='小蛤蟆吞下了昆虫';
   hint.textContent='向下滚动前往路边，向上滚动返回湖岸';
  }
 }
 updateRoadHint(road,dusk);
 updateDepartureHint(dusk,walk,street);
 const feedingNow=target===CONFIG.feedingEnd && progress<target;
 if(previewScene==='3-5' && progress<CONFIG.feedingEnd){
  hint.previousElementSibling.textContent='在池塘边，小蛤蟆能捉到虫子，也有草丛藏身。';
  hint.textContent='点击前进或向下滚动，看看浅滩发生了什么变化';
 }
 back.disabled=previewScene==='7' || ((crossPreview || streetPreview) && target<=CONFIG.nightStart) || (previewScene==='5' && target===CONFIG.nightStart) || (previewScene==='3-5' && progress<CONFIG.feedingEnd) || ((previewScene==='3-4'||previewScene==='3-5') && target===CONFIG.feedingEnd) || target<=0 || feedingNow;
 forward.disabled=(crossPreview && crossing.result==='safe') || ((previewScene==='3-5'||previewScene==='5') && target===CONFIG.nightEnd) || (previewScene==='3-4' && target===CONFIG.roadEnd) || (target===1 && crossing.result!=='safe') || feedingNow || crossing.result==='hit';
 scene.dataset.progress=progress.toFixed(5);
 requestAnimationFrame(render);
}
window.addEventListener('wheel',e=>{if(dialog.open)return;e.preventDefault();
 const inertia=e.timeStamp-lastWheel<180;
 lastWheel=e.timeStamp;
 // 黑屏回退只处理一次，避免同一手势的惯性继续退到前一幕。
 if(retryStop && inertia && e.deltaY<=0)return;
 if((progress===CONFIG.nightEnd || (progress===CONFIG.crossingStart && target===progress)) && inertia && e.deltaY>0)return;
 const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;advance(Math.max(-100,Math.min(100,e.deltaY*units))*CONFIG.wheelSensitivity)},{passive:false});
let touchY=null;
scene.addEventListener('touchstart',e=>{startedOnCurb=progress===CONFIG.nightEnd;touchY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
scene.addEventListener('touchmove',e=>{if(dialog.open||touchY===null)return;e.preventDefault();const y=e.touches[0].clientY;if(progress===CONFIG.nightEnd && !startedOnCurb && touchY>y)return;advance(Math.max(-60,Math.min(60,touchY-y))*CONFIG.touchSensitivity);touchY=retryStop?null:y},{passive:false});
scene.addEventListener('touchend',()=>touchY=null);
back.onclick=()=>advance(-CONFIG.buttonStep);forward.onclick=()=>advance(CONFIG.buttonStep);
window.addEventListener('keydown',e=>{if(dialog.open)return;if(e.repeat && retryStop && ['ArrowUp','PageUp'].includes(e.key)){e.preventDefault();return;}if(e.repeat && progress===CONFIG.nightEnd && ['ArrowDown','PageDown'].includes(e.key))return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();advance((e.key==='ArrowDown'||e.key==='PageDown'?1:-1)*CONFIG.buttonStep)}});
function openInfo(){if(!ready||scene.dataset.act!=='1')return;returnFocus=document.activeElement;target=progress;velocity=0;dialog.showModal();document.querySelector('#close').focus()}
for(const name of scenery){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d',assetByTitle[name].hitPath);path.dataset.asset=name;
 if(name.includes('边草')){
  path.classList.add('plant-hotspot');path.setAttribute('role','button');path.setAttribute('tabindex','0');path.setAttribute('aria-label',`${name}：蝌蚪生活在哪里？`);
  path.onpointerenter=()=>hover=name;path.onpointerleave=()=>hover=null;path.onfocus=()=>hover=name;path.onblur=()=>hover=null;
  const plant=CONFIG.insectPlants.find(group=>group.includes(name));
  if(plant){
   path.dataset.plant=plant[0];
   path.addEventListener('pointerenter',()=>{
    path.addEventListener('pointermove',disturbGrass,{once:true});
   });
  }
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
const crossPreview=['5-6','6'].includes(previewScene);
const sniffPreview=previewScene==='8-1';
const escapePreview=previewScene==='8-2';
const boxPreview=previewScene==='8-3-2';
const palmPreview=previewScene==='8-3'||boxPreview;
const handPreview=previewScene==='7-3-1'||palmPreview;
const encounterPreview=previewScene==='7-8'||sniffPreview||escapePreview||handPreview;
const streetPreview=encounterPreview||['6-7','7'].includes(previewScene);
async function previewRoad(){
 const fifth=crossPreview||streetPreview||previewScene==='5',journey=previewScene==='3-5'||fifth;
 if(palmPreview){
  await Promise.all([shore.loadPoses(['road-leap','road-turn']),crowd.preload(true)]);
 }else if(sniffPreview){
  await Promise.all([shore.loadPoses(['night-gait','road-turn','street-roll']),crowd.preload(true)]);
 }else if(escapePreview){
  await Promise.all([shore.loadPoses(['night-gait','road-turn']),crowd.preload(true)]);
 }else if(encounterPreview){
  await Promise.all([shore.loadPoses(['night-gait','road-leap','road-turn','street-alert',...(handPreview?[]:['street-roll'])]),crowd.preload(true)]);
 }else await Promise.all([shore.loadPoses(['road-leap','road-turn',...(fifth?[]:['side-hunt']),...(journey?night.atlases:[]),...(streetPreview?['street-alert','street-roll']:[])]),
  fifth?null:feeding.load(),journey?night.load():null,(crossPreview||streetPreview)?crossing.load():null,streetPreview?crowd.preload(true):null]);
 progress=target=previewScene==='6'?CONFIG.nightEnd:fifth?CONFIG.nightStart:journey?CONFIG.thirdStart:CONFIG.feedingEnd;
 if(previewScene==='6-7')progress=target=CONFIG.nightEnd;
 if(previewScene==='7'||encounterPreview){
  progress=target=1;
  crossing.arrive(CONFIG);
  if(encounterPreview){
   hotspots.style.display='none';
   crowd.beginStreet();
  }
 }
 fed=!journey;
 ready=true;
 scene.setAttribute('aria-busy','false');
 document.querySelector('#loading').remove();
 requestAnimationFrame(render);
}
const startup=streetPreview||['3-4','3-5','5','5-6','6'].includes(previewScene)?previewRoad():previewScene==='9'?crowd.previewPond():previewScene==='2-1'
 ? crowd.previewThrow()
 : Promise.all([shore.load(),feeding.load(),night.load(),crossing.load(),loadVisitors()]).then(loadAssets);
startup.catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
