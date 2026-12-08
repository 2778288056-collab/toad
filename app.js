'use strict';
// All movement, input and stage settings are centralized here (world units: 1920 × 1080).
const CONFIG = {
  start: {x:960,y:850}, end: {x:960,y:230},
  wheelSensitivity:0.00065, touchSensitivity:0.002, buttonStep:0.12,
  thresholds:[0.35,0.70], smoothing:11, fadeMs:140, frameMs:150,
  windStrength:0.025, windSpeed:0.00075, waterFrameMs:1800,
};
const canvas=document.querySelector('#pond'),ctx=canvas.getContext('2d');
const scene=document.querySelector('#scene'),hotspots=document.querySelector('#plant-hotspots');
const dialog=document.querySelector('#info'),back=document.querySelector('#back'),forward=document.querySelector('#forward');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const assets=window.SCENE_ASSETS;
const names=assets.map(a=>a.title),assetByTitle=Object.fromEntries(assets.map(a=>[a.title,a]));
const images={},hotspotNodes={}; let progress=0,target=0,stage=0,previous=0,fadeStart=0,last=0,hover=null,ready=false,returnFocus;
const clamp=n=>Math.max(0,Math.min(1,n));
const ground=['草面1','草面2'];
const scenery=['左边草4','左边大石头','左边草3','右边大石头','左边小石头','右边小石头','右边草2','右边草1','左边草2','左边草1','右边草4','右边草3'];
function drawWater(time){
 // Layer 0 is 430-1; layer 1 plays 430-2, 430-3, 430-4 as three frames.
 const frame=reduced.matches?0:Math.floor(time/CONFIG.waterFrameMs)%3;
 ctx.drawImage(images['湖面波1-'+(frame+1)],0,0);
 scene.dataset.waterFrame=String(frame+1);
}
function drawPlant(name,index,time){
 if(!name.includes('边草')){ctx.drawImage(images[name],0,0);return;}
 const b=assetByTitle[name].bounds,pivotX=b[0]+b[2]/2,pivotY=b[1]+b[3];
 const sway=reduced.matches?0:Math.sin(time*CONFIG.windSpeed+index*.6)*CONFIG.windStrength;
 hotspotNodes[name]?.setAttribute('transform',`matrix(1 0 ${sway} 1 ${-sway*pivotY} 0)`);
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
// Recalculate each stage's shared crop from the current asset manifest.
function spriteBounds(names){
 const boxes=names.map(name=>assetByTitle[name].bounds);
 const x=Math.min(...boxes.map(b=>b[0])),y=Math.min(...boxes.map(b=>b[1]));
 return [x,y,Math.max(...boxes.map(b=>b[0]+b[2]))-x,Math.max(...boxes.map(b=>b[1]+b[3]))-y];
}
const sprites=[['蝌蚪1-1','蝌蚪1-2'],['蝌蚪2-1','蝌蚪2-2']].map(names=>({names,box:spriteBounds(names)}));
function drawSprite(index,opacity,time,x,y){if(opacity<=0)return;const s=sprites[index],b=s.box;const frame=!reduced.matches?Math.floor(time/CONFIG.frameMs)%s.names.length:0;ctx.globalAlpha=opacity;ctx.drawImage(images[s.names[frame]],...b,x-b[2]/2,y-b[3]/2,b[2],b[3]);ctx.globalAlpha=1}
function render(time){const dt=Math.min((time-last)/1000||0,0.05);last=time;
 if(!dialog.open){progress=reduced.matches?target:progress+(target-progress)*(1-Math.exp(-CONFIG.smoothing*dt));if(Math.abs(target-progress)<0.00001)progress=target;}
 const next=progress<CONFIG.thresholds[0]?0:1;
 if(next!==stage){previous=stage;stage=next;fadeStart=time;document.querySelector('#state').textContent=`蝌蚪${stage+1}`;}
 ctx.clearRect(0,0,1920,1080);ctx.fillStyle='#fff';ctx.fillRect(0,0,1920,1080);
 ctx.drawImage(images['湖面'],0,0);
 drawWater(time);
 ground.forEach(name=>ctx.drawImage(images[name],0,0));
 const x=CONFIG.start.x+(CONFIG.end.x-CONFIG.start.x)*progress,y=CONFIG.start.y+(CONFIG.end.y-CONFIG.start.y)*progress;
 const fade=reduced.matches?1:Math.min(1,(time-fadeStart)/CONFIG.fadeMs);
 drawSprite(previous,1-fade,time,x,y);drawSprite(stage,fade,time,x,y);
 scenery.forEach((name,index)=>{ctx.save();if(hover===name)ctx.filter='brightness(1.06) drop-shadow(0 0 4px #d9f4a5)';drawPlant(name,index,time);ctx.restore()});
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
function openInfo(){if(!ready)return;returnFocus=document.activeElement;target=progress;dialog.showModal();document.querySelector('#close').focus()}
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
loadAssets().catch(error=>{document.querySelector('#loading').textContent=error.message;console.error(error)});
