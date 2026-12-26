'use strict';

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
  const blend = document.createElement('canvas');
  blend.width = 1920;
  blend.height = 1088;
  const mix = blend.getContext('2d');

  async function load() {
    const ids = [1,2,3,5,...waves.map(w=>w.id),12,...plantsAndRocks,28,29,30];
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

  // 两帧在独立透明画布上按余弦权重混合，保持重合区域的不透明度。
  function drawPair(ctx, id, time, still, period) {
    const weight = still ? 0 : (1 - Math.cos(time * 2 * Math.PI / period + id)) / 2;
    const [x,y,w,h] = [495,408,190,188];
    mix.clearRect(x,y,w,h);
    mix.globalAlpha = 1 - weight;
    mix.drawImage(layers.get(id),x,y,w,h,x,y,w,h);
    mix.globalCompositeOperation = 'lighter';
    mix.globalAlpha = weight;
    mix.drawImage(layers.get(id + 1),x,y,w,h,x,y,w,h);
    mix.globalCompositeOperation = 'source-over';
    ctx.drawImage(blend,x,y,w,h,x,y,w,h);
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
      ctx.drawImage(layers.get(id), 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function actor(ctx, time, still, p, entry, config) {
    const t = smooth(p);
    const x = 205 + 950 * t - 310 * (1 - entry);
    const y = 290 + 518 * t - 55 * (1 - entry) + 56 * Math.sin(Math.PI * t);
    const toad = p >= config.toadAt;
    const growth = smooth((p - .42) / (config.toadAt - .42));
    const size = toad ? .66 + .34 * smooth((p - config.toadAt) / (1 - config.toadAt))
                      : .77 + .23 * smooth(p / .42) + .45 * growth;
    // 以可见躯干为锚点，保留原图的尾巴和投影。每帧只绘制一个角色。
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    if (toad) ctx.drawImage(layers.get(30), -1156, -810);
    else {
      ctx.translate(-584,-465);
      drawPair(ctx,28,time,still,config.frameMs*2);
    }
    ctx.restore();
  }
  return {load, paint, actor};
})();
