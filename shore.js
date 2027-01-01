'use strict';

// 第四幕起共用的体型标尺。站姿约 200 像素高，俯身、跳跃不按外框逐帧缩放。
const toadSize = Object.freeze({
  standing:200, closeZoom:1.6,
  crossing:0.72,    // 第六幕路沿等候和过街
  encounter:0.80,   // 第八幕 1-1 小狗靠近和翻身装死
  sniff:0.90,       // 第八幕 1-2 嗅闻近景
});
const toadScale = toadSize.standing / 200;

// 第二幕按编号保存，避免两张标题同为「草3」的图层相互覆盖。
const shore = (() => {
  const layers = new Map();
  const waves = [
    {id:6, phase:0, pace:1},
    {id:8, phase:1.6, pace:.85},
    {id:10, phase:3, pace:1.1}
  ];
  const cloudPeriodMs = 52000;
  const cloudStride = 1470;
  const cloudStrip = document.createElement('canvas');
  const plantsAndRocks = [14,15,16,17,18,19,20,21,22,23,24,25,26,27];
  const roots = {14:225,15:215,16:280,17:330,18:330,19:660,20:475,21:610,
                 23:865,25:900,26:1030,27:1060};
  // 原图左右截边的草丛，石头不参与风吹变换。
  const edges = {14:-1,16:1,21:1,25:1,26:1,27:1};
  // 仅绘制各层含笔触的区域，减少两幕叠加时对透明画布的重复采样。
  const bounds={
    14:[0,68,1296,616],15:[905,126,386,159],16:[1024,0,896,357],
    17:[951,0,278,371],18:[1022,101,440,266],19:[1066,390,232,316],
    20:[1160,6,578,496],21:[1368,0,552,630],22:[1176,342,696,710],
    23:[1364,688,346,210],24:[1449,779,205,139],25:[1180,54,740,953],
    26:[1549,453,371,593],27:[1545,718,375,367]
  };
  const poses={
    turn:{count:25,w:300,h:240},
    swim:{count:15,w:224,h:160},
    'road-leap':{count:50,w:344,h:256},
    'night-stride':{count:41,w:256,h:224},
    'night-pivot':{count:17,w:256,h:240},
    'street-roll':{count:35,w:448,h:432},
    'street-alert':{count:65,w:288,h:256},
    'night-gait':{count:81,w:324,h:240},
    'road-turn':{count:25,w:288,h:256},
    'water-leap':{count:50,w:352,h:240},
    'rock-hop':{count:40,w:288,h:240},
    'side-hunt':{count:45,w:400,h:320}
  };

  async function load() {
    const ids = [1,2,3,5,...waves.map(w=>w.id),12,...plantsAndRocks];
    for (const id of ids) {
      const image = new Image();
      image.src = 'assets/images/第二幕/425-' + id + '.png';
      try {
        await image.decode();
      } catch {
        throw new Error('第二幕素材加载失败 425-' + id + '.png');
      }
      layers.set(id, image);
    }
    prepareCloudStrip(layers.get(3));
    await loadPoses(Object.keys(poses));
  }
  async function loadPoses(names){
    for(const name of names){
      const sheet=poses[name];
      const image=new Image();
      image.src='assets/images/补帧/motion/'+name+'.png';
      try{
        await image.decode();
      }catch{
        throw new Error('动画图集加载失败：'+image.src);
      }
      sheet.image=image;
    }
  }

  function prepareCloudStrip(image) {
    // 从平缓的峰顶开始取样，舍去原图被截断的左边和细长的右尾。
    const peak = 65, valley = 359, join = 1110 - peak;
    const tile = document.createElement('canvas');
    tile.width = cloudStride;
    tile.height = 308;
    const c = tile.getContext('2d');
    c.drawImage(image, -peak, 0);
    // 两段轮廓在低谷交叉后才淡出前景，让渐变完全落在云体内部。
    const fade = c.createLinearGradient(1140 - peak, 0, 1250 - peak, 0);
    fade.addColorStop(0, 'black');
    fade.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = fade;
    c.fillRect(0, 0, tile.width, tile.height);
    // 用原图的云坡反向延伸到下一段峰顶，首尾采样同一列纹理。
    c.globalCompositeOperation = 'destination-over';
    c.translate(cloudStride, 0);
    c.scale(-1, 1);
    c.drawImage(image, peak, 0, valley - peak, tile.height,
                0, 0, cloudStride - join, tile.height);

    // 预先拼好相邻副本，移动时只采样一次，避免亚像素接缝。
    cloudStrip.width = 1920 + cloudStride;
    cloudStrip.height = tile.height;
    const strip = cloudStrip.getContext('2d');
    for (let x = 0; x < cloudStrip.width; x += cloudStride) {
      strip.drawImage(tile, x, 0);
    }
  }

  function drawSky(ctx, time, still) {
    ctx.drawImage(layers.get(2),0,0,1200,142,0,0,1920,227.2);
    const phase = still ? 0 : (time % cloudPeriodMs) / cloudPeriodMs;
    // 首尾速度相同，轻微变速且始终向左。
    const offset = cloudStride * (phase + .02 * Math.sin(2 * Math.PI * phase));
    ctx.drawImage(cloudStrip, -offset, 0);
  }

  function drawWaves(ctx,time,still,config) {
    const margin=config.waterAmplitude;
    for (const {id,phase,pace} of waves) {
      const dx=still ? 0 : margin*Math.sin(time*2*Math.PI*pace/config.waterPeriodMs+phase);
      // 右侧原图底部带透明留白，以远岸为轴等比放大，移出画框。
      const scale=Math.max(id===10 ? 1.07 : 1,1+2*margin/1920);
      ctx.drawImage(layers.get(id),960*(1-scale)+dx,210*(1-scale),1920*scale,1088*scale);
    }
  }

  function paint(ctx, time, still, config) {
    ctx.save();
    ctx.translate(0, -4); // 原图高 1088，居中裁掉上下各 4 像素。
    drawSky(ctx,time,still);
    ctx.drawImage(layers.get(1),0,0);
    ctx.drawImage(layers.get(5),0,0);
    drawWaves(ctx,time,still,config);
    ctx.drawImage(layers.get(12),0,0);
    for (const id of plantsAndRocks) {
      ctx.save();
      if (roots[id]) {
        const phase = time * config.windSpeed;
        const wind = still ? 0 :
          .75 * Math.sin(phase + id * .35) + .25 * Math.sin(phase * 1.7 + id);
        const root = roots[id];
        const reach = Math.max(root, 1088-root);
        ctx.transform(...plantMatrix(root,reach,edges[id] || 0,wind,id<=16 ? .45 : 1));
      }
      const b=bounds[id];
      ctx.drawImage(layers.get(id),...b,...b);
      ctx.restore();
    }
    ctx.restore();
  }

  const start={x:221,y:295};
  const hopHeight=40; // 相对上岸路径的最大抬升量，单位为画布像素。
  // 每张图集为五列。按相邻两格的距离分配权重，正播、倒播共用同一组姿势。
  function pose(c,name,position,opacity=1){
    const {image,count,w,h}=poses[name];
    const frame=clamp(position)*(count-1);
    const left=Math.floor(frame),amount=frame-left;
    function cell(index,weight){
      if(weight<=0)return;
      c.globalAlpha=weight;
      c.drawImage(image,index%5*w,Math.floor(index/5)*h,w,h,-w/2,-h/2,w,h);
    }
    cell(left,(1-amount)*opacity);
    cell(left+1,amount*opacity);
  }

  function drawTurn(c,progress){
    // 转身图集以 1.5 倍分辨率采样，旋转时保留纸张纹理。
    c.save();
    c.scale(2/3,2/3);
    pose(c,'turn',progress);
    c.restore();
  }

  function drawSwimmer(c,size,opacity,tail=1){
    if(opacity<=0)return;
    c.save();
    const sway=reduced.matches ? 0 : Math.sin(phase)*tail;
    c.translate(1.7*sway,0);
    c.rotate(.026*sway);
    c.scale(size,size);
    pose(c,'swim',swimWeight()*tail,opacity);
    c.restore();
  }

  // 统一的 50 帧动作轴。第 8 格离水，第 23 格完成变身，第 38 格前脚触地（从 0 计）。
  const launch=8,peak=23,contact=38;
  const lastFrame=poses['water-leap'].count-1;
  function airborneFrame(p,config){
    return lastFrame*clamp((p-config.toadAt)/(1-config.toadAt));
  }
  function isToad(p,config){
    return airborneFrame(p,config)>=peak;
  }
  function actor(ctx,time,still,p,config){
    const at=config.toadAt;
    // 在起跳点前缓缓收住游速，尾巴回到图集的起始姿势。
    const swim=Math.min(p,at);
    const brake=clamp((swim-at+.10)/.10);
    const t=smooth(swim+.10*brake*brake*(1-brake));
    const x0=start.x+(1155-start.x)*t;
    const y0=start.y+(808-start.y)*t+56*Math.sin(Math.PI*t);
    if(p<at || (still && !isToad(p,config))){
      const tail=1-smooth(brake);
      const size=.77+.68*smooth(p/at);
      drawActor(ctx,x0,y0,c=>drawSwimmer(c,size,1,tail));
      return;
    }

    const k=still ? lastFrame : airborneFrame(p,config);
    const travel=smooth((k-launch)/(contact-launch));
    const x=x0+(1155-x0)*travel;
    const up=smooth((k-launch)/(peak-launch));
    const down=smooth((k-peak)/(contact-peak));
    const y=y0-hopHeight*up+(808-y0+hopHeight)*down;
    // 投影留在地面，随腾空变淡，落地后停在脚底。
    if(k>launch){
      const groundY=y0+56+(808+82-y0-56)*travel;
      ctx.save();
      ctx.translate(x-7,groundY);
      ctx.scale(86+18*travel,15);
      const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
      shadow.addColorStop(0,'rgba(48,37,22,.26)');
      shadow.addColorStop(1,'rgba(48,37,22,0)');
      ctx.globalAlpha=smooth((k-launch)/4)*(1-.45*(up-down));
      ctx.fillStyle=shadow;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    drawActor(ctx,x,y,c=>drawWaterToad(c,still?0:time,k));
  }
  // 第二幕用「水里蛤蟆」，道路跳跃沿用这一组关键帧时刻。
  function drawWaterToad(c,time,k=lastFrame){
    const breath=.009*Math.sin(time*.003)*smooth((k-43)/6);
    c.translate(0,89);
    c.scale(1-breath*.5,1+breath);
    c.translate(0,-89);
    pose(c,'water-leap',k/lastFrame);
  }
  function drawRockHop(c,t){
    pose(c,'rock-hop',t);
  }
  function drawHunt(c,t){
    pose(c,'side-hunt',t);
  }
  function drawRoadLeap(c,t){pose(c,'road-leap',t)}
  function drawRoadTurn(c,t){pose(c,'road-turn',t)}
  return {load, loadPoses, paint, actor, start, drawTurn, drawSwimmer, drawRockHop, drawHunt,
    drawRoadLeap, drawRoadTurn, drawNight:pose, isToad};
})();
