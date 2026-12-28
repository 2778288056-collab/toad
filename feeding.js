'use strict';

const feeding = (() => {
  // 第四幕中与第三幕逐字节相同的图层只解码一次，键为第三幕编号。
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
  let insect, roadProfile;
  const pondOrder=boxes.map((_,id)=>id).slice(1);
  boxes[54]=[0,168,1800,1088];
  boxes[63]=[1340,738,1640,956];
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
    layers[63]=await crop('433-63.png',boxes[63],'第四幕');
    // 入场时只取原图中的飞虫。捕食与转身分别由独立图集驱动。
    insect=await crop('433等7项文件/433-1.png',[1214,645,1249,677]);
    roadProfile=await crop('433等7项文件/433-7.png',[1088,628,1288,804]);
  }
  // 单一时间轴。石头2上沿约为 y=720，铺路前沿到此时开始起跳。
  const interval=(t,a,b)=>smooth((t-a)/(b-a));
  function layerOpacity(id,t){
    if(shared[id])return 1;
    if(id===34)return 1-interval(t,0,.15);
    if(id===33)return 1-interval(t,.15,.27);
    if(id===11)return 1-interval(t,.87,1);
    if(id===25)return 1-interval(t,.46,.54);
    if(id===31)return 1-interval(t,.24,.38);
    if(id>=27 && id<=30)return 1-interval(t,.31,.47);
    return 1-interval(t,.52,.82);
  }
  function pave(c,t){
    const p=clamp((t-.15)/.72);
    if(!p)return;
    const tile=layers[54],y=boxes[54][1];
    if(p===1){c.drawImage(tile,0,y);return;}
    // 在道路原画的透明轮廓内由近及远铺开。近处斜切，过弯后反向倾斜。
    const front=1140-1030*(.65*p+.35*smooth(p))
      +230*(1-interval(p,0,.42))-110*interval(p,.79,1);
    const slope=.22-.46*interval(p,.57,.8);
    const width=76-48*p;
    const mask=shoreCtx.createLinearGradient(1200,front,1200-slope*width,front+width);
    mask.addColorStop(0,'transparent');
    mask.addColorStop(1,'black');
    shoreCtx.save();
    shoreCtx.clearRect(0,0,tile.width,tile.height);
    shoreCtx.drawImage(tile,0,0);
    shoreCtx.translate(0,-y);
    shoreCtx.globalCompositeOperation='destination-in';
    shoreCtx.fillStyle=mask;
    shoreCtx.fillRect(0,y,tile.width,tile.height);
    shoreCtx.restore();
    c.drawImage(incoming,0,0,tile.width,tile.height,0,y,tile.width,tile.height);
  }
  function jump(c,t,height){
    const flight=clamp((t-.46)/.23);
    const crouch=interval(t,.40,.46)*(1-interval(t,.46,.50));
    const landing=interval(t,.66,.69)*(1-interval(t,.69,.74));
    const travel=.65*flight+.35*smooth(flight);
    const arc=4*flight*(1-flight);
    const x=1164+294*travel, y=728+133*travel-height*arc;
    if(t<.50)shadow(c,1162,764,.5,1-interval(t,.46,.50));
    drawActor(c,x,y,ink=>{
      const size=1+.58*travel;
      ink.scale(size,size);
      ink.translate(0,49);
      ink.scale(1+.09*(crouch+landing),1-.18*(crouch+landing));
      ink.translate(0,-49);
      // 侧身、跃起、转头三种视角不叠画，避免出现两组眼睛。
      if(t<.46){
        ink.translate(-2,-6);
        ink.scale(.5,.5);
        shore.drawHunt(ink,1);
      }else if(t<.69){
        ink.rotate(.32*flight);
        ink.scale(.44,.44);
        // 仅取第二幕变身完成后的腾空和收腿姿势。
        shore.drawLanded(ink,0,1,23+20*flight);
      }else if(t<.76){
        ink.drawImage(layers[63],-78,-59,156,113);
      }else{
        ink.scale(-1,1);
        ink.drawImage(roadProfile,-76,-100);
      }
    });
  }
  function paint(c,time,still,config,t=0){
    c.save();
    c.translate(0,-4);
    if(t>0){
      // 透过半透明天空保留参考图中的深蓝底色。
      c.fillStyle='#242d45';
      c.globalAlpha=interval(t,.52,.96);
      c.fillRect(0,0,1920,1088);
      c.globalAlpha=1;
    }
    for(const id of pondOrder){
      if(id===12 && t>0)pave(c,t);
      if(id===29 && t>0)jump(c,t,config.roadJumpHeight);
      const alpha=layerOpacity(id,t);
      if(!alpha)continue;
      const [x,y,right,bottom]=boxes[id];
      c.save();
      c.globalAlpha=alpha;
      if(id===3 && !still){
        c.translate(config.shallowAmplitude*Math.sin(time*2*Math.PI/config.waterPeriodMs),0);
      }else if(roots[id]){
        const root=roots[id], reach=Math.max(root-y,bottom-root);
        const wind=still?0:Math.sin(time*config.windSpeed+id*.57)*.48;
        const edge=x===0?-1:right===1920?1:0;
        c.transform(...plantMatrix(root,reach,edge,wind,.65));
      }
      c.drawImage(layers[id],x,y);
      c.restore();
    }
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
  return {load,paint,actor,transition};
})();
