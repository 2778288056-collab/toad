'use strict';

const feeding = (() => {
  // 第四幕中与第三幕共用的图层只解码一次，键为第三幕编号。
  const shared={1:1,2:46,3:47,4:48,5:49,6:50,8:51,9:52,10:53,12:55,
    14:56,16:57,18:58,19:59,22:60,23:61,26:62,29:64,32:65};
  // 原画 1920 × 1088。仅缓存有笔触的区域，保留每层原有坐标。
  const boxes = [
    null,[0,0,1920,850],[0,120,1410,1088],[10,190,1084,940],[0,180,1920,1088],
    [120,36,776,292],[0,28,252,276],[240,56,484,756],[708,0,1492,264],
    [436,20,972,264],[944,0,1876,252],[192,176,1620,1088],[1032,0,1660,264],
    [1040,152,1184,268],[1136,68,1712,280],[1140,172,1292,288],[1204,0,1920,328],
    [1228,160,1424,308],[1376,4,1920,312],[1340,168,1664,324],[1156,148,1508,332],
    [1388,108,1580,320],[1428,0,1828,328],[1388,0,1920,360],[1608,88,1920,416],
    [864,540,1748,1024],[1440,276,1920,872],[1420,536,1720,832],[1416,344,1920,1004],
    [1228,644,1920,1088],[1544,692,1920,1080],[1012,856,1456,1088],[0,240,476,828],
    [0,8,408,396],[0,204,512,1088],[612,104,852,420],[660,260,912,408],[964,424,1216,604]
  ];
  const roots = {5:222,6:228,7:225,8:221,9:227,10:224,12:237,13:250,
    14:245,15:267,16:268,17:282,18:265,19:295,20:310,21:300,23:336,24:357,
    27:812,28:856,30:1032,31:1080,33:374,34:1088,35:391,36:390,37:578};
  const layers = [];
  let insect;
  const pondOrder=boxes.map((_,id)=>id).slice(1);
  boxes[54]=[0,168,1800,1088];
  async function crop(file,[x,y,right,bottom],act='第三幕'){
    const image = new Image();
    image.src = 'assets/images/'+act+'/'+file;
    try { await image.decode(); }
    catch { throw new Error(act+'素材加载失败：'+file); }
    const tile = document.createElement('canvas');
    tile.width = right-x;
    tile.height = bottom-y;
    tile.getContext('2d').drawImage(image,-x,-y);
    return tile;
  }
  async function load(){
    for(const i of pondOrder){
      layers[i]=shared[i] ? await crop('433-'+shared[i]+'.png',boxes[i],'第四幕')
                          : await crop('433-'+i+'.png',boxes[i]);
    }
    layers[54]=await crop('433-54.png',boxes[54],'第四幕');
    alignTrail();
    insect=await crop('433等7项文件/433-1.png',[1214,645,1249,677]);
  }
  // 以第四幕道路为基准。每行保存旧路纵坐标、两路中心横坐标和土路宽度百分比。
  // 在加载时对原画做一次逐行配准，双击打开时也无需读取画布像素。
  const route=[
    [219,958,995,94],[225,985,1008,83],[231,972,999,81],[237,950,977,85],
    [243,942,969,82],[249,955,979,78],[255,977,1000,76],[261,999,1020,75],
    [267,1021,1043,76],[273,1047,1064,75],[279,1081,1097,76],[285,1105,1122,73],
    [291,1131,1140,75],[297,1164,1167,85],[303,1196,1192,97],[309,1218,1230,93],
    [315,1238,1260,98],[321,1251,1275,91],[327,1263,1293,87],[345,1311,1334,65],
    [363,1370,1375,62],[381,1419,1444,88],[399,1443,1502,89],[417,1451,1550,92],
    [435,1455,1573,101],[453,1454,1587,100],[471,1448,1587,94],[489,1439,1587,92],
    [507,1425,1580,96],[525,1409,1577,102],[543,1393,1556,96],[561,1376,1536,93],
    [579,1348,1514,86],[597,1309,1480,87],[615,1276,1446,99],[633,1241,1390,96],
    [651,1210,1338,97],[669,1175,1297,99],[687,1142,1264,103],[705,1117,1227,102],
    [723,1095,1183,98],[741,1077,1156,97],[759,1056,1125,96],[777,1034,1095,97],
    [795,1011,1064,97],[813,990,1040,97],[831,972,1021,99],[849,948,988,100],
    [867,917,945,101],[885,885,897,101],[903,857,857,101],[921,832,822,101],
    [939,808,786,103],[957,780,742,105],[975,753,704,106],[993,728,662,108],
    [1011,698,621,108],[1029,669,573,108],[1047,646,539,108],[1065,627,531,107],
    [1083,612,568,98],[1087,598,518,108]
  ];
  function alignTrail(){
    const trail=layers[11],paved=layers[54];
    const out=document.createElement('canvas');
    out.width=paved.width;out.height=paved.height;
    const g=out.getContext('2d');
    let j=0;
    for(let y=218;y<1077;y++){
      while(y>route[j+1][0])j++;
      const a=route[j],b=route[j+1];
      const u=clamp((y-a[0])/(b[0]-a[0]));
      const at=i=>a[i]+u*(b[i]-a[i]);
      const scale=at(3)/100;
      g.drawImage(trail,0,y-boxes[11][1],trail.width,1,
        at(2)+(boxes[11][0]-at(1))*scale,y+11-boxes[54][1],trail.width*scale,1);
    }
    g.globalCompositeOperation='destination-in';
    g.drawImage(paved,0,0);
    layers[11]=out;
    boxes[11]=boxes[54];
  }
  const interval=(t,a,b)=>smooth((t-a)/(b-a));
  // 近景草丛先伏倒，路边的碎石和高草随后消失，最后一段延伸到远处的弯道。
  const retreat={
    34:[.035,.225],31:[.085,.22],30:[.145,.34],28:[.19,.36],
    27:[.24,.375],25:[.37,.49],37:[.46,.60],33:[.37,.59],
    24:[.59,.72],21:[.64,.76],20:[.65,.80],17:[.70,.84],
    15:[.74,.875],13:[.79,.905],7:[.80,.96],36:[.62,.78],35:[.66,.82]
  };
  // 在同一条中心线上逐段替换材质；反向滚动复用同一铺路前沿。
  function road(c,t){
    const trail=layers[11],paved=layers[54],y=boxes[54][1];
    if(t<=.055){c.drawImage(trail,0,y);return}
    if(t>=.94){c.drawImage(paved,0,y);return}
    const u=clamp((t-.055)/.885);
    const d=.84*u+.16*smooth(u);
    const front=1155+55*(1-interval(t,.055,.21))-1005*d-84*interval(t,.24,.48)+84*interval(t,.56,.93);
    const slope=.135*(1-interval(t,.45,.63))-.10*interval(t,.62,.79);
    const x=640+870*interval(t,.07,.61)-530*interval(t,.66,.94);
    const w=46-22*d;
    const g=shoreCtx;
    g.save();
    g.clearRect(0,0,paved.width,paved.height);
    g.drawImage(trail,0,0);
    const y0=front-y;
    const cut=g.createLinearGradient(x+slope*w,y0-w,x-slope*w,y0+w);
    cut.addColorStop(0,'transparent');cut.addColorStop(1,'#000');
    g.globalCompositeOperation='destination-out';
    g.fillStyle=cut;
    g.fillRect(0,0,paved.width,paved.height);
    c.drawImage(incoming,0,0,paved.width,paved.height,0,y,paved.width,paved.height);
    g.clearRect(0,0,paved.width,paved.height);
    g.globalCompositeOperation='source-over';
    g.drawImage(paved,0,0);
    g.globalCompositeOperation='destination-in';
    g.fillRect(0,0,paved.width,paved.height);
    g.restore();
    c.drawImage(incoming,0,0,paved.width,paved.height,0,y,paved.width,paved.height);
  }
  // 从靠近施工的一侧退去石块，保留到脚尖蹬离的一刻。
  function removeRock(c,loss){
    const tile=layers[25],[x,y]=boxes[25],w=tile.width,h=tile.height;
    const g=shoreCtx;
    const edge=h+96-(h+192)*loss;
    g.save();
    g.clearRect(0,0,w,h);
    g.drawImage(tile,0,0);
    const mask=g.createLinearGradient(w/2+6,edge-38,w/2-6,edge+38);
    mask.addColorStop(0,'#000');
    mask.addColorStop(1,'transparent');
    g.globalCompositeOperation='destination-in';
    g.fillStyle=mask;
    g.fillRect(0,0,w,h);
    g.restore();
    c.drawImage(incoming,0,0,w,h,x,y,w,h);
  }
  function jump(c,time,still,t,config){
    // 与第二幕同样的 50 帧，第 8 格起跳、23 格腾空最高、38 格触地。
    const length=Math.min(.29,config.jumpMs/config.roadSlideMs);
    const jumpAt=.36-8/49*length;
    const k=49*clamp((t-jumpAt)/length);
    const travel=smooth((k-8)/30),up=smooth((k-8)/15),down=smooth((k-23)/15);
    const x=1162+267*travel,size=.5+(toadScale-.5)*travel;
    const ground=764+151*travel;
    const turn=clamp((t-.615)/.21);
    const lift=turn>0?4*Math.sin(Math.PI*turn)**2:0;
    const y=ground-84*size-config.roadJumpHeight*(up-down)-lift;
    shadow(c,x,ground,size,1-.62*(up-down));
    drawActor(c,x,y,ink=>{
      ink.scale(size,size);
      const breath=still?0:.011*Math.sin(time*.0035)*interval(t,.83,.97);
      ink.translate(0,99);
      ink.scale(1-.45*breath,1+breath);
      ink.translate(0,-99);
      if(turn>0)shore.drawRoadTurn(ink,turn);
      else shore.drawRoadLeap(ink,k/49);
    });
  }
  function paint(c,time,still,config,t=0,departing=false){
    c.save();
    c.translate(0,-4);
    if(t>0){
      const z=1+.055*interval(t,.15,.41)*(1-interval(t,.49,.92));
      c.translate(1270,775);c.scale(z,z);c.translate(-1270,-775);
      c.fillStyle='#242d45';
      c.globalAlpha=interval(t,.52,.96);
      c.fillRect(0,0,1920,1088);
      c.globalAlpha=1;
    }
    for(const id of pondOrder){
      if(id===11){road(c,t);continue}
      if(id===29 && t>0){
        if(departing)continue;
        jump(c,time,still,t,config);
      }
      const loss=retreat[id]?interval(t,...retreat[id]):0;
      if(loss>=1)continue;
      if(id===25 && loss){removeRock(c,loss);continue}
      const [x,y,right,bottom]=boxes[id];
      c.save();
      if(id===3 && !still){
        c.translate(config.shallowAmplitude*Math.sin(time*2*Math.PI/config.waterPeriodMs),0);
      }else if(roots[id]){
        const root=roots[id],reach=Math.max(root-y,bottom-root);
        const wind=still?0:Math.sin(time*config.windSpeed+id*.57)*.48;
        const edge=x===0?-1:right===1920?1:0;
        c.transform(...plantMatrix(root,reach,edge,wind,.65));
        if(loss){
          // 以根部为支点向远离路面的方向倒伏，始终保留纸片的着地点。
          const tilt=(x<1100?1:-1)*.33*loss;
          c.translate(0,root);
          c.transform(1,0,tilt,1-.78*loss,0,0);
          c.translate(0,-root);
          c.globalAlpha=1-smooth((loss-.20)/.8);
        }

      }
      c.drawImage(layers[id],x,y);
      c.restore();
    }
    c.restore();
    if(!departing && t>0)twilight(c,interval(t,.54,1));
  }
  function foreground(c){
    c.drawImage(layers[29],boxes[29][0],boxes[29][1]-4);
  }
  function twilight(c,amount){
    c.save();
    c.globalAlpha=amount;
    const dusk=c.createLinearGradient(0,0,0,1080);
    dusk.addColorStop(0,'rgba(18,30,82,.34)');
    dusk.addColorStop(.58,'rgba(40,46,87,.18)');
    dusk.addColorStop(1,'rgba(65,46,70,.10)');
    c.fillStyle=dusk;
    c.fillRect(0,0,1920,1080);
    c.restore();
  }
  function shadow(c,x,y,size,opacity){
    c.save();
    c.translate(x-7*size,y);
    c.scale(104*size,15*size);
    const pool=c.createRadialGradient(0,0,0,0,0,1);
    pool.addColorStop(0,'rgba(48,37,22,.26)');
    pool.addColorStop(1,'rgba(48,37,22,0)');
    c.globalAlpha=opacity;
    c.fillStyle=pool;
    c.fillRect(-1,-1,2,2);
    c.restore();
  }
  function actor(c,still,p){
    shadow(c,1162,760,.5,1);
    drawActor(c,1162,718,ink=>{
      ink.scale(.5,.5);
      shore.drawHunt(ink,still?Math.round(p):p);
    });
  }
  function transition(c,time,t,config,fed){
    // 先蓄力，再蹬腿，脚落到石面后继续缓慢拉远。回滚共享同一条轨迹。
    const k=39*t,flight=clamp((k-10)/16);
    const arc=4*flight*(1-flight);
    const pull=interval(t,.22,.92),push=interval(t,0,.55);
    const x=1155-76.5*push+83.5*smooth(flight);
    const y=808-90*pull-94*arc;
    const size=1-.5*pull;
    const wipe=interval(t,.13,.78);
    if(wipe<1){
      c.save();
      c.translate(1920,898);
      c.scale(1+.1*push,1+.1*push);
      c.translate(-1920,-898);
      shore.paint(c,time,false,config);
      c.restore();
    }
    if(wipe>0){
      const zoom=2*size;
      shoreCtx.save();
      shoreCtx.fillStyle='#fff';
      shoreCtx.fillRect(0,0,canvas.width,canvas.height);
      // 以触地处为镜头锚点，避免落地后在石块上滑动。
      shoreCtx.save();
      shoreCtx.translate(1162,768+130*(1-pull));
      shoreCtx.scale(zoom,zoom);
      shoreCtx.translate(-1162,-768);
      paint(shoreCtx,time,false,config);
      shoreCtx.restore();
      if(wipe<1){
        // 远岸先显现，柔边向前景扫过。角色始终单独绘制。
        const front=-870+3050*wipe;
        const mask=shoreCtx.createLinearGradient(front*.8,front*.6,front*.8+696,front*.6+522);
        mask.addColorStop(0,'black');
        mask.addColorStop(.5,'rgba(0,0,0,.5)');
        mask.addColorStop(1,'transparent');
        shoreCtx.globalCompositeOperation='destination-in';
        shoreCtx.fillStyle=mask;
        shoreCtx.fillRect(0,0,canvas.width,canvas.height);
      }
      shoreCtx.restore();
      c.drawImage(incoming,0,0);
    }
    shadow(c,x,890-130*pull,size,1-.78*arc);
    drawActor(c,x,y,ink=>{
      ink.scale(size,size);
      const breath=.009*Math.sin(time*.003)*(1-interval(t,0,.18));
      ink.translate(0,89);
      ink.scale(1-breath*.5,1+breath);
      ink.translate(0,-89);
      shore.drawRockHop(ink,t);
    });
    if(!fed && t>.48){
      const fly=interval(t,.48,.98);
      c.save();
      c.globalAlpha=interval(t,.48,.65);
      c.translate(1230+125*(1-fly),656-30*(1-fly)+9*Math.sin(fly*4*Math.PI));
      c.rotate(.22*Math.sin(fly*3*Math.PI));
      c.drawImage(insect,-17.5,-16);
      c.restore();
    }
  }
  return {load,paint,actor,transition,foreground,twilight,shadow,get insect(){return insect;}};
})();
