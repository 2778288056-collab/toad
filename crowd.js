'use strict';

const crowd=(()=>{
  const scenes={
    '1-1':[10,'小蛤蟆遇见了狗，躺下装死'],
    '1-2':[11,'狗凑近嗅了嗅小蛤蟆'],
    '2-1':[17,'有人向小蛤蟆扔石头'],
    '3-1':[5,'有人向小蛤蟆伸出了手'],
    '3-2':[12,'有人把小蛤蟆安置在盒子里'],
    '3-3':[18,'小蛤蟆被送回了水边'],
    death:[0,'小蛤蟆没能活下来'],
    pond:[24,'小蛤蟆来到了新的池塘']
  };
  const rescue=['3-1','3-2','3-3','pond'];
  const routes=[['1-1','1-2','pond'],['2-1'],rescue];
  const outcomes=[rescue,['death'],['pond']];
  const pick=options=>options[Math.floor(Math.random()*options.length)];
  const panels=new Map();
  // 第九幕按原画顺序合并静止层，单独保留水和各簇草。坐标为原画像素。
  const pondLayers=[
    [1,0,0,1920,1080], [2,0,520,1920,560],
    [14,0,0,1920,690],
    [15,950,240,330,410,11], [16,820,450,155,200,5],
    [17,550,140,520,480,15], [18,300,460,1620,250],
    [19,0,80,910,1000,12], [20,0,0,500,750,8],
    [22,0,490,1430,590], [23,0,590,760,490,9],
    [24,230,400,440,360]
  ];
  async function loadPond(){
    const layers=[];
    let i=1;
    for(const [last,x,y,w,h,sway] of pondLayers){
      const tile=document.createElement('canvas');
      tile.width=w;tile.height=h;
      for(;i<=last;i++){
        const image=new Image();
        image.src='assets/images/第九幕/未命名作品-'+i+'.png';
        try{await image.decode();}
        catch{throw new Error('第九幕素材加载失败：未命名作品-'+i+'.png');}
        tile.getContext('2d').drawImage(image,-x,-y);
        image.src='';
      }
      layers.push({last,tile,x,y,sway});
    }
    panels.set('pond',layers);
  }
  function drawPond(time,still){
    const t=time/1000;
    for(const {last,tile,x,y,sway} of panels.get('pond')){
      if(last===2 && !still){
        const drift=10*Math.sin(.72*t)+3*Math.sin(1.31*t);
        ctx.drawImage(tile,-15+drift,y,1950,tile.height);
      }else if(sway && !still){
        const wind=.74*Math.sin(1.42*t+last*.35)+.26*Math.sin(2.3*t+last);
        const lean=sway*wind/tile.height;
        ctx.save();
        // 固定根部，左边缘的草向画布外延伸，摆动时不露出切边。
        ctx.translate(x,y+tile.height);
        ctx.transform(x===0?1+sway/tile.width:1,0,-lean,1,x===0?-sway:0,0);
        ctx.drawImage(tile,0,-tile.height);
        ctx.restore();
      }else ctx.drawImage(tile,x,y);
    }
  }
  let stone,foreground,throwTime=0;
  let position=0,goal=0,path=[],error='';
  function surface(){
    const tile=document.createElement('canvas');
    tile.width=1920;tile.height=1080;
    return tile;
  }
  async function compose(key,prefix,count){
    const tile=surface();
    for(let i=1;i<=count;i++){
      // 第 13 层是红色轨迹参考图，永远不绘制。
      if(key==='2-1' && i===13)continue;
      const image=new Image();
      image.src='assets/images/'+prefix+i+'.png';
      try{await image.decode();}
      catch{throw new Error('素材加载失败：'+prefix+i+'.png');}
      if(key==='2-1' && i===14){
        stone=document.createElement('canvas');
        stone.width=stone.height=144;
        stone.getContext('2d').drawImage(image,1194,335,144,144,0,0,144,144);
        foreground=surface();
        continue;
      }
      const out=key==='2-1' && i>14?foreground:tile;
      const scale=Math.max(1920/image.naturalWidth,1080/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      out.getContext('2d').drawImage(image,(1920-w)/2,(1080-h)/2,w,h);
      image.src='';
    }
    panels.set(key,tile);
  }
  // 第八幕 1-1 的街景、狗和装死姿势独立保留。镜头以角色脚下的点作参照。
  const encounter={};
  // 部分浏览器通过 file:// 打开时只允许绘制本地图片，不能读回像素。
  function readPixels(g,w,h){
    try{return g.getImageData(0,0,w,h);}
    catch(error){
      if(error.name==='SecurityError')return null;
      throw error;
    }
  }
  async function loadEncounter(){
    const base=surface(),g=base.getContext('2d');
    g.fillStyle="#455676";g.fillRect(0,0,1920,1080);
    for(let i=1;i<=10;i++){
      const image=new Image();
      image.src='assets/images/第八幕1-1/未命名作品-'+i+'.png';
      try{await image.decode();}catch{throw new Error('第八幕 1-1 图层加载失败：'+i);}
      if(i===8)encounter.dog=image;
      else if(i===9)encounter.shoe=image;
      else if(i===10)encounter.rest=image;
      else g.drawImage(image,0,0,1920,1080);
    }
    // 从第十层取出头顶的线圈与地面投影，随翻身、落地分别出现。
    const marks=document.createElement('canvas');
    marks.width=620;marks.height=290;
    const m=marks.getContext('2d');m.drawImage(encounter.rest,-600,-674);
    const mask=readPixels(m,620,290);
    if(!mask){
      m.clearRect(0,0,620,290);
      encounter.marks=marks;
      panels.set('1-1',base);
      return;
    }
    for(let y=0;y<290;y++)for(let x=0;x<620;x++){
      const k=4*(y*620+x);
      if(y<101 ? x<364 || mask.data[k+2]<101 : mask.data[k+3]>=132)mask.data[k+3]=0;
    }
    m.putImageData(mask,0,0);
    encounter.marks=marks;
    panels.set('1-1',base);
  }
  // 特写中分开控制耳朵、鼻尖和最后收拢的前爪。背带与另外两只支撑爪保持原位。
  function headRig(){
    const patch=document.createElement('canvas'),w=800,h=840;
    patch.width=w;patch.height=h;
    const g=patch.getContext('2d');
    g.drawImage(encounter.dog,-810,0);
    const pixels=readPixels(g,w,h),source=new Uint8ClampedArray(4*w*(h+130));
    if(!pixels)return false;
    source.set(pixels.data);
    const weights=new Float32Array(w*h),side=new Float32Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const neck=range(y,423,705);
      side[y*w+x]=.18*range(y,165,650);
      weights[y*w+x]=range(x,0,92)*(1-range(x,400-63*neck,644-195*neck))*
        (1-range(y,674,831)*range(x,280,417));
    }
    // 只在两腿间的空隙内做边缘过渡，避免带动旁边支撑的爪子。
    const paw=new Float32Array(w*h);
    for(let y=470;y<h;y++)for(let x=448;x<w;x++){
      const edge=Math.max(455,537-.28*(y-550)-.8*Math.max(0,y-703));
      paw[y*w+x]=range(x,edge,edge+6)*(1-range(x,754,786));
    }
    return {patch,g,pixels,source,weights,side,paw,w};
  }
  function lowerHead(lift,p){
    const art=encounter.dog;
    if(lift<.08){ctx.drawImage(art,0,0);return;}
    encounter.rig??=headRig();
    if(!encounter.rig){ctx.drawImage(art,0,0);return;}
    const {patch,g,pixels,source,weights,side,paw,w}=encounter.rig;
    const data=pixels.data;
    // 前腕先屈起，脚掌前伸后着地。腕下的趾纹整块平移，长度保持不变。
    const uStep=range(p,.283,.394),arc=pulse(p,.269,.315,.394);
    const rise=54*(1-uStep)+72*arc,shift=31*(1-uStep)+20*arc;
    const wrist=708-rise;
    for(let j=0;j<weights.length;j++){
      const head=weights[j]*lift;
      if(!head&&!paw[j])continue;
      const y=Math.floor(j/w);
      const leg=rise?paw[j]*clamp((y-476)/(wrist-476)):0;
      // 分离两只前爪的取样范围，屈腕时不把另一只脚的白边拉上来。
      const a=head+rise*leg;
      const b=-head*side[j]-shift*leg;
      const dy=Math.floor(a),dx=Math.floor(b),u=b-dx,v=a-dy;
      const i=4*(j+w*dy+dx),k=i+4*w;
      if(leg>0&&(i/4)%w<600&&paw[i/4]<.98&&y>540&&y<723){
        data[4*j+3]=0;
        continue;
      }
      for(let c=0;c<4;c++)data[4*j+c]=
        (source[i+c]*(1-u)+source[i+4+c]*u)*(1-v)+(source[k+c]*(1-u)+source[k+4+c]*u)*v;
    }
    g.putImageData(pixels,0,0);
    ctx.drawImage(patch,810,0);
    ctx.drawImage(art,1610,0,310,840,1610,0,310,840);
    ctx.drawImage(art,810,840,1110,240,810,840,1110,240);
  }
  const between=(a,b,u)=>a+(b-a)*u;
  // 先走四步，再推近。时间按步数计，回放和倒放共用同一组着地点。
  const walkEnd=.21,walkBeats=4.55;
  function dogWalk(beat){
    // 起步、收步各半拍，行进中保持匀速。
    const b=clamp(beat/walkBeats)*walkBeats;
    const easeIn=v=>v<.55?v*v/1.1:v-.275;
    const progress=b<walkBeats/2?easeIn(b)/4:1-easeIn(walkBeats-b)/4;
    const weight=range(b,0,.6)*(1-range(b,3.91,walkBeats));
    const sway=7*wave(.5*b+.12)*weight;
    const bob=5*wave(b+.31)*weight;
    const z=1+.39*progress;
    const x=1330+z*sway,y=500+129*progress+z*bob;
    // 每次离地到触地之间才更新爪子的路面坐标，同侧后爪先行半拍。
    function track(px,py,keys,height,side,spread=0){
      let mark=0,lift=0,reach=0,bend=0;
      for(const [start,end,target] of keys){
        if(b<start)break;
        if(b>=end){mark=target;continue;}
        const u=(b-start)/(end-start);
        mark=between(mark,target,smooth(u));
        lift=Math.sin(Math.PI*u)**2;
        reach=side*lift;
        bend=lift*wave(u);
        break;
      }
      const scale=1+.39*mark;
      const floorX=1330+(px-210+spread*range(mark,0,.4))*scale;
      const floorY=500+129*mark+(py-500)*scale;
      return {x:210+(floorX-x)/z+reach*18,y:500+(floorY-y)/z-lift*height,
        floorX,floorY,scale,lift,reach,bend};
    }
    const far=track(173,475,[[.39,1.24,.40],[2.35,3.19,1]],44,-1,-9);
    const front=track(210,501,[[1.36,2.21,.64],[3.31,4.21,1]],48,1,21);
    const rear=track(284,470,[[.94,1.78,.53],[2.89,3.72,1]],26,1,5);
    const hidden=track(223,450,[[.03,.82,.27],[1.96,2.79,.78],[3.86,4.47,1]],25,-1);
    return {x,y,z,weight,b,far,front,rear,hidden};
  }
  function dogApproach(p,t){
    const walk=dogWalk(walkBeats*p/walkEnd);
    const {x,y,z,far,front,rear,hidden}=walk;
    ctx.save();
    shade(x+52*z,y-13*z,198*z,46*z,.51);
    for(const foot of [far,front,rear,hidden]){
      const {floorX,floorY,scale,lift}=foot;
      shade(floorX+4,floorY-4,48*scale,11*scale,(1-.85*lift)*.48);
    }
    ctx.translate(x,y);ctx.scale(z,z);ctx.translate(-1330,-500);
    streetDog(t,1,false,walk);
    ctx.restore();
  }
  function streetPush(p,t){
    // 镜头围绕小蛤蟆的脚掌推进，狗和地面始终在同一坐标系。
    const u=range(p,0,.425),z=1.083+(1.6/.85-1.083)*u;
    ctx.save();
    ctx.translate(between(1030+186*1.083,862,u),between(542+148*1.083,893,u));
    ctx.scale(z,z);ctx.translate(-1216,-690);
    ctx.drawImage(panels.get('street'),0,0);
    pedestrians(1,false);streetLight(t,false);
    dogApproach(p,t);
    drawLeg(8,stanceTime,1,false);ctx.restore();
  }
  // 拉焦时只虚化背景，主角从始至终只画一次。
  function focusChange(strength){
    if(strength<.03)return;
    const tile=encounter.focus??=surface();
    const g=tile.getContext('2d');
    const w=Math.round(1920/(1+strength*15)),h=Math.round(1080/(1+strength*15));
    g.imageSmoothingQuality='high';
    g.drawImage(canvas,0,0,w,h);
    ctx.save();ctx.globalAlpha=strength;
    ctx.drawImage(tile,0,0,w,h,0,0,1920,1080);ctx.restore();
  }
  function nearView(p,t){
    const amount=range(p,.234,.293);
    if(amount<1)streetPush(p,t);
    if(amount>0){
      const lift=119*(1-range(p,.33,.592))+70*pulse(p,.50,.595,.86)
          +16*pulse(p,.84,.89,.945)+8*pulse(p,.945,.969,1);
      const zoom=1+.102*(1-range(p,.29,.796));
      ctx.save();ctx.translate(0,792);ctx.scale(zoom,zoom);ctx.translate(0,-792);
      ctx.globalAlpha=amount;
      ctx.drawImage(panels.get('1-1'),0,0);
      lowerHead(lift*.74-9*pulse(p,.373,.397,.429),p);
      ctx.drawImage(encounter.shoe,0,0);
      ctx.restore();
    }
    focusChange(pulse(p,.218,.265,.332));
  }
  function playDead(p){
    if(p>=.93){ctx.drawImage(encounter.rest,0,0);return;}
    const roll=clamp((p-.492)/.253);
    const zoom=range(p,0,.425),turn=range(p,.366,.492);
    const x=between(1030+(1216-1030)*1.083,862,zoom)-42*range(roll,.145,.58);
    const y=between(542+(690-542)*1.083,893,zoom);
    const z=between(.85*1.083,1.6,zoom);
    const squash=pulse(p,.302,.362,.436);
    const landing=range(roll,.36,.68);
    shade(x+9*z,y,154*z,24*z,.45*(1-landing)*(1-.48*pulse(roll,.15,.35,.58)));
    if(landing>0){
      ctx.save();ctx.globalAlpha=landing;
      ctx.drawImage(encounter.marks,0,101,620,189,600,775,620,189);ctx.restore();
    }
    if(!roll){
      const tick=phase(streetTime/3.64);
      const blink=12*range(tick,.74,.84)*(1-range(p,0,.075));
      const breath=.017*wave(streetTime*.73)*(1-range(p,0,.09));
      drawActor(ctx,x,y-150,ink=>{
        ink.translate(0,150);
        ink.scale(z*(1-.4*breath+.06*squash),z*(1+breath-.12*squash));
        ink.translate(0,-84-16*turn);
        if(turn)shore.drawRoadTurn(ink,turn/3);
        else shore.drawNight(ink,'street-alert',(52+blink-10*pulse(p,.065,.21,.346))/64);
      });
    }else{
      drawActor(ctx,x,y-176,ink=>shore.drawNight(ink,'street-roll',Math.round(roll*34)/34));
      const dizzy=range(p,.671,.821);
      if(dizzy){
        ctx.save();ctx.translate(998,742);
        ctx.rotate(.24*wave((p-.67)*6)*(1-range(p,.715,.927)));
        ctx.scale(dizzy,dizzy);ctx.globalAlpha=dizzy;
        ctx.drawImage(encounter.marks,360,0,83,101,-38,-68,83,101);
        ctx.restore();
      }
    }
  }
  // 给步态留出额外时间，保留近景闻嗅和翻身的原有节奏。
  function encounterTime(u){
    const split=.35; // 约 1.89 秒走近，剩余时间留给特写。
    return u<split?walkEnd*u/split:between(walkEnd,1,(u-split)/(1-split));
  }
  function meet(u){
    const p=encounterTime(u);
    nearView(p,streetTime+u*CONFIG.encounterMs/1000);
    playDead(p);
  }
  async function preload(streetOnly=false){
    try{
      await loadStreet();
      await loadEncounter();
      if(streetOnly)return;
      for(const [key,[count]] of Object.entries(scenes)){
        if(key==='death'||key==='1-1')continue;
        if(key==='pond'){await loadPond();continue;}
        const dir='第八幕'+key;
        await compose(key,dir+'/未命名作品-',count);
      }
    }catch(e){if(streetOnly)throw e;error=e.message;console.error(e);}
  }
  // 0 过街结束，1 人群入口，2 走到分岔处，3 起为所选分支的画面。
  function beginStreet(){position=goal=1;path=['1-1'];}
  function reset(){position=goal=throwTime=streetTime=stanceTime=0;path=[];}
  function advance(delta){
    const forward=delta>0;
    if(encounterPreview && position===1 && !forward){goal=1;return;}
    if(position<1 || (position===1 && !forward)){
      goal=forward?1:0;
    }else if(streetPreview){
      if(position>=2){
        if(forward)path=['1-1'];
        goal=forward?3:position>2?2:1;
      }else goal=forward?2:1;
    }else if(path[0]==='1-1' && position>2 && position<3){
      goal=forward?3:2;
    }else if(position>2 || goal>2 || (position===2 && forward)){
      goal=forward?Math.min(2+path.length,Math.floor(position)+1)
                  :Math.max(1,Math.ceil(position)-1);
      if(!forward && position===2)goal=1+stops[stops.length-2];
    }else{
      const n=Math.max(1,Math.round(Math.abs(delta)*CONFIG.crowdSensitivity*(stops.length-1)));
      const i=stops.reduce((best,x,j)=>Math.abs(x+1-goal)<Math.abs(stops[best]+1-goal)?j:best,0);
      goal=1+stops[Math.max(0,Math.min(stops.length-1,i+Math.sign(delta)*n))];
    }
  }
  // 原画分层编号、横向取景范围、脚踝固定线和包含投影的下边界。
  // 只重画固定线以上的裤腿，保留下方的鞋、接地点和投影。
  const legBounds={
    6:[245,1075,363,590],7:[308,875,384,622],
    8:[-260,700,410,1080],10:[1400,1755,344,660],11:[1420,1920,646,1080]
  };
  const legs=new Map();
  let stanceTime=0;
  function makeLeg(id,art){
    const [x,right,ankle,h]=legBounds[id];
    const frame=document.createElement('canvas');
    frame.width=right-x;frame.height=h;
    const g=frame.getContext('2d');
    g.drawImage(art,0,0);
    legs.set(id,{x,ankle,art,frame,g});
  }
  // 重心转移之间留出停顿，回正比发力慢。两侧截边的裤管只向画外倾斜。
  function drawLeg(id,t,p,still,offset=0){
    const {x,ankle,art,frame,g}=legs.get(id);
    if(still){ctx.drawImage(art,x+offset,0);return;}
    const shift=(period,delay)=>pulse(phase((t+delay)/period),.04,.28,.68);
    let lean;
    switch(id){
      case 6: lean=11*shift(4.9,2.7)-6*shift(5.8,.2);break;
      case 7: lean=-16*shift(3.8,.4)+7*shift(5.1,3.3);break;
      case 8: lean=-14*shift(5.6,1.7)-16*pulse(p,-.36,-.10,.22);break;
      case 10:lean=11*shift(4.4,1.3)-9*shift(4.4,3.5);break;
      case 11:lean=22*shift(5.1,3.8)+9*pulse(p,.28,.55,.90);break;
    }
    // 分段连接膝、裤脚、脚踝，重心压下时裤脚略微下沉。
    // 在原尺寸画布上拼接整像素行，镜头推近时不会在鞋面产生接缝。
    const cuff=Math.round(ankle*.65),drop=Math.abs(lean)*.19;
    const dx=lean*.49,w=frame.width;
    g.clearRect(0,0,w,ankle);
    g.save();
    g.beginPath();g.rect(0,0,w,cuff);g.clip();
    g.setTransform(1,0,(dx-lean)/cuff,1+drop/cuff,lean,0);
    g.drawImage(art,0,0);g.restore();
    g.save();g.beginPath();g.rect(0,cuff,w,ankle-cuff);g.clip();
    g.translate(0,ankle);
    g.transform(1,0,-dx/(ankle-cuff),1-drop/(ankle-cuff),0,0);
    g.drawImage(art,0,-ankle);g.restore();
    ctx.drawImage(frame,x+offset,0);
  }
  function pedestrians(p,still){
    for(const id of [6,7,10,11])drawLeg(id,stanceTime,p,still);
  }
  const horizon=350;
  let streetTime=0,dog,road,leftShoe;
  async function loadStreet(){
    const base=surface();
    // 水彩天空带有透明度。先铺底色，避免上一帧的轮廓透进来。
    const paper=base.getContext("2d");
    paper.fillStyle="#455676";paper.fillRect(0,0,1920,1080);
    dog=surface();
    road=surface();
    leftShoe=surface();
    // 原画左侧保留补边区。镜头停稳时补边区完全在画框外。
    leftShoe.width=960;
    leftShoe.getContext('2d').translate(260,0);
    for(let i=1;i<=11;i++){
      const image=new Image();
      image.src='assets/images/第七幕/430-'+i+'.png';
      try{await image.decode();}
      catch{throw new Error('第七幕素材加载失败：430-'+i+'.png');}
      const scale=Math.max(1920/image.naturalWidth,1080/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      if(legBounds[i] && i!==8){
        const [x,right,,bottom]=legBounds[i],art=document.createElement('canvas');
        art.width=right-x;art.height=bottom;
        art.getContext('2d').drawImage(image,(1920-w)/2-x,(1080-h)/2,w,h);
        makeLeg(i,art);
        image.src='';
        continue;
      }
      const target=i===8?leftShoe:i===9?dog:base;
      target.getContext('2d').drawImage(image,(1920-w)/2,(1080-h)/2,w,h);
      image.src='';
    }
    finishShoe();
    makeLeg(8,leftShoe);
    // 窗光落在街边的纸面上，随街景一起移动。
    const g=base.getContext('2d');
    g.save();g.translate(344,838);g.scale(604,294);
    const light=g.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,'rgba(255,202,125,.16)');
    light.addColorStop(1,'rgba(255,202,125,0)');
    g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
    panels.set('street',base);
  }
  // 原画恰好截到裤管和后跟。只在画框之外接出两处圆弧，沿原缝线取样。
  function finishShoe(){
    const g=leftShoe.getContext('2d');
    for(const [outline,slope] of [
      ['M0 117 Q-17 193 -35 274 Q-61 327 -49 398 Q-43 446 0 472',1.52],
      ['M0 608 Q-31 706 -14 763 Q-10 781 0 790',2.13]
    ]){
      const edge=new Path2D(outline);
      g.save();g.strokeStyle='rgba(250,231,215,.65)';g.lineWidth=3;g.stroke(edge);
      g.clip(edge);g.transform(-1,slope,0,1,0,0);
      g.drawImage(leftShoe,260,0,80,820,0,0,80,820);g.restore();
    }
    g.save();
    g.clearRect(-260,916,260,164);
    g.transform(-1,.28,0,1,0,0);
    g.beginPath();g.rect(0,916,260,164);g.clip();
    g.drawImage(leftShoe,260,916,260,164,0,916,260,164);
    g.globalCompositeOperation='destination-in';
    const fade=g.createLinearGradient(0,0,260,0);
    fade.addColorStop(0,'#000');fade.addColorStop(1,'transparent');
    g.fillStyle=fade;g.fillRect(0,916,260,164);g.restore();
  }
  const phase=n=>n-Math.floor(n);
  const wave=t=>Math.sin(2*Math.PI*t);
  function shade(x,y,w,h,opacity){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(24,17,30,'+opacity+')');
    g.addColorStop(1,'rgba(26,19,33,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  const range=(p,a,b)=>smooth((p-a)/(b-a));
  const pulse=(p,a,b,c)=>range(p,a,b)*(1-range(p,b,c));
  // 肩颈、耳根和尾根共用一张连续的位移表，牵绳上端和脚掌不动。
  let dogRig;
  function buildDogRig(){
    const w=416,h=540,tile=document.createElement('canvas');
    tile.width=w;tile.height=h;
    const g=tile.getContext('2d');
    g.drawImage(dog,-1120,0);
    const frame=readPixels(g,w,h);
    if(!frame)return false;
    const src=new Uint8ClampedArray(frame.data);
    const head=new Float32Array(w*h),ear=new Float32Array(w*h),tail=new Float32Array(w*h);
    for(let y=1;y<440;y++)for(let x=1;x<w-1;x++){
      const j=y*w+x;
      const right=range(y,118,214);
      head[j]=range(y,15,75)*(1-range(y,323,434))*(1-range(x,186+right*70,282+right*66));
      ear[j]=(1-range(y,85,158))*range(y,18,50)*(x<169?1:-.53)*head[j];
      tail[j]=range(x,290,352)*range(y,106,170)*(1-range(y,210,274))*(1-range(x,366,404));
    }
    return {w,tile,g,frame,src,head,ear,tail};
  }
  // 取原画中有趾纹的前爪和外侧后腿。远侧前爪被挡住的部分用同一只爪子镜像补齐。
  function buildPaws(){
    function piece(x,y,w,h,outline,dark=0){
      const art=document.createElement('canvas');
      art.width=w;art.height=h;
      const g=art.getContext('2d');
      g.translate(-x,-y);
      g.clip(new Path2D(outline));
      g.drawImage(dog,-1120,0);
      if(dark){
        g.globalCompositeOperation='source-atop';
        g.fillStyle='rgba(72,30,13,'+dark+')';g.fillRect(x,y,w,h);
      }
      g.globalCompositeOperation='destination-in';
      const fade=g.createLinearGradient(0,y,0,y+19);
      fade.addColorStop(0,'transparent');fade.addColorStop(1,'#000');
      g.fillStyle=fade;g.fillRect(x,y,w,h);
      return art;
    }
    const foreleg='M244 320 L314 320 Q304 364 282 409 L253 453 Q248 461 248 479 Q245 504 204 502 Q186 501 171 483 Q169 471 189 455 Q196 449 198 436 L208 398 Q223 361 244 320Z';
    return {
      front:piece(166,320,154,185,foreleg),
      far:piece(166,320,154,185,foreleg,.18),
      hind:piece(251,370,78,105,'M292 370 L329 370 Q303 410 312 444 Q311 471 284 471 Q258 471 256 462 L269 438 L286 411Z'),
      trunk:new Path2D('M0 0H416V356L329 379 Q305 409 275 412 Q221 415 199 401 Q168 392 153 380 Q118 365 96 330 L0 330Z')
    };
  }
  // 肩、腕、掌分段连接。腕关节先折起再伸展，脚趾落地时恢复原画的长度与方向。
  function limb(art,foot,sx,sy,width,flip,shorten){
    const front=art!==dogRig.paws.hind;
    const root=front?109:53,toe=front?44:33;
    const end=front?181:100,wrist=front?139:72;
    const s=width*flip;
    const dx=foot.x-toe*s,dy=foot.y-end*width;
    const ax=sx-root*s,ay=sy;
    const mid=front?83:39;
    const joint=between(ax,dx,mid/wrist)-foot.reach*9;
    const turn=foot.bend*(front?15:7);
    const elbowY=between(ay,dy+wrist*width,mid/wrist)-shorten*foot.lift;
    const strip=(a,b,x1,y1,x2,y2)=>{
      ctx.save();ctx.translate(x1,y1);
      ctx.transform(s,0,(x2-x1)/(b-a),(y2-y1)/(b-a),0,0);
      const top=a?1:0;
      ctx.drawImage(art,0,a-top,art.width,b-a+top,0,-top,art.width,b-a+top);
      ctx.restore();
    };
    strip(0,mid,ax,ay,joint,elbowY);
    strip(mid,wrist,joint,elbowY,dx+turn,dy+wrist*width);
    strip(wrist,art.height,dx+turn,dy+wrist*width,dx,dy+art.height*width);
  }
  function walkingPose(tile,walk){
    const {front,far,hind,trunk}=dogRig.paws??=buildPaws();
    ctx.save();ctx.translate(1120,0);
    limb(hind,walk.hidden,234,362,.86,-1,2);
    limb(hind,walk.rear,304,363,1,1,3);
    limb(far,walk.far,143,324,.84,-1,7);
    ctx.save();ctx.clip(trunk);ctx.drawImage(tile,0,0);ctx.restore();
    limb(front,walk.front,275,320,1,1,8);
    ctx.restore();
  }
  function poseDog(dx,dy,tilt,twitch,wag,walk){
    dogRig??=buildDogRig();
    if(!dogRig){ctx.drawImage(dog,0,0);return;}
    const {w,tile,g,frame,src,head,ear,tail}=dogRig;
    const dst=frame.data,c=Math.cos(tilt),s=Math.sin(tilt);
    // 反向取样，用原图相邻四点插值；耳尖和尾尖的位移逐渐过渡到根部。
    for(let y=1;y<440;y++){
      const v=y-242-dy;
      for(let x=1;x<w-1;x++){
        const j=y*w+x;
        if(!head[j]&&!tail[j])continue;
        const u=x-180-dx;
        const sx=x+head[j]*(u*(c-1)+v*s-dx)+ear[j]*twitch*(y-153)+tail[j]*wag*.28;
        const sy=y+head[j]*(v*(c-1)-u*s-dy)+tail[j]*wag;
        const left=Math.floor(sx),top=Math.floor(sy);
        const ax=sx-left,ay=sy-top,i=4*(top*w+left),k=i+4*w;
        for(let n=0;n<4;n++){
          dst[4*j+n]=(src[i+n]*(1-ax)+src[i+n+4]*ax)*(1-ay)+(src[k+n]*(1-ax)+src[k+n+4]*ax)*ay;
        }
      }
    }
    g.putImageData(frame,0,0);
    if(walk)walkingPose(tile,walk);
    else ctx.drawImage(tile,1120,0);
  }
  function streetDog(t,p,still=false,walk=null){
    const notice=range(p,-.18,.10),near=range(p,.64,.95);
    const perk=pulse(p,.28,.47,.64),sniff=pulse(p,.78,.93,1.04);
    const wag=still?0:wave(1.67*t+.08*wave(.44*t));
    const breath=still?0:wave(.72*t);
    const step=walk?walk.weight*wave(walk.b):0;
    const tilt=.024*(walk?walk.weight*wave(walk.b*.5):0)-.068*notice-.095*perk-.072*near+.026*breath;
    const dip=5*step+7*notice-12*perk+13*near+10*sniff+3.4*breath;
    const flick=still?0:pulse(phase(t/3.76),.14,.18,.245);
    const blink=still?0:Math.max(pulse(phase(t/3.53),.13,.159,.194),pulse(p,.52,.538,.56));
    const dx=-9*notice+3*near;
    poseDog(dx,dip,tilt,.052*step+.043*breath+.108*perk-.165*flick,(.6+.4*notice)*15*wag+6*perk,walk);
    if(!dogRig)return;
    ctx.save();ctx.translate(1300+dx,242+dip);
    ctx.rotate(tilt);ctx.translate(-1300,-242);
    // 目光由鞋边移到鼻尖下方。眨眼时眼睑收拢到一条弧线。
    for(const [x,y] of [[1251,237],[1330,239]]){
      ctx.save();ctx.beginPath();ctx.ellipse(x,y,15,19,0,0,Math.PI*2);ctx.clip();
      ctx.drawImage(dog,x-17,184,34,32,x-16,y-20,32,40);
      const h=36*(1-.96*blink);
      ctx.drawImage(dog,x-14,y-18,28,36,x-14-2.3*notice+2*near,y+2*notice-h/2,28,h);
      if(blink>.72){
        ctx.beginPath();ctx.moveTo(x-11,y+1);ctx.quadraticCurveTo(x,y+7,x+10,y+1);
        ctx.lineWidth=3;ctx.strokeStyle='#302326';ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // 在护栏和街道上沿用同一张步态图集。首尾各半拍用于俯身、收脚。
  function crawl(x,y,z,k,count,u,angle,breath,light=1){
    const lower=smooth(u*2),rise=smooth((u-count-.5)*2);
    const frame=rise?64+16*rise:lower<1?16*lower:16+48*phase(k);
    const base=84-lower+rise;
    if(light<1)feeding.shadow(ctx,x,y,z,1-light);
    if(light>0)shade(x+9*z,y,154*z,24*z,.45*light);
    drawActor(ctx,x,y-base*z,ink=>{
      ink.translate(0,base*z);
      ink.scale(z,z);
      ink.rotate(angle);
      ink.scale(1-breath*.45,1+breath);
      ink.translate(0,-base);
      shore.drawNight(ink,'night-gait',frame/80);
    });
  }
  // 新图集中的探头、退缩、慢眨眼都从同一蹲姿衔接。脚趾固定在接地点。
  function toadPose(x,y,z,name,frame,lift=0,breath=0){
    shade(x+9*z,y,(154+lift*.19)*z,24*z,.45/(1+lift/65));
    drawActor(ctx,x,y-84*z-lift,ink=>{
      ink.translate(0,84*z);ink.scale(z*(1-.4*breath),z*(1+breath));
      ink.translate(0,-84);shore.drawNight(ink,name,frame);
    });
  }
  const entrance={x:532,y:780,z:(780-horizon)/400};
  // 短跳前后各有独立的支撑帧。滚轮只能停在支撑帧，不能把角色停在半空。
  const stops=[0,.19,.33,.59,.700625,.774375,1];
  function steps(p,a,b,count,from,to,t,still){
    const u=clamp((p-a)/(b-a))*(count+1);
    const k=Math.max(0,Math.min(count,u-.5));
    const ratio=(to[1]-horizon)/(from[1]-horizon);
    const d=(1-Math.pow(ratio,k/count))/(1-ratio);
    const x=from[0]+(to[0]-from[0])*d,y=from[1]+(to[1]-from[1])*d;
    crawl(x,y,(y-horizon)/400,k,count,u,-.048*Math.sin(Math.PI*d),still?0:.008*wave(.78*t));
  }
  const start=[entrance.x,entrance.y],launch=[729,759],land=[982,727],finish=[1216,690];
  function streetToad(p,t,still){
    const breath=still?0:.017*wave(t*.73);
    if(p<.05){
      const idle=phase(t/4.45)*4.45;
      const f=still?0:idle<1.36 ? 24*idle/1.36 : 52+12*range(idle,3.1,3.46);
      const pose=f<=24?f*(1-range(p,0,.05)):52+(f-52)*(1-range(p,0,.05));
      toadPose(...start,entrance.z,'street-alert',pose/64,0,breath);
    }else if(p<=.33){
      steps(p,.05,.33,2,start,launch,t,still);
    }else if(p<.59){
      // 起跳前压低身体，离地后按抛物线运行，落地留时间屈膝缓冲。
      const beat=clamp((p-.361)/.218)*49;
      const air=clamp((beat-9)/28);
      const x=launch[0]+(land[0]-launch[0])*air;
      const y=launch[1]+(land[1]-launch[1])*air;
      toadPose(x,y,(y-horizon)/400,'road-leap',beat/49,4*88*air*(1-air));
    }else if(p<=.885){
      steps(p,.59,.885,3,land,finish,t,still);
    }else{
      // 小狗凑近时先缩一下，再抬头。停住后保留呼吸和眨眼。
      const f=still?0:24+28*clamp((p-.885)/.115);
      const blink=still?0:12*range(phase(t/3.64),.74,.84)*range(p,.99,1);
      toadPose(...finish,(finish[1]-horizon)/400,'street-alert',(f+blink)/64,0,breath);
    }
  }
  // 从街口掠过的暖光只扫到地面，远近人物保持原画位置。
  function streetLight(t,still){
    if(still)return;
    const s=phase((t+.3)/8.6)*8.6;
    if(s>=4.7)return;
    const x=2610-780*s;
    ctx.save();ctx.translate(x,870);ctx.transform(1,0,-.83,1,0,0);ctx.scale(690,402);
    const pool=ctx.createRadialGradient(0,0,0,0,0,1);
    pool.addColorStop(0,'rgba(255,202,122,.23)');pool.addColorStop(.44,'rgba(255,188,112,.14)');
    pool.addColorStop(1,'rgba(255,202,122,0)');
    ctx.fillStyle=pool;ctx.globalCompositeOperation='screen';
    ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function street(p,t,still){
    ctx.save();
    const zoom=1+.083*range(p,.08,.98);
    ctx.translate(1030,542);ctx.scale(zoom,zoom);ctx.translate(-1030,-542);
    ctx.drawImage(panels.get('street'),0,0);
    pedestrians(p,still);
    streetLight(t,still);
    streetDog(t,p,still);
    streetToad(p,t,still);
    drawLeg(8,stanceTime,p,still);
    ctx.restore();
  }

  // 街道起点向左延伸一小段无人的墙面和路面，护栏下方的沥青渐变为人行道。
  function corner(x,p,still){
    const base=panels.get('street');
    ctx.save();ctx.translate(x,0);
    if(x>0){
      ctx.save();ctx.scale(-1,1);
      ctx.drawImage(base,0,0,244,1080,-1,0,682,1080);
      ctx.restore();
    }
    if(x<1920){ctx.drawImage(base,0,0);pedestrians(p-1,still);streetDog(still?0:streetTime+(p-1)*CONFIG.streetPanMs/1000,p-1,still);}
    ctx.restore();
  }
  function highway(x,y,zoom,fade,dt,still){
    const g=road.getContext('2d');
    g.clearRect(0,0,1920,1080);
    crossing.paint(g,1,dt,still,CONFIG,performance.now(),true);
    if(fade>0){
      g.save();g.globalCompositeOperation='destination-in';
      const m=g.createLinearGradient(1920-fade,0,1920,0);
      m.addColorStop(0,'#000');m.addColorStop(1,'transparent');
      g.fillStyle=m;g.fillRect(0,0,1920,1080);g.restore();
    }
    ctx.drawImage(road,x-1920*zoom,y,1920*zoom,1080*zoom);
  }
  // 把第六幕的原画树和草放在护栏末端，树根在角色行走的路线后面。
  function roadsideTree(x,y,z){
    if(x>1920+400*z || x< -720*z)return;
    ctx.save();ctx.translate(x,y);ctx.scale(z,z);
    shade(0,0,208,32,.68);
    ctx.save();ctx.transform(1,0,.077,1,-102,-574);
    ctx.save();ctx.translate(61,0);ctx.scale(-1,1);
    ctx.beginPath();ctx.moveTo(0,254);ctx.lineTo(150,580);ctx.lineTo(0,580);ctx.clip();
    ctx.drawImage(crossing.tree,0,0,211,590,0,0,211,590);ctx.restore();
    ctx.drawImage(crossing.tree,0,0,500,605,0,0,500,605);
    ctx.drawImage(crossing.crown,0,0,840,170,-107,-44,840,170);
    ctx.restore();
    ctx.save();ctx.scale(-.45,.45);
    ctx.drawImage(crossing.grass,0,340,395,433,-42,-292,395,433);ctx.restore();
    ctx.save();ctx.scale(.45,.45);
    ctx.drawImage(crossing.grass,0,340,395,433,-39,-291,395,433);ctx.restore();
    ctx.restore();
  }
  function pan(p,dt,still){
    const edge=crossing.edge;
    // 接近鞋跟时放慢，钻到腿后加快几步。镜头仍按原来的缓动曲线横移。
    const pace=p+.17*(smooth((p-.48)/.36)-smooth((p-.12)/.855));
    const count=11,stride=91,u=pace*(count+1);
    const k=Math.max(0,Math.min(count,u-.5));
    // 用脚底为基准确定两幅原画的间距，推镜不改变步幅，也不会在换景时重置脚步。
    const toRail=(1920-edge.x)/edge.z;
    const span=stride*count-toRail-entrance.x/entrance.z;
    const push=smooth((p-.045)/.67),slide=smooth((p-.06)/.94);
    const z=edge.z+(entrance.z-edge.z)*push;
    const y=edge.y+(entrance.y-edge.y)*push;
    const streetX=(1920+span*z)*(1-slide);
    const seam=streetX-span*z;
    const x=seam+(stride*k-toRail)*z;
    const zoom=z/edge.z;
    if(slide>0)corner(streetX,p,still);
    const treeX=seam+136*z;
    const limit=seam+200*z*smooth((p-.06)/.20);
    if(limit>0)highway(limit,y-zoom*edge.y,zoom,150*smooth(slide*9),dt,still);
    if(slide>0){
      ctx.save();ctx.globalAlpha=smooth((p-.06)/.12)*(1-smooth((p-.85)/.12));
      roadsideTree(treeX,y-129*z,1.34*z);
      ctx.restore();
    }
    const breath=still?0:.011*Math.sin(performance.now()*.0035)*(1-smooth(p*20));
    crawl(x,y,z,k,count,u,.056*Math.sin(Math.PI*push),breath,push);
    // 遮挡时照常推进步态，让鞋子的原画轮廓同时遮住角色和投影。
    if(streetX<2180)drawLeg(8,stanceTime,p-1,still,streetX);
  }
  function keyAt(n){return path[n-3];}
  const throwDuration=1.25;
  function drawThrow(t){
    ctx.drawImage(panels.get('2-1'),0,0);
    // 从右手抛下，石头下缘碰到背部后向左上方反弹。
    const fall=Math.min(1,t/.75);
    const b=clamp((t-.75)/.5);
    const bounce=b+b*b*(1-b);
    const x=1440-380*fall-208*bounce;
    const y=215+285*fall+118*fall*fall-165*bounce+77*bounce*bounce;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-8.6*fall-3.7*bounce);
    ctx.drawImage(stone,-72,-72);
    ctx.restore();
    ctx.drawImage(foreground,0,0);
  }
  function render(dt,still){
    const moving=position>=1 && position<=2 && goal>=1 && goal<=2;
    const approaching=path[0]==='1-1' && Math.min(position,goal)>=2 &&
      Math.max(position,goal)<=3 && (position>2||goal>2);
    const duration=approaching?CONFIG.encounterMs:position<1 || goal<1?CONFIG.streetPanMs:moving?CONFIG.crowdWalkMs:CONFIG.crowdSlideMs;
    const step=still?1:dt*1000/duration;
    // 保留快速滚动的前进请求，等石头弹开后再切幕。回退不受限制。
    const waiting=path[0]==='2-1' && position===3 && goal>3 && !still && throwTime<throwDuration;
    const next=waiting?position:position+Math.sign(goal-position)*Math.min(Math.abs(goal-position),step);
    const required=next>2?keyAt(Math.ceil(next)):'street';
    if(next>0 && required!=='death' && !panels.has(required)){
      hint.textContent=error || '正在准备下一幕…';
      return;
    }
    const reachedFork=position<2 && next===2;
    position=next;
    if(reachedFork && goal===2 && (!streetPreview||encounterPreview)){
      if(!path.length)path=[...pick(routes)];
      goal=3;
    }
    // 到达扔石头画面时只抽一次，回退时沿用本次路径。
    if(position===3 && path[0]==='2-1' && path.length===1){
      path.push(...pick(outcomes));
    }
    if(position===0){
      stanceTime=streetTime=0;stage=0;scene.dataset.act='';
      crossing.paint(ctx,1,dt,still,CONFIG,performance.now());
      return;
    }
    const panel=Math.round(position);
    const meeting=path[0]==='1-1' && position>2 && position<=3;
    const fade=position>2 && !meeting ? Math.abs(position-panel)*2:0;
    const key=keyAt(panel);
    if(position<2.5)throwTime=0;
    if(!still && !fade && position<=2)stanceTime+=dt;
    if(meeting){
      meet(position-2);
    }else if(position<1){
      pan(position,dt,still);
    }else if(panel<=2){
      if(!still && !fade)streetTime+=dt;
      street(clamp(position-1),streetTime,still);
    }
    else if(key==='1-1')meet(1);
    else if(key==='2-1'){
      if(position===3)throwTime=Math.min(throwDuration,throwTime+dt);
      drawThrow(still?throwDuration:throwTime);
    }
    else if(key==='pond')drawPond(performance.now(),still);
    else if(key==='death'){
      ctx.fillStyle='#000';
      ctx.fillRect(0,0,1920,1080);
    }else ctx.drawImage(panels.get(key),0,0);
    if(fade){
      ctx.save();ctx.globalAlpha=smooth(fade);ctx.fillStyle=path[1]==='death' && position>3?'#000':'#10192d';
      ctx.fillRect(0,0,1920,1080);ctx.restore();
    }
    const end=path.length>0 && position===2+path.length;
    const time=meeting?encounterTime(position-2):0;
    const act=(meeting?time<.304:panel<3)?'7':key==='pond'?'9':'8';
    const description=meeting?scenes['1-1'][1]:key==='pond' && path[1]==='pond'
      ?'小蛤蟆躲开了石头，自己找到了新的池塘':scenes[key]?.[1];
    const label=act==='7'?'第七幕，小蛤蟆走进人群':(act==='9'?'第九幕，':'第八幕，')+description;
    if(state.textContent!==label){
      state.textContent=label;
      scene.dataset.act=act;
      scene.dataset.stage=act==='7'?'17':meeting?'1-1':key;
      canvas.setAttribute('aria-label',label);
    }
    hint.previousElementSibling.textContent=meeting?
      (time<walkEnd?'小狗一步步走向小蛤蟆。':time<.41?'小狗低下头，越靠越近。':time<.6?'小蛤蟆吓得缩成一团。':'小蛤蟆翻过身，一动也不动。'):panel>=3?description:position<1?'小蛤蟆沿着护栏，走进了街道。'
      :position===2?'小蛤蟆停下来，和小狗打了个照面。':position===1?'小蛤蟆从鞋子后面探出头来。':'小蛤蟆小心地从人群中穿过。';
    hint.textContent=streetPreview && position===2 && goal===2?'点击前进，看看它会怎么办':end?'点击后退或向上滚动，沿原路返回':streetPreview && position===1?'点击前进，跟随它穿过人群':'向下滚动前进，向上滚动返回';
    back.disabled=encounterPreview && position===1;forward.disabled=end;
  }
  async function previewPond(){
    await loadPond();
    scene.dataset.act='9';
    scene.dataset.stage='pond';
    scene.setAttribute('aria-busy','false');
    hotspots.remove();
    document.querySelector('#loading').remove();
    state.textContent=hint.previousElementSibling.textContent='第九幕，小蛤蟆找到了新的池塘';
    canvas.setAttribute('aria-label',state.textContent);
    hint.textContent='';
    forward.hidden=true;
    back.textContent='回到开头';
    back.setAttribute('aria-label',back.textContent);
    back.onclick=()=>location.assign(location.pathname);
    function paint(time){
      drawPond(time,reduced.matches);
      if(!reduced.matches)requestAnimationFrame(paint);
    }
    reduced.addEventListener('change',()=>{if(!reduced.matches)requestAnimationFrame(paint);});
    requestAnimationFrame(paint);
  }
  async function previewThrow(){
    await compose('2-1','第八幕2-1/未命名作品-',scenes['2-1'][0]);
    let frame;
    function replay(){
      cancelAnimationFrame(frame);
      const start=performance.now();
      function paint(now){
        const t=Math.min(throwDuration,Math.max(0,(now-start)/1000));
        drawThrow(t);
        if(t<throwDuration)frame=requestAnimationFrame(paint);
      }
      frame=requestAnimationFrame(paint);
    }
    scene.dataset.act='8';
    scene.setAttribute('aria-busy','false');
    hotspots.remove();
    document.querySelector('#loading').remove();
    state.textContent=hint.previousElementSibling.textContent=scenes['2-1'][1];
    canvas.setAttribute('aria-label',state.textContent);
    hint.textContent='点击画面或重播按钮，再看一次';
    back.textContent='回到开头';
    back.setAttribute('aria-label',back.textContent);
    back.onclick=()=>location.assign(location.pathname);
    forward.textContent='重播';
    forward.setAttribute('aria-label',forward.textContent);
    forward.onclick=canvas.onclick=replay;
    if(reduced.matches)drawThrow(throwDuration);
    else replay();
  }
  return {preload,beginStreet,advance,render,reset,previewThrow,previewPond,get active(){return position>0 || goal>0;}};
})();
