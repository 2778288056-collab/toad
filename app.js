'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  start: {x:868,y:974}, end: {x:868,y:402},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  thresholds:[0.35,0.70], smoothing:11, fadeMs:140, frameMs:150,
  windStrength:0.025, windSpeed:0.00075, waterSpeed:0.00018, waterOpacity:0.12,
};
const canvas=document.querySelector('#pond'),ctx=canvas.getContext('2d');
const scene=document.querySelector('#scene'),grass=document.querySelector('#grass');
const dialog=document.querySelector('#info'),back=document.querySelector('#back'),forward=document.querySelector('#forward');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const names=['背景','右边远处背景草','左草5','左草4','左草3','左草2','左草1','石头','右草6','右草5','右草4','右草3','右草2','右草1','蝌蚪1-1','蝌蚪1-2','蝌蚪1-3','蝌蚪2-1','蝌蚪3-1'];
const images={}; let progress=0,target=0,stage=0,previous=0,fadeStart=0,last=0,hover=false,ready=false,returnFocus;
const clamp=n=>Math.max(0,Math.min(1,n));
const plantBounds={},water=document.createElement('canvas'),waterMask=document.createElement('canvas');
water.width=waterMask.width=1920;water.height=waterMask.height=1080;
const waterCtx=water.getContext('2d');
const DEFAULT_PLANT_BOUNDS={右边远处背景草:[1534,80,386,360],左草5:[46,102,467,463],左草4:[237,58,303,449],左草3:[4,231,481,490],左草2:[0,449,300,372],左草1:[0,382,428,698],右草6:[1244,0,382,452],右草5:[1406,140,377,443],右草4:[1390,213,464,426],右草3:[1664,263,256,414],右草2:[1439,275,481,588],右草1:[1461,405,459,675]};
const WATER_FALLBACK_SPANS=[[304,811,1400],[320,395,1413],[336,384,1425],[352,373,1438],[368,362,1451],[384,351,1464],[400,341,1477],[416,329,1490],[432,318,1503],[448,307,1515],[464,295,1528],[480,284,1541],[496,273,1554],[512,262,1567],[528,250,1580],[544,239,1593],[560,228,1606],[576,216,1619],[592,205,1632],[608,194,1645],[624,182,1658],[640,171,1671],[656,160,1684],[672,148,1697],[688,137,1710],[704,125,1723],[720,113,1736],[736,103,1748],[752,91,1762],[768,79,1774],[784,68,1787],[800,57,1800],[816,45,1813],[832,34,1826],[848,22,1839],[864,11,1852],[880,0,1865],[896,0,1878],[912,0,1891],[928,0,1850],[944,0,1841],[960,0,1798],[976,0,1470],[992,0,1417],[1008,0,1382],[1024,0,1355],[1040,0,1333],[1056,0,1319],[1072,0,1307]];
function prepareEffects(){
 Object.assign(plantBounds,DEFAULT_PLANT_BOUNDS);
 try{
  const scratch=document.createElement('canvas');scratch.width=1920;scratch.height=1080;const c=scratch.getContext('2d',{willReadFrequently:true});
  for(const name of names.slice(1,14)){
   if(name==='石头')continue;
   c.clearRect(0,0,1920,1080);c.drawImage(images[name],0,0);const data=c.getImageData(0,0,1920,1080).data;
   let left=1920,top=1080,right=0,bottom=0;
   for(let y=0;y<1080;y++)for(let x=0;x<1920;x++)if(data[(y*1920+x)*4+3]>0){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)}
   plantBounds[name]=[left,top,right-left+1,bottom-top+1];
  }
  c.clearRect(0,0,1920,1080);c.drawImage(images['背景'],0,0);const mask=c.getImageData(0,0,1920,1080);
  // Select only the blue water pixels of the supplied background; banks stay still.
  for(let i=0;i<mask.data.length;i+=4){const d=mask.data;d[i+3]=(d[i+2]>d[i]+15&&d[i+1]>d[i]+15&&d[i+3]>0)?255:0;d[i]=d[i+1]=d[i+2]=255;}
  waterMask.getContext('2d').putImageData(mask,0,0);
 }catch{
  // Fallback when opened directly via file:// where canvas getImageData is blocked by origin policy.
  const mCtx=waterMask.getContext('2d');mCtx.clearRect(0,0,1920,1080);mCtx.fillStyle='#fff';
  for(const [y,left,right] of WATER_FALLBACK_SPANS)mCtx.fillRect(left,y,right-left+1,16);
 }
}
function drawWater(time){
 if(reduced.matches)return;
 waterCtx.clearRect(0,0,1920,1080);waterCtx.strokeStyle=`rgba(239,255,255,${CONFIG.waterOpacity})`;waterCtx.lineWidth=2;
 for(let row=0;row<13;row++){
  const drift=time*CONFIG.waterSpeed,cy=300+row*67+Math.sin(drift+row)*11;
  waterCtx.beginPath();for(let x=-120;x<=2040;x+=12){const y=cy+Math.sin(x/130-drift*2+row)*5;x===-120?waterCtx.moveTo(x,y):waterCtx.lineTo(x,y)}waterCtx.stroke();
 }
 waterCtx.globalCompositeOperation='destination-in';waterCtx.drawImage(waterMask,0,0);waterCtx.globalCompositeOperation='source-over';ctx.drawImage(water,0,0);
}
function drawPlant(name,index,time){
 if(name==='石头'){ctx.drawImage(images[name],0,0);return;}
 const b=plantBounds[name],pivotX=b[0]+b[2]/2,pivotY=b[1]+b[3];
 const sway=reduced.matches?0:Math.sin(time*CONFIG.windSpeed+index*.6)*CONFIG.windStrength;
 ctx.translate(pivotX,pivotY);ctx.transform(1,0,sway,1,0,0);
 ctx.drawImage(images[name],...b,b[0]-pivotX,b[1]-pivotY,b[2],b[3]);
}
function positionAnnotation(x,y){
 if(!dialog.open)return;
 const r=scene.getBoundingClientRect(),scale=r.width/1920,cx=r.left+x*scale,cy=r.top+y*scale,radius=Math.max(19,95*scale);
 dialog.style.setProperty('--card-left',`${Math.min(innerWidth-290,r.left+r.width*.64)}px`);
 dialog.style.setProperty('--card-top',`${r.top+r.height*.07}px`);
 const card=dialog.querySelector('.dialog-content').getBoundingClientRect();
 const ring=document.querySelector('#tracking-ring');ring.setAttribute('cx',cx);ring.setAttribute('cy',cy);ring.setAttribute('r',radius);
 const ex=innerWidth<=700?card.left+card.width*.75:card.left,ey=innerWidth<=700?card.top:Math.min(card.bottom-28,Math.max(card.top+28,cy));
 const angle=Math.atan2(ey-cy,ex-cx),sx=cx+Math.cos(angle)*radius,sy=cy+Math.sin(angle)*radius;
 document.querySelector('#tracking-line').setAttribute('d',`M ${sx} ${sy} L ${ex} ${ey}`);
}
function advance(delta){if(!ready||dialog.open)return;target=clamp(target+delta)}
// Bounds are the non-transparent pixels in the original full-canvas PNGs.
// Stage 1 shares a union bounding box so its three original frames do not jitter.
const sprites=[{names:['蝌蚪1-1','蝌蚪1-2','蝌蚪1-3'],box:[846,912,50,124]}, {names:['蝌蚪2-1'],box:[843,607,63,124]}, {names:['蝌蚪3-1'],box:[848,340,69,124]}];
function drawSprite(index,opacity,time,x,y){if(opacity<=0)return;const s=sprites[index],b=s.box;const frame=index===0&&!reduced.matches?Math.floor(time/CONFIG.frameMs)%3:0;ctx.globalAlpha=opacity;ctx.drawImage(images[s.names[frame]],...b,x-b[2]/2,y-b[3]/2,b[2],b[3]);ctx.globalAlpha=1}
function render(time){const dt=Math.min((time-last)/1000||0,0.05);last=time;
 if(!dialog.open){progress=reduced.matches?target:progress+(target-progress)*(1-Math.exp(-CONFIG.smoothing*dt));if(Math.abs(target-progress)<0.00001)progress=target;}
 const next=progress<CONFIG.thresholds[0]?0:progress<CONFIG.thresholds[1]?1:2;
 if(next!==stage){previous=stage;stage=next;fadeStart=time;document.querySelector('#state').textContent=`蝌蚪${stage+1}`;}
 ctx.clearRect(0,0,1920,1080);ctx.fillStyle='#fff';ctx.fillRect(0,0,1920,1080);
 ctx.drawImage(images['背景'],0,0);
 drawWater(time);
 const x=CONFIG.start.x+(CONFIG.end.x-CONFIG.start.x)*progress,y=CONFIG.start.y+(CONFIG.end.y-CONFIG.start.y)*progress;
 const fade=reduced.matches?1:Math.min(1,(time-fadeStart)/CONFIG.fadeMs);
 drawSprite(previous,1-fade,time,x,y);drawSprite(stage,fade,time,x,y);
 names.slice(1,14).forEach((name,index)=>{ctx.save();if(hover&&name.startsWith('右'))ctx.filter='brightness(1.06) drop-shadow(0 0 4px #d9f4a5)';drawPlant(name,index,time);ctx.restore()});
 positionAnnotation(x,y);
 back.disabled=target<=0;forward.disabled=target>=1;
 scene.dataset.progress=progress.toFixed(5);scene.dataset.stage=String(stage+1);
 requestAnimationFrame(render);
}
window.addEventListener('wheel',e=>{if(dialog.open)return;e.preventDefault();const units=e.deltaMode===1?16:e.deltaMode===2?innerHeight:1;advance(Math.max(-100,Math.min(100,e.deltaY*units))*CONFIG.wheelSensitivity)},{passive:false});
let touchY=null;
scene.addEventListener('touchstart',e=>{touchY=e.touches.length===1?e.touches[0].clientY:null},{passive:true});
scene.addEventListener('touchmove',e=>{if(dialog.open||touchY===null)return;e.preventDefault();const y=e.touches[0].clientY;advance(Math.max(-60,Math.min(60,touchY-y))*CONFIG.touchSensitivity);touchY=y},{passive:false});
scene.addEventListener('touchend',()=>touchY=null);
back.onclick=()=>advance(-CONFIG.buttonStep);forward.onclick=()=>advance(CONFIG.buttonStep);
window.addEventListener('keydown',e=>{if(dialog.open||e.target.closest('button'))return;if(['ArrowDown','ArrowUp','PageDown','PageUp'].includes(e.key)){e.preventDefault();advance((e.key==='ArrowDown'||e.key==='PageDown'?1:-1)*CONFIG.buttonStep)}});
grass.onpointerenter=()=>hover=true;grass.onpointerleave=()=>hover=false;grass.onfocus=()=>hover=true;grass.onblur=()=>hover=false;
grass.onclick=()=>{if(!ready)return;returnFocus=document.activeElement;target=progress;dialog.showModal();document.querySelector('#close').focus()};
document.querySelector('#close').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>returnFocus?.focus());
Promise.all(names.map(name=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[name]=img;resolve()};img.onerror=()=>reject(new Error(`素材加载失败：${name}.PNG`));img.src=`assets/images/${name}.PNG`;}))).then(()=>{prepareEffects();ready=true;scene.setAttribute('aria-busy','false');document.querySelector('#loading').remove();requestAnimationFrame(render)}).catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
