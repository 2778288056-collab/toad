'use strict';

const crowd=(()=>{
  const thought=document.getElementById('home-thought');
  function showThought(visible){
    if(thought.hidden===visible)thought.hidden=!visible;
  }
  const scenes={
    '1-1':[10,'小蛤蟆遇见了狗，躺下装死'],
    '1-2':[11,'狗凑近嗅了嗅小蛤蟆'],
    '1-3':[10,'主人牵着小狗停在路边。小蛤蟆还在装死。'],
    '1-4':[23,'小蛤蟆翻过身，悄悄爬到了池塘边。'],
    '2-1':[17,'有人向小蛤蟆扔石头'],
    '2-2':[6,'小蛤蟆趴在人群中，慢慢抬起头。'],
    '2-3':[23,'小蛤蟆穿过草丛，终于看见了水面。'],
    '3-1':[5,'有人向小蛤蟆伸出了手'],
    '3-2':[12,'有人把小蛤蟆安置在盒子里'],
    '3-3':[18,'小蛤蟆被送回了水边'],
    pond:[24,'小蛤蟆来到了新的池塘']
  };
  const rescue=['3-1','3-2','3-3','pond'];
  const dogRoute=['1-1','1-2','1-3','1-4','pond'];
  const escape=['2-1','2-2','2-3','pond'];
  const routes=[dogRoute,escape,rescue];
  const shoreScenes=['1-4','2-3'];
  const pick=options=>options[Math.floor(Math.random()*options.length)];
  const panels=new Map();
  // 以站姿或同一动作的图集尺寸换算原画比例。锚点依次取脚底、接触点或盒底。
  const closeScale=toadScale*toadSize.closeZoom;
  const crouchScale=233*closeScale/421;
  const actors={
    '3-3':[14,874,770,toadScale*266/268],
    pond:[24,444,699,toadSize.standing/280]
  };
  function drawLayer(g,key,i,image,x,y,w,h){
    const actor=actors[key];
    if(!actor||actor[0]!==i){g.drawImage(image,x,y,w,h);return;}
    const [,ax,ay,s]=actor;
    g.drawImage(image,x+ax*(1-s),y+ay*(1-s),w*s,h*s);
  }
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
        drawLayer(tile.getContext('2d'),'pond',i,image,-x,-y,1920,1080);
        image.src='';
      }
      layers.push({last,tile,x,y,sway});
    }
    panels.set('pond',layers);
  }
  // 1-4、2-3 和第九幕的前 23 层相同，共用水面与草丛的动画时钟。
  async function loadArrival(key){
    const image=new Image();
    image.src='assets/images/第八幕'+key+'/侧面爬行1.png';
    try{await image.decode();}catch{throw new Error('第八幕 '+key+' 侧面爬行素材加载失败');}
    panels.set(key,image);
  }
  function drawPond(time,still,backgroundOnly=false){
    const t=time/1000;
    ctx.fillStyle='#20334a';ctx.fillRect(0,0,1920,1080);
    for(const {last,tile,x,y,sway} of panels.get('pond')){
      if(last===24 && backgroundOnly){
        continue;
      }else if(last===2 && !still){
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
  let stone;
  let position=0,goal=0,path=[],error='';
  function surface(){
    const tile=document.createElement('canvas');
    tile.width=1920;tile.height=1080;
    return tile;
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
      encounter.staticOnly=true;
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
    const u=range(p,0,.425),z=between(streetZoom,closeScale/streetScale(finish[1]),u);
    ctx.save();
    ctx.translate(between(1030+186*streetZoom,862,u),between(542+148*streetZoom,893,u));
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
    if(p>.492){
      ctx.save();
      // 翻身时缩放中心从脚掌移到背部，保持与落地姿势对齐。
      const anchor=862-42*range((p-.492)/.253,.145,.58);
      const scale=closeScale/1.6*toadSize.encounter;
      ctx.translate(anchor,893);ctx.scale(scale,scale);ctx.translate(-anchor,-893);
      try{drawRoll(p);}finally{ctx.restore();}
      return;
    }
    drawRoll(p);
  }
  function drawRoll(p){
    if(p>=.93){ctx.drawImage(encounter.rest,0,0);return;}
    const roll=clamp((p-.492)/.253);
    const zoom=range(p,0,.425),turn=range(p,.366,.492);
    const x=between(1030+(1216-1030)*streetZoom,862,zoom)-42*range(roll,.145,.58);
    const y=between(542+(690-542)*streetZoom,893,zoom);
    const z=between(streetScale(finish[1])*streetZoom,closeScale,zoom)
      *between(1,toadSize.encounter,range(p,.21,.33));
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
  // 第八幕 1-2。前九层是街景，狗和装死的小蛤蟆各自保留原始透明层。
  const sniff={time:0};
  const sniffStart=()=>encounter.staticOnly ? .43 : .97;
  const settleSniff=.073;
  async function loadSniff(){
    const base=surface(),g=base.getContext('2d');
    g.fillStyle='#455676';g.fillRect(0,0,1920,1080);
    for(let i=1;i<=scenes['1-2'][0];i++){
      const image=new Image();
      image.src='assets/images/第八幕1-2/未命名作品-'+i+'.png';
      try{await image.decode();}catch{throw new Error('第八幕 1-2 图层加载失败：'+i);}
      if(i===10)sniff.dog=image;
      else if(i===11)sniff.rest=image;
      else g.drawImage(image,0,0);
    }
    panels.set('1-2',base);
  }
  // 去除跟在剪纸轮廓之外的地面投影，避免投影随头一起移动。
  function cutPaper(art,path,x,y,w,h){
    const tile=document.createElement('canvas');tile.width=w;tile.height=h;
    const g=tile.getContext('2d');
    g.translate(-x,-y);g.clip(path);g.drawImage(art,0,0);
    const pixels=g.getImageData(0,0,w,h);
    for(let k=3;k<pixels.data.length;k+=4){
      pixels.data[k]*=range(pixels.data[k],100,204);
    }
    g.putImageData(pixels,0,0);
    // 在剪纸背面重新投下软阴影，随轮廓移动。
    const paper=document.createElement('canvas');
    paper.width=w+52;paper.height=h+52;
    const ink=paper.getContext('2d');
    ink.shadowColor='rgba(28,15,20,.37)';ink.shadowBlur=21;ink.shadowOffsetY=7;
    ink.drawImage(tile,26,26);
    return paper;
  }
  // 原画的投影跨过下巴和前腿。保留脚边那一段，向鼻尖下方渐隐。
  function legLayer(art,edge){
    const body=surface(),g=body.getContext('2d');
    g.drawImage(art,0,0);
    const pixels=g.getImageData(640,475,860,605);
    for(let i=3;i<pixels.data.length;i+=4){
      const alpha=pixels.data[i];
      const x=(i>>2)%860+640;
      pixels.data[i]*=Math.max(range(alpha,115,190),range(x,edge,edge+144));
    }
    g.putImageData(pixels,640,475);
    return body;
  }
  function wideRig(){
    const art=encounter.dog;
    const head=new Path2D('M854 133 Q984 159 1072 300 Q1102 292 1141 300 Q1250 97 1297 181 Q1344 251 1328 414 Q1392 520 1336 564 C1288 619 1222 626 1193 706 L1185 724 Q1120 835 955 785 L889 602 L885 393 L840 345Z');
    const face=cutPaper(art,head,835,125,548,683);
    const body=legLayer(art,1180),g=body.getContext('2d');
    g.globalCompositeOperation='destination-out';
    g.fill(head);g.lineWidth=8;g.stroke(head);
    g.fill(new Path2D('M901 433 L1048 351 L1332 418 Q1388 532 1312 593 L1189 678 L1178 735 L1136 818 L953 818Z'));
    // 接触阴影留在脚边，抬头后脚下不出现镂空。
    g.globalCompositeOperation='destination-over';
    g.save();
    g.translate(1143,778);g.scale(258,101);
    const shadow=g.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'rgba(23,17,30,.41)');shadow.addColorStop(1,'rgba(23,17,30,0)');
    g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
    // 用肩膀和前腿原有的材质接续原画中不可见的部分。
    g.globalCompositeOperation='destination-over';
    g.save();
    g.clip(new Path2D('M1101 253 L1225 143 L1376 147 L1381 526 Q1352 576 1312 596 L1262 654 L1143 574Z'));
    g.filter='brightness(68%)';g.drawImage(art,1410,405,108,136,1080,117,304,542);
    g.restore();
    g.save();
    g.clip(new Path2D('M1215 445 L1343 451 L1312 605 Q1308 745 1193 710 Q1177 686 1215 445Z'));
    g.filter="brightness(78%)";g.drawImage(art,1409,436,82,134,1171,435,171,298);
    g.restore();
    return {body,face};
  }
  function wideLook(p){
    const {body,face}=encounter.wide??=wideRig();
    const check=pulse(p,.018,.097,.18),turn=range(p,.178,.393);
    ctx.drawImage(body,0,0);
    ctx.save();
    ctx.translate(1038+11*check-112*turn,754-28*check-140*turn);
    ctx.rotate(.048*check+.182*turn);ctx.translate(-1038,-754);
    ctx.drawImage(face,809,99);ctx.restore();
  }
  // 沿原画的毛边拆出头和下颌。前腿、背带和投影固定在街道上。
  function sniffRig(){
    const head=new Path2D('M660 0 H1598 Q1594 156 1517 304 L1552 311 L1550 334 L1579 340 L1566 361 L1597 371 L1578 418 L1598 431 L1570 469 L1594 479 L1567 498 L1580 508 L1546 534 L1567 541 Q1537 570 1496 602 C1412 660 1377 684 1291 711 Q1198 738 1162 704 Q1150 658 1092 714 L941 792 H660Z');
    const jaw=new Path2D('M1130 641 L1300 664 L1290 711 L1257 736 L1225 770 L1191 810 Q1110 899 1040 891 L1040 845 L1120 782 L1148 708Z');
    const face=cutPaper(sniff.dog,head,660,0,950,790);
    const chin=cutPaper(sniff.dog,jaw,1020,611,366,286);
    const body=legLayer(sniff.dog,1190),g=body.getContext('2d');
    g.globalCompositeOperation='destination-out';
    g.fill(new Path2D('M625 0H1605 Q1580 266 1534 297 L1621 377 L1582 534 Q1536 594 1488 608 L1262 736 Q1216 782 1186 819 L1148 902 H625Z'));
    g.globalCompositeOperation='destination-over';
    g.save();
    g.clip(new Path2D('M1294 543 Q1332 528 1559 504 L1505 638 L1412 780 L1220 796 Q1223 780 1246 755 Q1240 720 1294 543Z'));
    g.filter='brightness(67%)';g.drawImage(sniff.dog,1645,503,148,198,1193,484,384,361);
    g.restore();
    g.save();
    g.clip(new Path2D('M1438 0H1649V521 Q1595 616 1421 627Z'));
    g.filter='brightness(72%)';g.drawImage(sniff.dog,1627,33,84,214,1400,0,278,655);
    g.restore();
    return {body,face,chin};
  }
  // 近景和停留共用同一组眼位。用额头的原画纸纹合眼，不读取像素。
  function sniffLids(){
    return [[861,447,54,92],[1133,493,103,102]].map(([x,y,w,h])=>{
      const lid=document.createElement('canvas');
      lid.width=w+32;lid.height=h+32;
      const a=lid.getContext('2d');
      a.drawImage(sniff.dog,x-w/2-16,y-h-78,w+32,74,0,0,lid.width,lid.height);
      // 纸纹外缘渐隐，合眼时不露出圆形贴片。
      a.translate(lid.width/2,lid.height/2);a.scale(lid.width/2,lid.height/2);
      const edge=a.createRadialGradient(0,0,.8,0,0,1);
      edge.addColorStop(0,'black');edge.addColorStop(1,'transparent');
      a.globalCompositeOperation='destination-in';a.fillStyle=edge;a.fillRect(-1,-1,2,2);
      return {x,y,w,h,lid};
    });
  }
  function blinkSniff(g,blink){
    if(!blink)return;
    const eyes=sniff.eyes??=sniffLids();
    for(const {x,y,w,h,lid} of eyes){
      g.save();g.translate(x,y);
      g.drawImage(lid,-lid.width/2,-lid.height/2);
      g.beginPath();g.ellipse(0,0,w/2+6,h/2+6,0,0,2*Math.PI);g.clip();
      const height=(1-blink)*(h+6);
      if(height>4&&blink<.91)g.drawImage(sniff.dog,x-w/2-3,y-h/2-3,w+6,h+6,-w/2-3,-height/2,w+6,height);
      if(blink>.7){
        g.lineCap='round';g.lineWidth=7;g.strokeStyle='#2a211c';
        g.beginPath();g.moveTo(-w*.4,-3);g.quadraticCurveTo(0,14,w*.4,0);g.stroke();
      }
      g.restore();
    }
  }
  function sniffDog(p){
    const {body,face,chin}=sniff.rig??=sniffRig();
    // 抬头换角度，先试探，再短促地闻两下，最后停在原画姿势。
    const turn=1-range(p,.355,.61);
    const breath=pulse(p,.58,.657,.732)+.70*pulse(p,.747,.813,.932);
    const lift=77*turn+49*breath;
    const blink=pulse(p,.48,.519,.564);
    const close=.45*turn+.17*breath;
    ctx.drawImage(body,0,0);
    ctx.save();ctx.translate(837+148*turn+16*breath,672-lift);
    ctx.rotate(-.10*turn+.028*breath);ctx.translate(-837,-672);
    ctx.save();ctx.translate(1222,679);ctx.rotate(close);ctx.translate(-1222,-679);
    ctx.drawImage(chin,994,585);ctx.restore();
    ctx.drawImage(face,634,-26);
    blinkSniff(ctx,blink);
    ctx.restore();
  }
  // 停留时的两次短嗅、一段观察和一次慢嗅。鼻尖从原画位置抬起再落回去。
  // 退出近景时逐渐收住动作，避免把半闭的眼睛或抬头的姿势带进下一幕。
  function curiousDog(weight){
    const t=sniff.time;
    if(!t||weight<=0){ctx.drawImage(sniff.dog,0,0);return;}
    const short=pulse(t,.22,.69,1.04)+.68*pulse(t,1.1,1.38,1.73);
    const slow=pulse(t,3.52,4.32,5.04);
    const lift=weight*(7*Math.sin(Math.PI*t/3.4)**2+27*short+18*slow);
    const ear=weight*(16*pulse(t,1.72,1.9,2.15)+7*pulse(t,2.17,2.29,2.48));
    const blink=weight*(pulse(t,2.51,2.63,2.79)+pulse(t,5.19,5.3,5.46));
    let art=sniff.dog;
    if(ear||blink){
      const tile=sniff.detail??=surface(),g=tile.getContext('2d');
      g.clearRect(0,0,1920,1080);
      // 耳根固定，耳尖先弹起一次，再小幅回弹。
      g.save();g.transform(1,0,-ear/265,1,ear,0);
      g.drawImage(art,0,0,1920,265,0,0,1920,265);g.restore();
      if(ear){
        // 在耳廓与肩部之间接回原画，牵引带始终固定。
        if(!sniff.shoulder){
          const patch=sniff.shoulder=document.createElement('canvas');
          patch.width=305;patch.height=265;
          const a=patch.getContext('2d');a.drawImage(art,-1615,0);
          const edge=a.createLinearGradient(0,0,82,0);
          edge.addColorStop(0,'transparent');edge.addColorStop(1,'black');
          a.globalCompositeOperation='destination-in';a.fillStyle=edge;a.fillRect(0,0,305,265);
        }
        g.clearRect(1697,0,223,265);
        g.drawImage(sniff.shoulder,1615,0);
      }
      g.drawImage(art,0,265,1920,815,0,265,1920,815);
      blinkSniff(g,blink);
      art=tile;
    }
    // 以靠近下颌的前爪为支点。鼻头保持形状，抬头的幅度沿脸颊减至零。
    const pivot=1180,nose=910,slope=lift/(pivot-nose);
    ctx.drawImage(art,0,0,nose,1080,0,-lift,nose,1080);
    ctx.save();ctx.transform(1,slope,0,1,0,-pivot*slope);
    ctx.drawImage(art,nose,0,pivot-nose,1080,nose,0,pivot-nose,1080);ctx.restore();
    ctx.drawImage(art,pivot,0,1920-pivot,1080,pivot,0,1920-pivot,1080);
    // 两笔轻短的气流线随吸气朝鼻尖收拢。
    for(const start of [.66,1.36,4.43]){
      const u=(t-start)/.45;
      if(u<=0||u>=1)continue;
      ctx.save();ctx.translate(631+34*u,664-lift);
      ctx.globalAlpha*=weight*.82*Math.sin(Math.PI*u);
      ctx.lineCap='round';ctx.lineWidth=4.5;ctx.strokeStyle='#ffe9c9';
      ctx.beginPath();ctx.moveTo(-11,-35);ctx.quadraticCurveTo(12,-34,32,-10);
      ctx.moveTo(-4,17);ctx.quadraticCurveTo(10,10,26,14);ctx.stroke();ctx.restore();
    }
  }
  // 只给头顶的线圈加一点呼吸带动的摆幅，装死的身体贴住地面。
  // 同一体型基准随近景推镜放大，绕原图的背部接地点缩放。
  function alignProne(g,close,push=close?1:0){
    const x=close?833:820,y=close?907:893;
    const scale=closeScale/1.6*between(toadSize.encounter,toadSize.sniff,push);
    g.translate(x,y);
    g.scale(scale,scale);
    g.translate(-x,-y);
  }
  function proneToad(shot,close,p){
    const x=close?1091:999,y=close?755:730;
    const angle=.185*wave(4.7*p)*range(p,0,.16)*(1-range(p,.78,.93));
    if(!angle){ctx.drawImage(shot.rest,0,0);return;}
    if(!shot.spiral){
      const box=close?[1037,680,111,140]:[961,670,86,100];
      const [left,top,w,h]=box;
      const body=surface(),g=body.getContext('2d');g.drawImage(shot.rest,0,0);
      const pixels=g.getImageData(left,top,w,h);
      const spiral=document.createElement('canvas');spiral.width=w;spiral.height=h;
      const ink=spiral.getContext('2d'),part=ink.createImageData(w,h);
      for(let k=0;k<pixels.data.length;k+=4){
        if(pixels.data[k+2]<102)continue;
        part.data.set(pixels.data.subarray(k,k+4),k);
        pixels.data[k+3]=0;
      }
      ink.putImageData(part,0,0);g.putImageData(pixels,left,top);
      shot.spiral={body,spiral,left,top};
    }
    const {body,spiral,left,top}=shot.spiral;
    ctx.drawImage(body,0,0);
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.drawImage(spiral,left-x,top-y+angle*18);ctx.restore();
  }
  function poseCamera(close,zoom,push){
    ctx.translate(820+13*push,834+73*push);
    const scale=close?zoom/1.42:zoom;
    ctx.scale(scale,scale);
    ctx.translate(close?-833:-820,close?-907:-834);
  }
  // 只在静止帧交接原图，移动中不叠印两个头部。
  function holdDrawing(close,opacity){
    if(opacity<=0)return;
    const shot=close?sniff:encounter;
    if(!shot.hold){
      shot.hold=surface();
      const g=shot.hold.getContext('2d');
      g.drawImage(panels.get(close?'1-2':'1-1'),0,0);
      g.drawImage(shot.dog,0,0);
      if(!close)g.drawImage(shot.shoe,0,0);
      alignProne(g,close);
      g.drawImage(shot.rest,0,0);
    }
    ctx.save();ctx.globalAlpha=opacity;ctx.drawImage(shot.hold,0,0);ctx.restore();
  }
  // 以小蛤蟆背部着地点配准两张原画，近景中的角色约为前一张的 1.42 倍。
  function sniffShot(p){
    const start=sniffStart();
    if(p>=start){
      if(!sniff.time){holdDrawing(true,1);return;}
      ctx.drawImage(panels.get('1-2'),0,0);
      curiousDog(range(p,start,start+.03));
      ctx.save();alignProne(ctx,true);ctx.drawImage(sniff.rest,0,0);ctx.restore();
      return;
    }
    if(encounter.staticOnly){
      holdDrawing(false,1);
      holdDrawing(true,range(p,.32,.43));
      return;
    }
    const close=p>=.365;
    const push=range(p,.045,.40);
    const zoom=1+.42*push+.057*pulse(p,.28,.522,.89);
    // 街景先转焦。头部在抬到最高处时切到侧面，视线始终落向小蛤蟆。
    const streetMix=range(p,.337,.395);
    if(streetMix<1){
      ctx.save();poseCamera(false,zoom,push);
      ctx.drawImage(panels.get('1-1'),0,0);ctx.drawImage(encounter.shoe,0,0);ctx.restore();
    }
    if(streetMix>0){
      ctx.save();poseCamera(true,Math.max(1.42,zoom),push);
      ctx.globalAlpha=streetMix;ctx.drawImage(panels.get('1-2'),0,0);ctx.restore();
    }
    ctx.save();poseCamera(close,zoom,push);
    if(close)sniffDog(p);
    else wideLook(p);
    ctx.restore();
    focusChange(pulse(p,.302,.365,.435));
    ctx.save();poseCamera(close,zoom,push);
    alignProne(ctx,close,push);
    proneToad(close?sniff:encounter,close,p);
    ctx.restore();
    holdDrawing(close,close?range(p,.932,.97):1-range(p,0,.018));
  }
  const reach={};
  async function loadReach(){
    const paper=surface(),g=paper.getContext('2d');
    g.fillStyle='#455676';g.fillRect(0,0,1920,1080);
    for(let i=1;i<=scenes['3-1'][0];i++){
      const image=new Image();
      image.src='assets/images/第八幕3-1/未命名作品-'+i+'.png';
      try{await image.decode();}catch{throw new Error('第八幕 3-1 图层加载失败：'+i);}
      if(i<=3)g.drawImage(image,0,0);
      else if(i===4){
        reach.rest=surface();
        const rest=reach.rest.getContext('2d');
        rest.drawImage(paper,0,0);rest.drawImage(image,0,0);
        splitSleeve(image);
      }else reach.toad=image;
    }
    panels.set('3-1',paper);
  }
  function splitSleeve(image){
    // 沿袖口下沿分割，连同手指边缘的水彩投影一起取出。
    const cuff=new Path2D('M 610 0 H 1920 L 1899 9 1853 35 1800 74 1726 128 1715 150 1655 195 1625 205 1566 221 1567 239 1418 433 Q 1370 468 1302 433 L 1258 407 1210 567 1080 797 868 860 650 860 Z');
    reach.arm=surface();
    const arm=reach.arm.getContext('2d');
    arm.clip(cuff);arm.drawImage(image,0,0);
    const legs=reach.legs=surface(),g=legs.getContext('2d');
    // 沿两侧裤缝延续被手腕遮住的纹理。只补袖口抬起后露出的区域。
    g.drawImage(image,0,0);
    const pixels=readPixels(g,1920,1080);
    if(pixels){
      const a=pixels.data;
      for(let y=0;y<462;y++){
        const depth=462-y;
        const left=1295+.185*depth,knee=1478-.105*depth;
        const sy=Math.round(462+depth*.31);
        const edge=1295-(sy-462)*.22,joint=1478+(sy-462)*.36;
        for(let x=Math.floor(left)-5;x<1920;x++){
          const sx=x<knee ? edge+(x-left)*(joint-edge)/(knee-left) : joint+(x-knee)*(1919-joint)/(1919-knee);
          const dest=4*(1920*y+x),src=4*(1920*sy+Math.round(sx));
          const limit=y<222?1935-y*1.5:y<433?1602-(y-222)*.78:1450;
          const weight=1-range(x,limit,limit+73);
          for(let c=0;c<4;c++)a[dest+c]=between(a[dest+c],a[src+c],weight);
        }
      }
      g.putImageData(pixels,0,0);
    }
    g.save();
    g.clip(new Path2D('M 1375 0 L 1285 461 1180 834 460 905 0 905 0 0 Z'));
    g.clearRect(0,0,1920,1080);g.restore();
  }
  function offerHand(p){
    const settle=range(p,.83,.9);
    if(settle<1){
      ctx.drawImage(reach.legs,0,0);
      const lower=1-range(p,.235,.613),extend=1-range(p,.575,.849);
      const hesitate=pulse(p,.52,.599,.69);
      const dx=240*lower+95*extend,dy=-212*lower-37*extend-9*hesitate;
      const open=1-range(p,.432,.798);
      ctx.save();ctx.translate(1300+dx,307+dy);
      ctx.rotate(.145*lower+.045*extend);
      const z=1-.084*lower;
      ctx.scale(z,z);ctx.translate(-1300,-307);
      // 局部横轴沿前臂，腕和指根分别松开，袖口与手掌始终相连。
      ctx.rotate(-Math.PI/4);
      function segment(a,b,slope,offset){
        ctx.save();ctx.transform(1,slope,0,1,0,offset);
        ctx.beginPath();ctx.rect(a,690,b-a+.8,830);ctx.clip();
        ctx.rotate(Math.PI/4);ctx.drawImage(reach.arm,0,0);ctx.restore();
      }
      const wrist=-.142*open+.034*hesitate,curl=-.20*(1-range(p,.53,.827));
      segment(570,1400,0,0);
      segment(255,570,wrist,-570*wrist);
      segment(-170,255,wrist+curl,-570*wrist-255*curl);
      ctx.restore();
    }
    if(settle>0){
      ctx.save();ctx.globalAlpha*=settle;ctx.drawImage(reach.rest,0,0);ctx.restore();
    }
  }
  // 用脸颊上的纸纹画眼皮，睫毛随眼皮落下。
  function blinkReach(b){
    if(b<=0)return;
    function lid(shape,x,y,w,h,base,end,peak,lash){
      ctx.save();ctx.clip(new Path2D(shape));
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,base);
      ctx.quadraticCurveTo(x+w*.5,peak,x+w,end);
      ctx.lineTo(x+w,y);ctx.closePath();ctx.clip();
      ctx.drawImage(reach.toad,364,696,47,41,x,y,w,h);
      ctx.restore();
      ctx.save();ctx.lineCap='round';ctx.strokeStyle='#48200d';ctx.lineWidth=4.8;
      ctx.beginPath();ctx.moveTo(x,base);
      ctx.quadraticCurveTo(x+w*.5,peak,x+w,end);
      if(lash)ctx.quadraticCurveTo(x+w+4,end+1,x+w+8,end-4);
      ctx.stroke();ctx.restore();
    }
    lid('M 415 646 C 415 598 493 588 496 644 C 501 710 409 690 415 646',414,601,83,88,
      644+3*b,645+4*b,between(563,727,b),false);
    lid('M 554 624 C 553 585 596 590 600 636 C 607 694 554 663 554 624',555,593,44,77,
      622+1*b,633+6*b,between(569,703,b),true);
  }
  function reachToad(p,x,y,z){
    const portrait=range(p,.244,.283);
    if(portrait<1){
      const blink=12*range(phase(streetTime/3.64),.74,.84)*(1-range(p,0,.055));
      const breath=.017*wave(streetTime*.73)*(1-range(p,0,.09));
      const turn=range(p,.121,.246),dip=pulse(p,.098,.186,.25);
      const stretch=breath-.067*dip;
      shade(x+9*z,y,154*z,24*z,.45*(1-portrait));
      // 在同一透明画布上加权合成，对齐两眼和脚尖，避免透出街景。
      drawActor(ctx,x,y-140,ink=>{
        ink.translate(0,140);
        ink.save();ink.scale(z*(1-.4*stretch),z*(1+stretch));
        ink.transform(1,0,-.058*turn,1,0,0);ink.translate(0,-84);
        if(turn)shore.drawNight(ink,'road-turn',turn*6/24,1-portrait);
        else shore.drawNight(ink,'street-alert',(52+blink)/64);
        ink.restore();
        if(portrait>0){
          ink.scale(z/1.66,z/1.66);
          ink.globalAlpha=portrait;ink.drawImage(reach.toad,-445,-880);
        }
      });
    }else{
      const recoil=pulse(p,.387,.49,.694),lift=pulse(p,.62,.78,.933);
      const breath=.011*lift-.068*recoil;
      ctx.save();ctx.translate(x,y);ctx.scale(z/1.66,z/1.66);
      ctx.transform(1-.32*breath,0,.045*recoil,1+breath,0,0);
      ctx.translate(-445,-880);
      ctx.drawImage(reach.toad,0,0);
      blinkReach(pulse(p,.451,.475,.51));
      ctx.restore();
    }
  }
  function drawReach(p,still){
    const mix=range(p,.255,.327);
    const push=range(p,.014,.387),relax=range(p,.384,.79);
    const x=between(1030+186*streetZoom,503,push)-58*relax;
    const y=between(542+148*streetZoom,887,push)-7*relax;
    const startScale=streetScale(finish[1]);
    const z=between(startScale*streetZoom,1.83,push)-.17*relax;
    // 两个景别共用脚下的锚点，拉焦时仅替换人物和街景。
    if(mix<1){
      ctx.save();ctx.translate(x,y);ctx.scale(z/startScale,z/startScale);ctx.translate(-1216,-690);
      streetLayers(1,streetTime+p*CONFIG.reachMs/1000,still,false);
      ctx.restore();
    }
    if(mix>0){
      const camera=1+58/445*(1-relax);
      ctx.save();ctx.translate(x,y);ctx.scale(camera,camera);ctx.translate(-445,-880);
      ctx.globalAlpha=mix;
      if(p<.9)ctx.drawImage(panels.get('3-1'),0,0);
      if(x>445*camera){
        ctx.save();ctx.scale(-1,1);
        ctx.drawImage(panels.get('3-1'),0,0,330,1080,-1,0,331,1080);
        ctx.restore();
      }
      offerHand(p);
      ctx.restore();
    }
    focusChange(pulse(p,.219,.285,.363));
    reachToad(p,x,y,z);
  }
  // 8 (3-1 → 3-2)。手腕、接触阴影和小蛤蟆的落脚点共用掌心坐标。
  const takeoff=.225, contact=.377;
  function palmPose(p){
    const open=range(p,.018,.236),catching=pulse(p,contact,.408,.478);
    const raise=range(p,.475,.61),carry=range(p,.61,.73);
    const angle=.31*open-.044*catching+.083*raise+.092*carry;
    const wx=1250+15*open+32*raise+23*carry;
    const wy=300+155*open+18*catching-58*raise-13*carry;
    const c=Math.cos(angle),s=Math.sin(angle);
    return {angle,wx,wy,x:wx-219*c-258*s,y:wy-219*s+258*c,tilt:angle-.485};
  }
  function supportHand(p,palm){
    const {angle,wx,wy}=palm;
    ctx.drawImage(panels.get('3-1'),0,0);
    ctx.drawImage(reach.legs,0,0);
    ctx.save();ctx.translate(wx,wy);ctx.rotate(angle);ctx.translate(-1250,-300);
    ctx.drawImage(reach.cloth,1254,-454);
    ctx.drawImage(reach.arm,0,0);ctx.restore();
    const original=1-range(p,0,.062);
    if(original>0){
      ctx.save();ctx.globalAlpha=original;ctx.drawImage(reach.rest,0,0);ctx.restore();
    }
  }
  function palmFrog(p,palm){
    const air=clamp((p-takeoff)/(contact-takeoff));
    const lift=4*306*air*(1-air);
    const x=between(445,palm.x,air),y=between(880,palm.y,air)-lift;
    const tilt=palm.tilt*range(air,.5,1)-.16*pulse(air,0,.23,.68);
    const z=between(1.66,1.52,air);
    const portrait=1-range(p,.036,.074)+range(p,.552,.598);
    const turn=1-range(p,.071,.151)+range(p,.474,.554);
    // 展腿蹬地、腾空、前掌着地，最后屈膝缓冲。
    const frame=p<takeoff?9*clamp((p-.151)/(takeoff-.151))
      :air<1?9+25*air:34+15*clamp((p-contact)/.098);
    if(air<1)shade(x,y+lift+air*250,226+lift*.31,36+lift*.13,(1-portrait)*.45*(1-range(air,0,.71)));
    if(air>.48){
      ctx.save();ctx.translate(palm.x,palm.y);ctx.rotate(palm.tilt);
      const touch=range(air,.48,1);
      shade(-7,-2,166,35+lift*.15,.54*touch);
      shade(10,8,83,16,.52*touch*touch);shade(-79,5,51,14,.52*range(p,contact,.408));
      shade(99,-5,45,11,.42*range(p,contact,.408));
      ctx.restore();
    }
    const breath=.018*pulse(p,.57,.64,.708);
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(z,z);
    ctx.scale(1-.32*breath,1+breath);
    if(portrait===1){
      ctx.scale(1/1.66,1/1.66);ctx.translate(-445,-880);
      if(air===1){
        ctx.drawImage(reach.perched,255,552);
        blinkReach(pulse(p,.613,.634,.659));
      }
      else ctx.drawImage(reach.toad,0,0);
    }else{
      drawActor(ctx,0,-84,ink=>{
        ink.save();
        ink.translate(0,84);
        ink.transform(1,0,-.058*turn,1,0,0);
        ink.translate(0,-84);
        if(turn)shore.drawNight(ink,'road-turn',Math.round(turn*6)/24,1-portrait);
        else shore.drawRoadLeap(ink,frame/49);
        ink.restore();
        if(portrait){
          ink.translate(0,84);ink.scale(1/1.66,1/1.66);
          ink.globalAlpha=portrait;
          if(air===1)ink.drawImage(reach.perched,-190,-328);
          else ink.drawImage(reach.toad,-445,-880);
        }
      });
    }
    ctx.restore();
  }
  // 给画面边缘的衣领和袖口留出起伏余量，盒子和手指始终按原尺寸绘制。
  const carryPad=18;
  let carryTime=0;
  function carryLayer(){
    const tile=surface();
    tile.height+=2*carryPad;
    const g=tile.getContext('2d');
    g.translate(0,carryPad);
    return tile;
  }
  function extendClothing(tile){
    const g=tile.getContext('2d');
    g.save();
    g.scale(1,-1);
    for(const edge of [0,1080]){
      const start=edge?edge-carryPad:0;
      g.drawImage(tile,0,start+carryPad,1920,carryPad,0,start-2*edge,1920,carryPad);
    }
    g.restore();
  }
  async function loadBox(){
    // 第 10 层内含小蛤蟆和半透明盒壁，换景时只绘制一次。
    const back=surface(),coat=carryLayer(),arms=carryLayer(),g=back.getContext('2d');
    const rest=reach.boxRest=surface(),final=rest.getContext('2d');
    g.fillStyle='#455676';g.fillRect(0,0,1920,1080);
    for(let i=1;i<=scenes['3-2'][0];i++){
      const image=new Image();
      image.src='assets/images/第八幕3-2/未命名作品-'+i+'.png';
      try{await image.decode();}catch{throw new Error('第八幕 3-2 图层加载失败：'+i);}
      if(i<=3)g.drawImage(image,0,0);
      else (i<=7?coat:arms).getContext('2d').drawImage(image,0,0);
      if(i===3)final.drawImage(back,0,0);
      if(i>3)final.drawImage(image,0,0);
    }
    extendClothing(coat);extendClothing(arms);
    panels.set('3-2',back);reach.coat=coat;reach.box=arms;
    // 分离地面阴影，落掌时仅在手上留下贴近脚趾的小投影。
    const cut=document.createElement('canvas');
    cut.width=380;cut.height=360;
    const ink=cut.getContext('2d');ink.drawImage(reach.toad,-255,-552);
    const pix=readPixels(ink,380,360);
    if(pix){
      const a=pix.data;
      for(let i=0;i<a.length;i+=4)a[i+3]*=range(a[i+3],140,224);
      ink.putImageData(pix,0,0);
    }
    reach.perched=cut;
    // 用靠近上边缘的衣料延伸画外部分，翻动手腕时不露出裁切线。
    const cloth=document.createElement('canvas');
    cloth.width=940;cloth.height=455;
    const c=cloth.getContext('2d');
    c.beginPath();c.moveTo(0,455);c.lineTo(334,0);c.lineTo(940,0);c.lineTo(668,455);c.closePath();
    c.clip();c.translate(0,455);c.transform(1,0,-.73,1,0,0);
    const tile=document.createElement('canvas');tile.width=490;tile.height=234;
    const clothInk=tile.getContext('2d');
    for(const i of [1,-1])for(const j of [1,-1]){
      clothInk.setTransform(i,0,0,j,i===1?0:490,j===1?0:234);
      clothInk.drawImage(reach.arm,1420,1,245,117,0,0,245,117);
    }
    c.fillStyle=c.createPattern(tile,'repeat');c.fillRect(0,-455,700,455);
    c.fillStyle='#f4d7b7';c.fillRect(0,-455,5,455);
    reach.cloth=cloth;
  }
  // 两个景别共用眼睛和前脚的定位。先在掌心停留，再跟随手臂往上抬。
  function boxCamera(p){
    const pull=range(p,.783,.984);
    return {x:between(974,1040,pull),y:between(739,780,pull),z:between(1.335,1,pull)};
  }
  function palmShot(p){
    const palm=palmPose(p);
    const zoom=1+.135*range(p,0,.32)+.27*range(p,.389,.61);
    const follow=range(p,.31,.61),match=range(p,.61,.733);
    const box=boxCamera(p);
    const k=between(zoom,box.z*1.241*1.66/1.52,match);
    const tx=between(960+zoom*(-960+76*pulse(p,0,.21,.423)),box.x-palm.x*k,match);
    const ty=between(540+zoom*(-540+112*follow),box.y-palm.y*k,match);
    ctx.save();ctx.translate(tx,ty);ctx.scale(k,k);
    supportHand(p,palm);
    palmFrog(p,palm);
    ctx.restore();
  }
  function rescueShot(p,dt,still){
    if(still || p<=.9)carryTime=0;
    else carryTime+=Math.min(dt,.05);
    if(still && p===1){ctx.drawImage(reach.boxRest,0,0);return;}
    const mix=range(p,.728,.766);
    if(mix<1)palmShot(p);
    if(mix>0){
      const {x,y,z}=boxCamera(p);
      const rise=1-range(p,.765,.927),settle=pulse(p,.874,.916,.961);
      // 落脚快、回升慢。左右步重心稍有不同，双手稍后跟上并缓冲起伏。
      const weight=range(p,.9,1)*range(carryTime,0,.48);
      const stride=carryTime/.64;
      const step=s=>wave(s)+.14*wave(2*s-.16)+.08*wave(s/2);
      const bodyY=10.5*weight*step(stride);
      const boxY=7.5*weight*step(stride-.08)-6*settle;
      // 仅在叠化时先合成整幅近景。镜头停稳后直接分层绘制，街景保持静止。
      const tile=reach.shot??=surface(),g=mix<1?tile.getContext('2d'):ctx;
      ctx.save();ctx.globalAlpha=mix;ctx.translate(x,y);ctx.scale(z,z);
      ctx.translate(-1040,-780);
      g.drawImage(panels.get('3-2'),-37*rise,-74*rise,1920+74*rise,1080+74*rise);
      g.drawImage(reach.coat,-37*rise,bodyY-74*rise-carryPad*(1+74*rise/1080),
        1920+74*rise,reach.coat.height*(1+74*rise/1080));
      g.drawImage(reach.box,0,boxY-carryPad);
      if(mix<1)ctx.drawImage(tile,0,0);
      ctx.restore();
    }
  }
  // 第八幕后半段。保留角色、前景及地面各自的画层，镜头变换只作用于所属景别。
  const part={};
  // 1-3 的原画把脚和路面投影画在同一层。沿鞋底、爪缝裁掉旧影，保留纸边和衣物自身的明暗。
  const streetMasks={
    owner:{
      outline:`M0 0H1920V650H900L881 669Q826 714 749 718L748 730
        Q686 749 620 738L607 660H470L389 730L386 772
        Q321 791 211 782Q185 778 166 718L100 690H0Z`,
    },
    dog:{
      outline:`M0 0H1920V598H1636L1626 678Q1611 721 1557 696
        L1538 652Q1475 635 1453 615L1436 619Q1430 665 1468 678
        Q1517 689 1497 751Q1405 763 1378 744L1332 680L1310 651
        L1299 611Q1260 596 1242 580Q1210 622 1224 655Q1284 663 1265 715
        Q1174 731 1161 703L1128 626Q1089 643 1089 681
        Q1135 714 1111 752Q984 762 981 721L975 610H0Z`,
    }
  };
  async function separate(key,groups){
    const layers=part[key]={};
    for(const [name,first,last=first] of groups){
      const tile=layers[name]=surface(),g=tile.getContext('2d');
      if(name==='back'){g.fillStyle='#28344a';g.fillRect(0,0,1920,1080);}
      for(let i=first;i<=last;i++){
        const img=new Image();
        img.src='assets/images/第八幕'+key+'/未命名作品-'+i+'.png';
        try{await img.decode();}catch{throw new Error('第八幕 '+key+' 缺少第 '+i+' 层');}
        const cut=key==='1-3'&&streetMasks[name];
        if(cut)g.clip(new Path2D(cut.outline));
        g.drawImage(img,0,0,1920,1080);
        img.src='';
      }
    }
    panels.set(key,layers.back);
  }
  function frame(x,y,z,paint){
    ctx.save();ctx.translate(x*(1-z),y*(1-z));ctx.scale(z,z);
    paint();ctx.restore();
  }
  function alpha(a,paint){
    if(a<=0)return;
    ctx.save();ctx.globalAlpha*=a;paint();ctx.restore();
  }
  // 只转场底片，单独绘制锚定的主角。两幅半透明纸景不直接叠色。
  let previousView;
  function blend(a,before,after){
    if(a<=0){before();return;}
    if(a>=1){after();return;}
    before();
    previousView??=surface();
    previousView.getContext('2d').drawImage(canvas,0,0);
    after();
    alpha(1-a,()=>{ctx.resetTransform();ctx.drawImage(previousView,0,0);});
  }
  function poseAt(name,f,x,y,z,base=100,opacity=1,squash=0){
    if(opacity<=0)return;
    alpha(opacity,()=>drawActor(ctx,x,y-100*z,ink=>{
      ink.translate(0,100*z);
      ink.scale(z*(1+.31*squash),z*(1-squash));ink.translate(0,-base);
      shore.drawNight(ink,name,f);
    }));
  }
  function profile(x,y,z,f=0,amount=1){
    shade(x,y,144*z,24*z,.49*amount);
    poseAt('road-turn',f,x,y,z,100,amount);
  }
  // 1-3 镜头拉开时收住最后一步。各关节沿原画的剪纸边缘拆开，地影留在路面。
  function preparePause(){
    const art=part['1-3'],{owner,dog}=art,g=art.back.getContext('2d');
    shade(486,767,448,61,.105,g);
    shade(283,784,164,24,.42,g);
    shade(683,742,119,21,.37,g);
    shade(1299,745,402,62,.185,g);
    shade(1054,752,101,19,.35,g);
    shade(1215,724,79,17,.23,g);
    shade(1438,753,104,20,.36,g);

    // 裁去各分件自带的外投影，防止转动时露出矩形边缘。
    for(const src of [dog,owner]){
      const ink=src.getContext('2d'),pix=readPixels(ink,1920,1080);
      if(pix){
        const d=pix.data;
        for(let i=3;i<d.length;i+=4)d[i]*=range(d[i],120,204);
        ink.putImageData(pix,0,0);
      }else{
        ink.save();ink.globalCompositeOperation='destination-in';
        ink.drawImage(src,0,0);ink.drawImage(src,0,0);ink.restore();
      }
    }
    function detach(src,x,y,w,h,shape){
      const piece=document.createElement('canvas');piece.width=w;piece.height=h;
      const outline=new Path2D(shape),a=piece.getContext('2d');
      a.translate(-x,-y);a.save();a.clip(outline);a.drawImage(src,0,0);a.restore();
      const b=src.getContext('2d');b.save();b.globalCompositeOperation='destination-out';
      b.fill(outline);b.lineWidth=1;b.stroke(outline);b.restore();
      return {piece,x,y};
    }
    function lining(layer,shape,sx,sy,sw,sh,x,y,w,h){
      const a=layer.piece.getContext('2d');
      a.save();a.globalCompositeOperation='destination-over';a.clip(new Path2D(shape));
      a.drawImage(layer.piece,sx-layer.x,sy-layer.y,sw,sh,x,y,w,h);a.restore();
    }
    art.arm=detach(owner,529,0,450,300,'M552 0Q595 98 655 154 Q647 192 701 217 Q728 233 751 214L786 284L961 296V0Z');
    art.shoe=detach(owner,590,530,305,227,'M600 639L630 626 Q689 611 731 585L760 583H900V765H590Z');
    // 鞋尖落下时沿脚踝的斜边镜像接续皮肤纹理。
    const ankle=art.shoe.piece.getContext('2d');
    ankle.save();ankle.globalCompositeOperation='destination-over';
    ankle.clip(new Path2D('M629 645L602 573L702 542L740 611Z'));
    ankle.translate(678,611);ankle.rotate(-.36);ankle.scale(1,-1);ankle.rotate(.36);
    ankle.drawImage(art.shoe.piece,590-678,530-607);ankle.restore();
    art.head=detach(dog,1330,120,433,455,'M1414 347L1405 372Q1380 389 1386 425 Q1349 471 1366 501L1430 533Q1465 545 1536 527 L1760 556V120H1414Z');
    art.tail=detach(dog,955,146,270,282,'M955 146H1225V261L1122 315L1115 347L1068 409L955 408Z');
    art.paw=detach(dog,1435,530,220,198,'M1450 613Q1493 597 1537 557L1650 562V722H1528L1512 660Z');
    lining(art.paw,'M1454 616L1444 567L1496 532L1559 574L1490 640Z',1513,590,53,29,1440,530,123,114);
    art.lead=detach(dog,675,145,380,382,'M675 145H935L1041 431V513H675Z');
    // 给袖子、尾根和颈部后面补上被原画遮住的布料和毛色。
    function behind(src,shape,sx,sy,sw,sh,x,y,w,h,dark=false){
      const a=src.getContext('2d');a.save();a.globalCompositeOperation='destination-over';
      if(dark)a.filter='brightness(77%)';
      a.clip(new Path2D(shape));a.drawImage(src,sx,sy,sw,sh,x,y,w,h);a.restore();
    }
    behind(owner,'M525 0H762L735 134L735 248L640 238L618 150Z',411,76,128,111,519,0,246,255);
    behind(dog,'M1364 416L1428 358L1541 431Q1555 519 1511 566L1453 580L1358 490Z',1198,529,121,40,1342,443,220,119,true);
    behind(dog,'M1048 389Q1075 358 1102 364L1125 376L1074 410Z',1132,343,67,70,1024,356,116,73);
  }

  function pivotPiece({piece,x,y},px,py,angle,dx=0,dy=0){
    ctx.save();ctx.translate(px+dx,py+dy);ctx.rotate(angle);
    ctx.drawImage(piece,x-px,y-py);ctx.restore();
  }
  function glance(head,blink){
    const {piece,x,y}=head;
    ctx.save();ctx.shadowColor="rgba(61,32,19,.34)";ctx.shadowBlur=9;ctx.shadowOffsetY=5;
    ctx.drawImage(piece,x,y);ctx.restore();
    if(!blink)return;
    for(const [cx,cy,w,h] of [[1434,385,34,54],[1545,433,42,57]]){
      ctx.save();ctx.translate(cx,cy);ctx.rotate(.44);
      ctx.beginPath();ctx.ellipse(0,0,w*.65,h*.61,0,0,2*Math.PI);ctx.clip();
      ctx.rotate(-.44);
      ctx.drawImage(piece,1469-x,356-y,42,70,-34,-35,68,70);
      if(blink<.9){
        ctx.rotate(.44);ctx.scale(1,1-blink);ctx.rotate(-.44);
        ctx.drawImage(piece,cx-x-32,cy-y-34,64,68,-32,-34,64,68);
      }else{
        ctx.rotate(.44);ctx.strokeStyle='#35231e';ctx.lineWidth=5;ctx.lineCap='round';
        ctx.beginPath();ctx.moveTo(-w*.43,0);ctx.quadraticCurveTo(0,9,w*.43,-1);ctx.stroke();
      }
      ctx.restore();
    }
  }
  // 绳子在手腕处随袖口抬起，靠近背带的末端保持固定。
  function drawLead({piece,x,y},lift,sag){
    const bend=[[675,-lift],[803,-lift],[912,-lift*.56+sag],[983,-lift*.18+sag*.44],[1041,0]];
    for(let i=1;i<bend.length;i++){
      const [a,u]=bend[i-1],[b,v]=bend[i],slope=(v-u)/(b-a);
      ctx.save();ctx.transform(1,slope,0,1,0,u-a*slope);
      ctx.drawImage(piece,a-x,0,b-a+1,piece.height,a,y,b-a+1,piece.height);ctx.restore();
    }
  }
  let pauseTime=0;
  function roadside(p){
    const art=part['1-3'];
    const foot=range(p,.285,.43),land=range(p,.353,.498);
    const stop=pulse(p,.294,.45,.58);
    const cue=pulse(p,.415,.565,.83),look=pulse(p,.526,.69,.963);
    // 等待翻页时留出观察的停顿。动作各自错开，脚掌不重复踏步。
    const t=pauseTime;
    const idle=range(p,.83,1);
    const breath=idle*Math.sin(t*Math.PI/3.6)**2;
    const signal=idle*pulse(t,3.36,4.02,5.02);
    const lean=10*stop-4*cue+4*breath-5*signal;
    const wrist=cue+.5*signal;
    const wag=q=>Math.sin(q*2*Math.PI)*Math.sin(q*Math.PI/2)**2;
    const tail=-.13*land+.16*wag(2*range(p,.377,.83))+
      idle*(.143*wag(2*range(t,.52,2.41))+.11*wag(2*range(t,4.33,6.38)));
    const tilt=-.128*look+.047*stop-.038*breath+idle*(.066*pulse(t,1,1.58,2.62)-.11*pulse(t,3.87,4.53,5.92));
    const blink=pulse(p,.459,.487,.521)+idle*(pulse(t,2.66,2.77,2.92)+pulse(t,5.95,6.07,6.2));
    ctx.drawImage(art.back,0,0);
    shade(804,737,111,23,.16+.17*foot);
    shade(1587-22*land,726,68,21,.13+.19*land);
    pivotPiece(art.paw,1480,582,.196*land);
    pivotPiece(art.tail,1084,381,tail);
    ctx.drawImage(art.dog,0,0);
    drawLead(art.lead,27*wrist+lean*.62,5*stop+2*breath);
    ctx.save();ctx.translate(1436,467+7*stop-4*breath-7*look);
    ctx.rotate(tilt);ctx.translate(-1436,-467);glance(art.head,blink);ctx.restore();
    pivotPiece(art.shoe,645,738,.178*foot);
    ctx.save();ctx.transform(1,0,-lean/518,1,lean,0);
    ctx.drawImage(art.owner,0,0,980,518,0,0,980,518);
    pivotPiece(art.arm,626,0,.065*wrist,0,-35*wrist-2*breath);
    ctx.restore();
    ctx.drawImage(art.owner,0,518,980,300,0,518,980,300);
    ctx.drawImage(art.leaves,0,0);
  }
  function streetHold(p){
    const art=part['1-3'],mix=range(p,.206,.313);
    const pull=range(p,.08,.46);
    const z=1+.065*pulse(p,.01,.182,.29);
    blend(mix,()=>{
      ctx.drawImage(panels.get('1-2'),0,0);
      curiousDog(1-range(p,0,settleSniff));
    },()=>roadside(p));
    focusChange(.86*pulse(p,.175,.258,.341));
    // 小蛤蟆独立保留原有近远景动作，以肚皮为配准点。
    const nearScale=closeScale/1.6*toadSize.sniff;
    const scale=between(1.72*z*nearScale,1+.42*(1-pull),mix);
    ctx.save();ctx.translate(between(833,832,mix),between(907-28*nearScale,949,mix));
    ctx.scale(scale,scale);
    if(mix<.5){
      ctx.scale(1/1.72,1/1.72);ctx.rotate(-.28*mix);
      ctx.drawImage(sniff.rest,-833,-879);
    }else{
      ctx.rotate(.28*(1-mix));ctx.drawImage(art.frog,-832,-949);
    }
    ctx.restore();
  }
  function sideRest(key,x,y,z,opacity=1){
    const s=z*1254/670;
    alpha(opacity,()=>{shade(x,y,.59*z,.09*z,.53);ctx.drawImage(panels.get(key),x-s/2,y-s*988/1254,s,s);});
  }
  function walking(x,y,z,k,down=1,amount=1){
    const f=down<1?down*16:16+48*phase(k);
    shade(x,y,150*z,23*z,.52*amount);
    poseAt('night-gait',f/80,x,y,z,100-18*down,amount);
  }
  // 镜头穿过岸边的长叶。采用池塘原画的前景作遮挡，叶尖先入镜，叶根保持在画幅下方。
  function reeds(p){
    if(p<=0||p>=1)return;
    const leaf=panels.get('pond').find(l=>l.last===19);
    ctx.save();ctx.translate(2130-4210*p,1995);ctx.rotate(-.19+.24*p);
    ctx.scale(1.83,1.84);ctx.drawImage(leaf.tile,0,-leaf.tile.height);ctx.restore();
  }
  function findWater(key,p,time,still){
    const art=part['1-3'];
    const roll=range(p,.073,.307),down=range(p,.315,.422);
    const track=range(p,.31,.856),mix=range(p,.509,.68);
    const pace=clamp((p-.41)/.54)*4;
    const zoom=1+.47*range(p,.07,.49);
    const pan=544*range(p,.32,.718);
    const center=832;
    const pull=range(p,.62,.975);
    const bankZoom=1+.99*(1-pull);
    const sx=832,sy=1006;
    blend(mix,()=>frame(center,1050,zoom,()=>{
      ctx.translate(-pan/zoom,0);
      roadside(1);
    }),
      ()=>frame(0,790,bankZoom,()=>drawPond(time,still,true)));
    const finalPose=range(p,.935,.974);
    const streetX=sx-pan+pace*87*zoom;
    const x=between(streetX,(275-(4-pace)*58)*bankZoom,mix);
    const y=between(sy+(sy-1050)*(zoom-1)-65*track,790-32*bankZoom,mix);
    const z=between(.86*zoom,bankZoom,mix);
    if(p<.32){
      const turn=range(p,.256,.318);
      const change=range(p,.042,.118);
      if(change<1)alpha(1-range(change,.43,1),()=>frame(center,1050,zoom,()=>ctx.drawImage(art.frog,-pan/zoom,0)));
      if(change>0){
        const k=1-roll;
        shade(x,y,149*z,22*z,.54*change);
        alpha(range(change,0,.55),()=>drawActor(ctx,x,y-142*z,ink=>{
          ink.translate(0,142*z);ink.scale(z,z);
          if(turn<1){
            ink.save();ink.scale(.625,.625);ink.translate(0,-176);
            ink.rotate(-.23*range(k,.46,1));shore.drawNight(ink,'street-roll',k,1-turn);ink.restore();
          }
          if(turn){ink.translate(0,-100);shore.drawNight(ink,'road-turn',(1-turn)*8/24,turn);}
        }));
      }
    }else{
      walking(x,y,z,pace,down,1-range(finalPose,.46,1));
      sideRest(key,x,y,200*z,range(finalPose,0,.55));
    }
    reeds(clamp((p-.443)/.286));
  }
  function pondRest(){
    const last=panels.get('pond').at(-1);
    ctx.drawImage(last.tile,last.x,last.y);
  }
  function onRock(x,y,z,turn){
    const sit=range(turn,.48,.91);
    profile(x,y,z,.31*range(turn,0,.7),1-range(sit,.45,1));
    if(sit>0)alpha(range(sit,0,.51),()=>{
      ctx.translate(x,y);ctx.scale(z,z);ctx.translate(-444,-699);pondRest();
    });
  }
  function climb(key,p,time,still){
    const escapeRoute=key==='2-3';
    const push=escapeRoute?(bankScale-1)*(1-range(p,.09,.977)):.075*pulse(p,0,.39,1);
    frame(escapeRoute?0:387,escapeRoute?790:720,1+push,()=>{
      drawPond(time,still,true);
      const k=2*clamp((p-.08)/.52),d=k/2;
      const x=275+169*d,y=758-59*d;
      if(escapeRoute && p<=.6){
        walking(x,y,between(bankToadScale,1,range(p,.08,.6)),k);
        return;
      }
      const start=range(p,.025,.077),rise=range(p,.6,.757);
      if(start<1)sideRest(key,x,y,200,1-range(start,.45,1));
      if(p<.757){
        shade(x,y,137,22,.5*start);
        const f=rise?64+16*rise:16+48*phase(k);
        poseAt('night-gait',f/80,x,y,1,82+18*rise,range(start,0,.52));
      }else onRock(x,y,1,range(p,.757,.966));
    });
  }
  // 放归。以透明盒的下沿作轴，先落稳，爪子才迈出盒口。
  function release(p,dt,still){
    const a=part['3-3'],mix=range(p,.299,.374),lean=range(p,.04,.415);
    const lower=1-range(p,.325,.561),yieldBack=range(p,.648,.948);
    const settle=pulse(p,.528,.568,.645);
    const zoom=1+.54*(1-range(p,.348,.942));
    blend(mix,()=>frame(1020,612,1+.22*lean,()=>{
      ctx.translate(0,63*lean);
      rescueShot(1,dt,still);
    }),()=>frame(174,674,zoom,()=>{
      ctx.drawImage(a.back,0,0);
      // 盒壁保留原本的透明度。小蛤蟆先在盒内蹲下，跨过下沿后才移到盒前。
      const k=clamp((p-.531)/.342)*2;
      const x=736+138*k/2,y=706+64*k/2+4*settle-67*lower;
      const emerge=range(p,.534,.61),out=range(p,.847,.90);
      const step=()=>walking(x,y,1.09,k,range(p,.36,.531),1);
      if(emerge<1)step();
      ctx.save();ctx.translate(-49*yieldBack,5*settle-67*lower-13*yieldBack);
      ctx.rotate(-.023*lower);ctx.drawImage(a.carrier,0,0);ctx.restore();
      if(out<1)alpha((.37+.63*emerge)*(1-range(out,.48,1)),step);
      alpha(range(out,0,.53),()=>ctx.drawImage(a.frog,0,0));
      ctx.drawImage(a.front,0,0);
    }));
    focusChange(.92*pulse(p,.252,.333,.412));
  }
  function leapHome(p,time,still){
    const a=part['3-3'];
    const up=range(p,.02,.084),travel=clamp((p-.31)/.27),pull=range(p,.54,.972);
    const turn=range(p,.719,.939),mix=range(p,.347,.543);
    const zoom=1+.29*range(p,0,.362);
    const landZoom=1+1.58*(1-pull);
    blend(mix,()=>frame(874,770,zoom,()=>{
      ctx.drawImage(a.back,0,0);ctx.drawImage(a.carrier,-49,-13);ctx.drawImage(a.front,0,0);
    }),()=>frame(0,699,landZoom,()=>drawPond(time,still,true)));
    focusChange(.53*pulse(p,.315,.433,.571));
    if(up<1)alpha(1-range(up,.48,1),()=>frame(874,770,zoom,()=>ctx.drawImage(a.frog,0,0)));
    const x=between(874,444*landZoom,travel),y=between(770,699,travel);
    const z=between(1.13*zoom,landZoom,travel);
    if(p<.719){
      const f=p<.31?9*range(p,.185,.31):p<.58?9+28*travel:37+12*range(p,.58,.719);
      const lift=4*travel*(1-travel);
      shade(x,y,141*z,23*z,.51*up*(1-.81*lift));
      const rise=range(p,.05,.195);
      if(rise<1)poseAt('night-gait',(64+16*rise)/80,x,y,z,82+18*rise,range(up,0,.52));
      else poseAt('road-leap',f/49,x,y-208*lift,z);
    }else onRock(x,y,z,turn);
  }
  // 2-1 的轨迹稿不入画。手、鞋、石头和伏地的小蛤蟆分别保留，石头最后绘制。
  async function loadThrow(){
    await separate('2-1',[['back',1,9],['frog',10],['legs',11],['point',12],
      ['stone',14],['hand',15],['left',16],['right',17]]);
    const a=part['2-1'];
    stone=document.createElement('canvas');stone.width=stone.height=144;
    stone.getContext('2d').drawImage(a.stone,1194,335,144,144,0,0,144,144);
    delete a.stone;
    const g=a.back.getContext('2d');g.drawImage(a.legs,0,0);delete a.legs;
  }
  // 2-1 左边只指向，右边蓄力、投出、收手。前景鞋遮住原画中未画完的远腿。
  const releaseAt=.50,impactAt=1.10,throwDuration=2.38;
  function throwingWrist(t){
    const pull=pulse(t,0,.245,.60),cast=pulse(t,.255,.615,1.03);
    const withdraw=range(t,.80,1.68);
    const x=1790+69*pull-84*cast+226*withdraw;
    const y=-26-43*pull+11*cast-418*withdraw;
    const angle=.084*pull-.185*cast+.108*withdraw;
    const c=Math.cos(angle),s=Math.sin(angle);
    // 第15层手掌和石心共用腕部坐标。松手后冻结离手位置。
    return {x,y,angle,sx:x-272*c-179*s,sy:y-272*s+179*c};
  }
  function throwPlate(t){
    const a=part['2-1'],w=throwingWrist(t);
    ctx.drawImage(a.back,0,0);
    const point=range(t,1.15,2.00);
    ctx.drawImage(a.point,-144*point,-24-403*point);
    ctx.save();ctx.translate(w.x,w.y);ctx.rotate(w.angle);
    ctx.drawImage(a.hand,-1700,0);ctx.restore();
    ctx.drawImage(a.left,0,0);
    ctx.drawImage(a.right,0,0);
  }
  const recoilAt=impactAt+.115;
  const impactRecoil=t=>pulse(t,impactAt,recoilAt,1.72);
  function throwStone(t){
    if(t>=1.98)return;
    const wrist=throwingWrist(Math.min(t,releaseAt));
    const fall=clamp((t-releaseAt)/(impactAt-releaseAt)),b=clamp((t-recoilAt)/.76);
    // 背部原画坐标 (1020,670)，石头旋转后的下缘距中心约 68 像素。
    // 接触后随背部下压，再向左弹开。
    const press=range(t,impactAt,recoilAt);
    const x=between(wrist.sx,1060-40*crouchScale,fall)-18*press-367*b;
    const hitY=874-204*crouchScale*(1-.156*press)-58;
    const y=between(wrist.sy,hitY,fall)-420*fall*(1-fall)
      +(1260-hitY)*b-1190*b*(1-b);
    const floor=874+397*b;
    shade(x,floor+18,91,18,.46*range(t,.71,impactAt)/(1+Math.max(0,floor-y)*.016));
    ctx.save();ctx.translate(x,y);ctx.rotate(wrist.angle-3.84*fall-3.85*b);
    ctx.scale(1+.31*b,1+.31*b);ctx.shadowBlur=10;ctx.shadowOffsetY=6;
    ctx.shadowColor='rgba(45,23,26,.48)';ctx.drawImage(stone,-72,-72);ctx.restore();
  }
  function frightened(t,amount=1){
    const recoil=impactRecoil(t),shiver=wave(7*t)*pulse(t,.69,1.16,1.95);
    alpha(amount,()=>{
      ctx.translate(1060-17*recoil+3*shiver,874);
      ctx.scale(crouchScale*(1+.043*recoil),crouchScale*(1-.156*recoil));
      ctx.drawImage(part['2-1'].frog,-1060,-874);
    });
  }
  function drawThrow(t){
    throwPlate(t);frightened(t);throwStone(t);
  }
  function alarm(p,still){
    const mix=range(p,.374,.461);
    blend(mix,()=>frame(1700,220,1+.38*range(p,0,.49),()=>street(1,streetTime,still)),
      ()=>frame(1060,874,1+.23*(1-range(p,.409,.857)),()=>drawThrow(0)));
    focusChange(.83*pulse(p,.231,.422,.656));
  }
  function pavement(){
    const back=part['2-2'].back;
    ctx.drawImage(back,0,0);
    ctx.save();ctx.translate(3834,0);ctx.scale(-1,1);ctx.drawImage(back,0,0);ctx.restore();
  }
  // 沿裤缝分开重叠的两条腿。只处理一次，保留原画里的鞋面和袜子。
  function prepareStance(){
    const art=part['2-2'];
    function leg(source,l,r,h,path){
      const tile=document.createElement('canvas');
      tile.width=r-l;tile.height=h;
      const g=tile.getContext('2d');
      g.translate(-l,0);
      if(path)g.clip(new Path2D(path));
      g.drawImage(source,0,0);
      // 去掉随鞋移动的旧投影，落地阴影单独绘制。
      g.globalCompositeOperation='destination-in';
      for(let i=0;i<4;i++)g.drawImage(source,0,0);
      return {tile,l};
    }
    const seam='M553 0 Q572 100 621 273 L646 398 668 463 703 775';
    art.support=leg(art.far,310,705,750,seam+' H310 V0Z');
    art.raised=leg(art.far,535,1190,775,seam+' H1190 V0Z');
    art.near=leg(art.front,0,575,870);
    art.right=leg(art.front,1140,1555,680);
    art.edge=leg(art.front,1555,1920,705);
    delete art.far;delete art.front;
  }
  function crowdStance(t,time,still,front){
    const art=part['2-2'];
    const sec=still?0:time/1000;
    const weight=still?0:range(t,2.52,3.39);
    const rock=(period,offset)=>weight*pulse((sec+offset)%period,0,.43,1.22);
    function pivot(piece,x,y,angle,cx,w,contact){
      const {tile,l}=piece;
      shade(cx,y+6,w,23,.23+.32*contact);
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-x,-y);
      // 在画面上边缘外延续裤腿，转动时不露出截断线。
      ctx.save();
      if(piece===art.raised)ctx.transform(1,0,.60,1,0,0);
      ctx.drawImage(tile,0,0,tile.width,10,l,-84,tile.width,85);
      ctx.restore();
      if(l===0)ctx.drawImage(tile,0,0,3,tile.height,-39,0,40,tile.height);
      ctx.drawImage(tile,l,0);ctx.restore();
    }
    if(!front){
      const drop=weight*(1-.38*rock(4.9,.26));
      pivot(art.support,486,682,-.026*drop,506,160,1);
      pivot(art.raised,875,729,.32*drop,936,203,drop);
    }else{
      const left=rock(5.4,2.25),right=rock(4.3,1.25);
      pivot(art.near,341,820,.067*left,185,229,1-left);
      pivot(art.edge,1730,641,0,1850,155,1);
      pivot(art.right,1230,630,-.083*right,1340,183,1-right);
    }
  }
  // 以脚掌为支点呼吸。眨眼时从同一张原画取皮肤纹理覆盖眼睛。
  function restingToad(time,still){
    const sec=time/1000;
    const breath=still?0:.5-.5*Math.cos(sec*3.1+.28*Math.sin(sec*1.6));
    const blink=still?0:pulse(sec%4.7,1.58,1.69,1.86);
    const frog=part['2-2'].frog;
    ctx.save();
    ctx.translate(1478,918);
    ctx.scale(1-.009*breath,1+.026*breath);
    ctx.translate(-1478,-918);
    ctx.drawImage(frog,0,0);
    if(blink>0){
      ctx.translate(1200,620);
      ctx.beginPath();
      ctx.moveTo(326,100);ctx.quadraticCurveTo(343,104,354,85);
      ctx.bezierCurveTo(374,60,421,74,417,115);
      ctx.bezierCurveTo(411,165,343,164,342,110);ctx.closePath();
      ctx.clip();
      for(const sign of [1,-1]){
        const lid=112-sign*46*(1-blink);
        const edge=sign===1?60:156;
        ctx.save();
        ctx.beginPath();ctx.moveTo(325,lid);
        ctx.quadraticCurveTo(372,lid+20*blink,421,lid-6*blink);
        ctx.lineTo(421,edge);ctx.lineTo(325,edge);ctx.closePath();
        ctx.clip();
        ctx.drawImage(frog,1440,751,90,90,325,60,98,96);
        ctx.strokeStyle='#583017';ctx.lineWidth=4;ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  // 路面特写与下一段跟拍共享同一个落脚点和倍率。
  const streetClose={x:850,y:835,zoom:2.24};
  function afterThrow(p,time,still){
    const t=p*6.85,fade=range(t,2.0,2.75),walk=range(t,5.30,6.76);
    const x=1060+418*walk,y=874+44*walk;
    const push=range(t,1.78,3.98);
    const zoom=between(1,streetClose.zoom,push);
    const screenX=between(x,960,push)+(streetClose.x-960)*range(t,4.52,6.76);
    const screenY=between(y,streetClose.y,push);
    const people=1-range(push,.23,.90);
    ctx.save();ctx.translate(screenX,screenY);ctx.scale(zoom,zoom);ctx.translate(-x,-y);
    blend(fade,()=>throwPlate(Math.min(t,2)),()=>{
      pavement();
      alpha(people,()=>crowdStance(t,time,still,false));
    });
    // 用四分之三侧的伏姿衔接抬头、转向和第一步，脚底一直贴着地面。
    const up=range(t,4.61,5.14),change=range(t,4.59,4.73);
    if(change<1){
      // 受惊后短促发抖，再逐渐平静，抬头前回到原来的伏姿。
      const tremor=still?0:wave(6*t)*pulse(t,2.63,2.88,3.38);
      const breath=still?0:.04*pulse(t,2.76,3.13,3.56)+.055*pulse(t,3.62,4.04,4.56);
      ctx.save();ctx.translate(x,y);
      ctx.transform(1-.35*breath,0,.026*tremor,1+breath,0,0);
      ctx.translate(-x,-y);
      frightened(t,1-range(change,.25,1));
      ctx.restore();
    }
    if(change){
      const original=range(t,6.69,6.82),scale=1.50-.12*up+.13*walk;
      const lower=range(t,5.14,5.30);
      const f=lower<1?16*lower:16+48*phase(3*walk);
      const opacity=range(change,0,.64)*(1-range(original,.47,1));
      shade(x,y,149*scale,21*scale,.51*opacity);
      if(up<1){
        poseAt('road-turn',7*(1-range(t,4.78,5.14))/24,x,y,scale,100,opacity,.43*(1-up));
      }else poseAt('night-gait',f/80,x,y,scale,100-18*lower,opacity);
      alpha(range(original,0,.54),()=>restingToad(time,still));
    }
    throwStone(t);
    alpha(fade*people,()=>crowdStance(t,time,still,true));
    ctx.restore();
  }
  // 镜头追上小蛤蟆，经近处芦叶转入池岸。前后画面共用同一只爬行角色。
  // 上岸、停留和起步共用同一个爬行周期的落脚帧。角色缩放以脚底为锚点。
  const bankScale=1.42,bankToadScale=.72;
  function escapeBank(time,still){
    frame(0,790,bankScale,()=>{
      drawPond(time,still,true);walking(275,758,bankToadScale,0);
    });
  }
  function seekPond(p,time,still){
    const step=5*range(p,.026,.935),drift=range(p,.085,.648),mix=range(p,.54,.676);
    const pull=range(p,0,.54);
    const near=between(streetClose.zoom,1.11,pull);
    const away=bankScale+.53*(1-range(p,.61,.989));
    const left=streetClose.x+107*step-(streetClose.x+17)*drift;
    const top=between(streetClose.y,918,pull);
    blend(mix,()=>{
      ctx.save();ctx.translate(left,top);ctx.scale(near,near);
      ctx.translate(-1478-107*step,-918);pavement();
      ctx.restore();
    },()=>frame(0,790,away,()=>drawPond(time,still,true)));
    const x=between(left,(275-78*(5-step))*away,mix),y=between(top,790-32*away,mix);
    const size=between(1.51*near,away*bankToadScale,mix);
    const start=range(p,.013,.052);
    if(start<1)alpha(1-range(start,.44,1),()=>{
      ctx.translate(left,top);ctx.scale(near,near);ctx.translate(-1478,-918);
      restingToad(time,still);
    });
    // 在场景画布上放大已合成的步态，避免超过角色缓冲画布的边界。
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    walking(0,0,1,step,1,range(start,0,.56));
    ctx.restore();
    reeds(clamp((p-.427)/.365));
  }
  function escapeStory(pos){
    if(pos<3)return '人群里，有人拿起了一块石头。';
    if(pos===3)return '一块石头对准了小蛤蟆。';
    if(pos<3+impactAt/6.85)return '右边的手一扬，石头飞了过来。';
    if(pos<3.33)return '石头砸在小蛤蟆的背上，又弹了开去。小蛤蟆趴在地上一动不动。';
    if(pos<3.68)return '小蛤蟆伏在地上，等了一会儿。';
    if(pos<4)return '小蛤蟆慢慢抬起头，试着爬出人群。';
    if(pos<4.61)return '小蛤蟆侥幸逃过一劫。它还得继续找家。';
    if(pos<5)return '穿过草丛，它听见了水声。';
    if(pos<5.6)return '它爬上岸边的石头，朝水面望去。';
    return '小蛤蟆找到了新的家。';
  }
  const links={
    'street/2-1':[2090,(p,t,s)=>alarm(p,s),'人群里飞来一块石头。'],
    '2-1/2-2':[6850,afterThrow,'小蛤蟆在人群中试着抬起头。'],
    '1-2/1-3':[4230,streetHold,'主人牵着小狗，小蛤蟆躺在地上一动不动。'],
    '1-3/1-4':[4340,(p,t,s)=>findWater('1-4',p,t,s),'小蛤蟆翻过身，钻进了草丛。'],
    '2-2/2-3':[4110,seekPond,'小蛤蟆沿着草丛，朝水边爬去。'],
    '1-4/pond':[2280,(p,t,s)=>climb('1-4',p,t,s),'它爬上岸边的石头，望向水面。'],
    '2-3/pond':[3120,(p,t,s)=>climb('2-3',p,t,s),'它爬上岸边的石头，望向水面。'],
    '3-2/3-3':[3750,(p,t,s,dt)=>release(p,dt,s),'盒子轻轻落地，小蛤蟆探出了头。'],
    '3-3/pond':[2900,leapHome,'小蛤蟆纵身跳上岸边的石头。']
  };
  function linkAt(n){
    return links[(n===2?'street':keyAt(n))+'/'+keyAt(n+1)];
  }

  async function preload(streetOnly=false){
    try{
      if(!sniffPreview && !palmPreview && !escapePreview)await loadStreet();
      const all=!streetOnly;
      if(all||handPreview){
        await loadReach();await loadBox();
        await separate('3-3',[['back',1,12],['carrier',13],['frog',14],['front',15,18]]);
      }
      if(all||!handPreview&&!escapePreview){
        await loadEncounter();await loadSniff();
        await separate('1-3',[['back',1,6],['leaves',7],['dog',8],['owner',9],['frog',10]]);
        preparePause();
        await loadArrival('1-4');
      }
      if(all||escapePreview){
        await separate('2-2',[['back',1,2],['far',3],['frog',4],['front',5,6]]);
        prepareStance();await loadThrow();
      }
      await loadPond();
    }catch(e){if(streetOnly)throw e;error=e.message;console.error(e);}
  }
  // 0 过街结束，1 人群入口，2 走到分岔处，3 起为所选分支的画面。
  function beginStreet(){
    position=goal=boxPreview?4:previewStart();
    path=handPreview?[...rescue]:escapePreview?[...escape]:[...dogRoute];
  }
  function previewStart(){return sniffPreview||palmPreview||escapePreview?3:1;}
  function reset(){position=goal=streetTime=stanceTime=carryTime=0;path=[];}
  // 供旧版 app.js 的返回操作调用。三条路线都能抵达池塘。
  function retryDeath(){return false;}
  function advance(delta){
    const forward=delta>0;
    if(encounterPreview && position===1 && !forward){goal=1;return;}
    if(position<1 || (position===1 && !forward)){
      goal=forward?1:0;
    }else if(streetPreview){
      if(position>=2){
        if(forward && !path.length)path=[...dogRoute];
        goal=forward?Math.min(2+path.length,Math.floor(position)+1)
                    :Math.max(previewStart(),Math.ceil(position)-1);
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
  function shade(x,y,w,h,opacity,ink=ctx){
    ink.save();ink.translate(x,y);ink.scale(w,h);
    const g=ink.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,'rgba(24,17,30,'+opacity+')');
    g.addColorStop(1,'rgba(26,19,33,0)');
    ink.fillStyle=g;ink.fillRect(-1,-1,2,2);ink.restore();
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
  const entrance={x:532,y:780,z:toadScale};
  const streetZoom=1.083;
  const streetScale=y=>entrance.z*(y-horizon)/(entrance.y-horizon);
  // 短跳前后各有独立的支撑帧。滚轮只能停在支撑帧，不能把角色停在半空。
  const stops=[0,.19,.33,.59,.700625,.774375,1];
  function steps(p,a,b,count,from,to,t,still){
    const u=clamp((p-a)/(b-a))*(count+1);
    const k=Math.max(0,Math.min(count,u-.5));
    const ratio=(to[1]-horizon)/(from[1]-horizon);
    const d=(1-Math.pow(ratio,k/count))/(1-ratio);
    const x=from[0]+(to[0]-from[0])*d,y=from[1]+(to[1]-from[1])*d;
    crawl(x,y,streetScale(y),k,count,u,-.048*Math.sin(Math.PI*d),still?0:.008*wave(.78*t));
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
      toadPose(x,y,streetScale(y),'road-leap',beat/49,4*88*air*(1-air));
    }else if(p<=.885){
      steps(p,.59,.885,3,land,finish,t,still);
    }else{
      // 小狗凑近时先缩一下，再抬头。停住后保留呼吸和眨眼。
      const f=still?0:24+28*clamp((p-.885)/.115);
      const blink=still?0:12*range(phase(t/3.64),.74,.84)*range(p,.99,1);
      toadPose(...finish,streetScale(finish[1]),'street-alert',(f+blink)/64,0,breath);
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
    const zoom=1+(streetZoom-1)*range(p,.08,.98);
    ctx.translate(1030,542);ctx.scale(zoom,zoom);ctx.translate(-1030,-542);
    streetLayers(p,t,still,true);
    ctx.restore();
  }
  function streetLayers(p,t,still,showToad){
    ctx.drawImage(panels.get('street'),0,0);
    pedestrians(p,still);
    streetLight(t,still);
    streetDog(t,p,still);
    if(showToad)streetToad(p,t,still);
    drawLeg(8,stanceTime,p,still);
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
    // 仅调整角色，避免过街尺寸影响护栏和街景的镜头缩放。
    crawl(x,y,z*between(toadSize.crossing,1,push),k,count,u,.056*Math.sin(Math.PI*push),breath,push);
    // 遮挡时照常推进步态，让鞋子的原画轮廓同时遮住角色和投影。
    if(streetX<2180)drawLeg(8,stanceTime,p-1,still,streetX);
  }
  function keyAt(n){return path[n-3];}
  function render(dt,still){
    const moving=position>=1 && position<=2 && goal>=1 && goal<=2;
    const atFork=Math.min(position,goal)>=2 && Math.max(position,goal)<=3 && (position>2||goal>2);
    const approaching=path[0]==='1-1' && atFork;
    const reaching=path[0]==='3-1' && atFork;
    const sniffing=path[1]==='1-2' && Math.min(position,goal)>=3 &&
      Math.max(position,goal)<=4 && (position>3||goal>3);
    // 救助线从伸手到托盒。
    const fromHand=path.indexOf('3-1')+3;
    const toBox=fromHand>=3 && keyAt(fromHand+1)==='3-2' &&
      Math.min(position,goal)>=fromHand && Math.max(position,goal)<=fromHand+1;
    const edge=linkAt(Math.floor(Math.min(position,goal)));
    const duration=edge?edge[0]:toBox?CONFIG.palmMs:reaching?CONFIG.reachMs:sniffing?CONFIG.sniffMs:approaching?CONFIG.encounterMs:position<1 || goal<1?CONFIG.streetPanMs:moving?CONFIG.crowdWalkMs:CONFIG.crowdSlideMs;
    const step=still?1:dt*1000/duration;
    const next=Math.abs(goal-position)<=step+1e-9?goal:position+Math.sign(goal-position)*step;
    const nextKey=next>2?keyAt(Math.ceil(next)):'street';
    const required=nextKey==='2-3'?'pond':nextKey;
    if(next>0 && (!panels.has(required) ||
        (shoreScenes.includes(required) && !panels.has('pond')))){
      hint.textContent=error || '正在准备下一幕…';
      return;
    }
    const reachedFork=position<2 && next===2;
    position=next;
    if(still||path[2]!=='1-3'||position<=4.7||position>=5.68)pauseTime=0;
    else if(position>=5)pauseTime=(pauseTime+Math.min(.05,dt))%7.2;
    // 本地直接打开时，若无法拆分图层，就从近景淡入完成后开始嗅闻。
    const nearDog=path[1]==='1-2' && position>=3+sniffStart() && position<4+settleSniff;
    sniff.time=!still&&nearDog?(sniff.time+Math.min(dt,.05))%6.8:0;
    if(reachedFork && goal===2 && (!streetPreview||encounterPreview)){
      if(!path.length)path=[...pick(routes)];
      goal=3;
    }
    if(position===0){
      stanceTime=streetTime=0;stage=0;scene.dataset.act='';
      crossing.paint(ctx,1,dt,still,CONFIG,performance.now());
      return;
    }
    const panel=Math.round(position);
    const meeting=path[0]==='1-1' && position>2 && position<=3;
    const smelling=path[1]==='1-2' && position>3 && position<=4;
    const hand=path[0]==='3-1' && position>2 && position<=3;
    const jump=fromHand>=3 && position>fromHand && position<=fromHand+1;
    const u=position-fromHand;
    const segment=position%1;
    const activeLink=segment && linkAt(Math.floor(position));
    const key=jump?(u<.745?'3-1':'3-2'):hand?'3-1':smelling && position>=3.365?'1-2':keyAt(panel);
    if(!still && position<=2)stanceTime+=dt;
    if(activeLink){
      activeLink[1](segment,performance.now(),still,dt);
    }else if(jump){
      rescueShot(u,dt,still);
    }else if(hand){
      drawReach(position-2,still);
    }else if(smelling){
      sniffShot(position-3);
    }else if(meeting){
      meet(position-2);
    }else if(position<1){
      pan(position,dt,still);
    }else if(panel<=2){
      if(!still)streetTime+=dt;
      street(clamp(position-1),streetTime,still);
    }
    else if(key==='3-1')drawReach(1,still);
    else if(key==='3-2')rescueShot(1,dt,still);
    else if(key==='1-1')meet(1);
    else if(key==='1-2')sniffShot(1);
    else if(key==='2-1')drawThrow(0);
    else if(key==='1-3')streetHold(1);
    else if(key==='2-2')afterThrow(1,performance.now(),still);
    else if(key==='2-3')escapeBank(performance.now(),still);
    else if(key==='3-3')release(1,0,still);
    else if(shoreScenes.includes(key)){
      drawPond(performance.now(),still,true);sideRest(key,275,758,200);
    }
    else if(key==='pond')drawPond(performance.now(),still);
    else ctx.drawImage(panels.get(key),0,0);
    const end=path.length>0 && position===2+path.length;
    showThought(end && key==='pond' && goal===position);
    const time=meeting?encounterTime(position-2):0;
    const act=(hand?position<2.285:meeting?time<.304:panel<3)?'7':key==='pond'?'9':'8';
    const description=meeting?scenes['1-1'][1]:key==='pond' && path.includes('2-3')
      ?'小蛤蟆靠自己找到了新家。':key==='pond' && path.includes('1-4')
      ?'小蛤蟆在这片池塘安了家。':scenes[key]?.[1];
    const label=act==='7'?'第七幕，小蛤蟆走进人群':(act==='9'?'第九幕，':'第八幕，')+description;
    if(state.textContent!==label){
      state.textContent=label;
      scene.dataset.act=act;
      scene.dataset.stage=act==='7'?'17':meeting?'1-1':key;
      canvas.setAttribute('aria-label',label);
    }
    const storyLine=path[0]==='2-1'&&position>2?escapeStory(position):activeLink?activeLink[2]:jump?
      (u<takeoff?'小蛤蟆朝掌心望了望，蹲低身子。':u<.57?'它纵身一跳，落在了掌心。':u<.83?'那只手轻轻托起了它。':'小蛤蟆在盒子里坐稳了。'):hand?
      (position<2.285?'小蛤蟆停下脚步，抬起了头。':position<2.66?'有人蹲下来，慢慢伸出一只手。':'手掌在小蛤蟆面前停住了。'):smelling?
      (position<3.365?'小狗歪了歪头。':position<3.932?'它凑近小蛤蟆，轻轻闻了两下。':'小蛤蟆屏住呼吸，一动也不动。'):meeting?
      (time<walkEnd?'小狗一步步走向小蛤蟆。':time<.41?'小狗低下头，越靠越近。':time<.6?'小蛤蟆吓得缩成一团。':'小蛤蟆翻过身，一动也不动。'):panel>=3?description:position<1?'小蛤蟆沿着护栏，走进了街道。'
      :position===2?(streetPreview?'小蛤蟆停下来，和小狗打了个照面。':'小蛤蟆在人群尽头停了下来。'):position===1?'小蛤蟆从鞋子后面探出头来。':'小蛤蟆小心地从人群中穿过。';
    if(hint.previousElementSibling.textContent!==storyLine)hint.previousElementSibling.textContent=storyLine;
    let action=streetPreview && position===2 && goal===2?'点击前进，看看它会怎么办':end?'点击后退或向上滚动，沿原路返回':streetPreview && position===1?'点击前进，跟随它穿过人群':'向下滚动前进，向上滚动返回';
    if(position===3 && goal===3 && path[1]==='1-2')action='点击前进，看看小狗会怎么做';
    if(position===fromHand && goal===fromHand && fromHand>=3)action='点击前进，看看小蛤蟆会怎么做';
    if(position===3 && path[0]==='2-1')action='点击前进，看看小蛤蟆能否逃脱';
    if(!streetPreview && position===2 && goal===2)action='向下滚动或点击前进，看看接下来会发生什么';
    if(hint.textContent!==action)hint.textContent=action;
    back.disabled=encounterPreview && position===previewStart();forward.disabled=end;
  }
  async function previewPond(){
    await loadPond();
    showThought(true);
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
    await loadThrow();
    let frame;
    function replay(){
      cancelAnimationFrame(frame);
      const start=performance.now();
      function paint(now){
        const t=Math.min(throwDuration,Math.max(0,(now-start)/1000-.7));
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
    if(reduced.matches)drawThrow(0);
    else replay();
  }
  return {preload,beginStreet,advance,render,reset,retryDeath,previewThrow,previewPond,get active(){return position>0 || goal>0;}};
})();
