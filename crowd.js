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
  const panels=new Map(),poses=[];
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
      const pose=key==='street' && i>=12;
      const out=pose?surface():key==='2-1' && i>14?foreground:tile;
      const scale=Math.max(1920/image.naturalWidth,1080/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      out.getContext('2d').drawImage(image,(1920-w)/2,(1080-h)/2,w,h);
      if(pose)poses.push(out);
      image.src='';
    }
    panels.set(key,tile);
  }
  async function preload(){
    try{
      await compose('street','第七幕/430-',13);
      for(const [key,[count]] of Object.entries(scenes)){
        if(key==='death')continue;
        if(key==='pond'){await loadPond();continue;}
        const dir='第八幕'+key;
        await compose(key,dir+'/未命名作品-',count);
      }
    }catch(e){error=e.message;console.error(e);}
  }
  // 0 过街结束，1 人群入口，2 走到分岔处，3 起为所选分支的画面。
  function reset(){position=goal=throwTime=0;path=[];}
  function advance(delta){
    const forward=delta>0;
    if(position<1 || (position===1 && !forward)){
      goal=forward?1:0;
    }else if(position>2 || goal>2 || (position===2 && forward)){
      goal=forward?Math.min(2+path.length,Math.floor(position)+1)
                  :Math.max(1,Math.ceil(position)-1);
      if(!forward && position===2)goal=1.9;
    }else{
      goal=Math.max(1,Math.min(2,goal+delta*CONFIG.crowdSensitivity));
      if(goal<2 && position===2 && !forward)goal=Math.min(goal,1.9);
    }
  }
  function street(p,still){
    ctx.drawImage(panels.get('street'),0,0);
    const t=.55*p+.45*smooth(p);
    const stride=p*6;
    const bob=still?0:Math.sin(Math.PI*stride)**2*13;
    const frame=p>0 && Math.cos(stride*2*Math.PI)<0?1:0;
    const size=1-.15*t;
    ctx.save();
    ctx.translate(780+485*t,822-135*t-bob);
    ctx.scale(size,size);
    // 原图第二个姿势已经向右偏移，消除换帧时的额外位移。
    ctx.drawImage(poses[frame],frame?-920:-780,frame?-832:-822);
    ctx.restore();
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
    const step=still?1:dt*1000/(moving?CONFIG.crowdWalkMs:CONFIG.crowdSlideMs);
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
    if(reachedFork && goal===2){
      if(!path.length)path=[...pick(routes)];
      goal=3;
    }
    // 到达扔石头画面时只抽一次，回退时沿用本次路径。
    if(position===3 && path[0]==='2-1' && path.length===1){
      path.push(...pick(outcomes));
    }
    if(position===0){stage=0;scene.dataset.act='';return;}
    const panel=Math.round(position);
    const fade=position<1 || position>2 ? Math.abs(position-panel)*2:0;
    const key=keyAt(panel);
    if(position<2.5)throwTime=0;
    if(panel===0)crossing.paint(ctx,1,0,still,CONFIG);
    else if(panel<=2)street(clamp(position-1),still);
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
    const act=panel<3?'7':key==='pond'?'9':'8';
    const description=key==='pond' && path[1]==='pond'
      ?'小蛤蟆躲开了石头，自己找到了新的池塘':scenes[key]?.[1];
    const label=panel<3?'第七幕，小蛤蟆走进人群':(act==='9'?'第九幕，':'第八幕，')+description;
    if(state.textContent!==label){
      state.textContent=label;
      scene.dataset.act=act;
      scene.dataset.stage=panel<3?'17':key;
      canvas.setAttribute('aria-label',label);
    }
    hint.previousElementSibling.textContent=panel<3?'向下滚动，跟随小蛤蟆穿过人群':description;
    hint.textContent=end?'向上滚动，沿原路返回':'向下滚动前进，向上滚动返回';
    back.disabled=false;forward.disabled=end;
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
  return {preload,advance,render,reset,previewThrow,previewPond,get active(){return position>0 || goal>0;}};
})();
