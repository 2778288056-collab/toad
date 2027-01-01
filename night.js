'use strict';

const night = (() => {
  const W=1920,H=1080;
  const bg=document.createElement('canvas');
  bg.width=W;bg.height=H;
  const mask=document.createElement('canvas');
  mask.width=W;mask.height=H;
  const m=mask.getContext('2d');
  const layers=[];
  const range=(t,a,b)=>smooth((t-a)/(b-a));
  const mix=(a,b,t)=>a+(b-a)*t;
  const startSize=toadScale;
  const farSize=startSize*(.49/1.17);
  const atlases=['night-gait','night-pivot','night-stride'];
  // 侧面剪纸车只绘制一次，行驶时将车灯与轮轴一起沿路面旋转。
  function makeCar(body,rim,tall){
    const tile=document.createElement('canvas');
    tile.width=304;tile.height=144;
    const g=tile.getContext('2d');
    g.translate(150,129);
    function paper(path,color,stroke){
      const shape=new Path2D(path);
      g.fillStyle=color;g.fill(shape);
      if(stroke){g.strokeStyle=stroke;g.lineWidth=2;g.stroke(shape);}
    }
    paper(tall?'M-131 -28L-124 -94Q-121 -111 -107 -112L39 -109Q56 -108 92 -64L127 -56Q140 -51 138 -18L-127 -16Z':
      'M-135 -27L-133 -57L-89 -65Q-58 -99 -38 -99L34 -98Q55 -97 88 -63L125 -54Q142 -50 138 -20L-128 -17Z',body,rim);
    paper(tall?'M-108 -66L-104 -102L-16 -101L-15 -65Z':'M-75 -65Q-48 -93 -33 -91L-15 -91L-14 -65Z','#263449');
    paper(tall?'M-6 -101L38 -100Q50 -98 77 -65H-5Z':'M-5 -91H32Q46 -91 74 -65H-4Z','#34465b');
    paper('M-133 -36Q-25 -25 137 -36V-18L-129 -16Z','#12142766');
    paper('M-112 -59L98 -59L32 -55L-113 -56Z',rim);
    paper('M-133 -54L-113 -52L-118 -40L-133 -41Z','#ff7254');
    paper('M105 -51L134 -48L137 -35L114 -37Z','#fff2bc');
    for(const x of [-85,85]){
      for(const [r,color] of [[24,'#171926'],[13,'#686979'],[7,'#333643']]){
        g.beginPath();g.arc(x,-24,r,0,Math.PI*2);g.fillStyle=color;g.fill();
      }
    }
    const pixels=g.getImageData(0,0,tile.width,tile.height),a=pixels.data;
    for(let i=0;i<a.length;i+=4){
      const grain=(Math.random()-.5)*35;
      for(let j=0;j<3;j++)a[i+j]+=grain;
    }
    g.putImageData(pixels,0,0);
    return tile;
  }
  const cars=[
    makeCar('#944c43','#c38a72',false),makeCar('#46667a','#839bac',true),
    makeCar('#998367','#c4af88',false),makeCar('#52665c','#90a392',true)
  ];
  function traffic(c,time,still,opacity=1){
    if(still || opacity<=0)return;
    // 远车道向右，近车道向左。同一车道始终相隔半个周期。
    for(const [lane,seconds,offset] of [[0,12.7,.32],[1,10.6,.14]]){
      for(let i=0;i<2;i++){
        const u=(time/1000/seconds+offset+i*.5)%1;
        const t=lane?1-u:u;
        // 靠近镜头时，同样的行驶距离在画面上跨过更多像素。
        // 两端在画外留出车灯的距离，循环时不会闪现。
        const x=(lane?-245:-450)+(lane?3010:2700)*(.36*t+.64*t*t);
        const roadX=Math.max(0,x);
        const bend=Math.max(0,roadX-300);
        const y=lane?301+.000059*bend*bend:295+.000019*roadX*roadX;
        const slope=lane?.000118*bend:.000038*roadX;
        // 两条车道随着弯道向左收窄，右端保留近景尺寸。
        const depth=clamp(roadX/W)**1.55;
        const z=lane?mix(.62,2.356,depth):mix(.5,1.9,depth);
        c.save();
        c.globalAlpha*=opacity;
        c.translate(x,y);c.rotate(Math.atan(slope));c.scale(lane?-z:z,z);
        function glow(x,y,w,h,color){
          c.save();c.translate(x,y);c.scale(w,h);
          const light=c.createRadialGradient(0,0,0,0,0,1);
          light.addColorStop(0,color);light.addColorStop(1,'transparent');
          c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore();
        }
        glow(0,-2,160,14,'#050611e6');
        glow(189,-4,132,15,'#ffdb895e');
        c.drawImage(cars[lane*2+i],-150,-129);
        glow(132,-41,42,30,'#ffe9a7bd');
        glow(-129,-46,24,17,'#ff57317a');
        c.restore();
      }
    }
  }

  async function load(){
    // 428-9 至 16 包含旧角色。只合成环境，角色始终单独绘制。
    for(let i=1;i<=8;i++){
      const image=new Image();
      image.src='assets/images/第五幕/428-'+i+'.png';
      try{await image.decode()}
      catch{throw new Error('第五幕素材加载失败：428-'+i+'.png')}
      const tile=document.createElement('canvas');
      tile.width=W;tile.height=[0,345,1080,548,1080,344,306,324,386][i];
      tile.getContext('2d').drawImage(image,0,-4);
      layers[i]=tile;
    }
    city(bg.getContext('2d'),1);
  }
  function city(c,p,pan=0){
    c.fillStyle='#131c32';
    c.fillRect(0,0,W,H);
    for(let i=1;i<=8;i++){
      if(i===2||i===4){
        // 地面纹理与脚底保持相同的位移。弯道的远端靠近地平线，视差较小。
        c.save();
        c.transform(1,0,pan/620,1,-pan*281/620,0);
        c.drawImage(layers[i],0,0);
        if(pan>0){
          // 横移时用同一张原画的左缘补齐画面，防止露出底色。
          c.scale(-1,1);
          c.drawImage(layers[i],0,0,740,H,-1,0,740,H);
        }
        c.restore();
      }else if(i===5){
        c.save();
        const rise=range(p,.17,.74);
        c.beginPath();c.rect(0,0,W,342);c.clip();
        c.drawImage(layers[i],0,165*(1-rise));
        c.restore();
      }else c.drawImage(layers[i],0,0);
    }
  }

  function breathe(ink,time,amount){
    const scale=.011*Math.sin(time*.0035)*amount;
    ink.translate(0,99);ink.scale(1-.45*scale,1+scale);ink.translate(0,-99);
  }
  function waiting(c,time,still,x,feet,size){
    feeding.shadow(c,x,feet,size,1);
    drawActor(c,x,feet-84*size,ink=>{
      ink.scale(size,size);
      if(!still)breathe(ink,time,1);
      shore.drawRoadTurn(ink,1);
    });
  }
  function transition(c,time,still,config,p){
    // 脚底作为推镜的锚点。先把林线换成夜景，再让铺装沿右岸推进到近景。
    const travel=range(p,.265,.735);
    const x=mix(1429,877,travel),feet=mix(911,901,travel);
    const size=startSize,zoom=mix(1,1.17/.905,travel);
    function camera(){c.translate(x,feet);c.scale(zoom,zoom);c.translate(-1429,-911)}
    if(p>=.76){
      c.drawImage(bg,0,0);
      traffic(c,time,still,range(p,.76,.98));
      waiting(c,time,still,x,feet,size);
      feeding.twilight(c,1-range(p,.18,.94));
      return;
    }
    c.drawImage(bg,0,0);
    c.save();camera();
    feeding.paint(c,time,still,config,1,true);
    c.restore();
    c.save();
    c.globalAlpha=.35*range(p,0,.58);
    c.fillStyle='#18224b';c.fillRect(0,0,W,H);
    c.restore();

    const g=shoreCtx;
    g.save();
    city(g,p,x-877);
    // 天际线和路面分别推进，右岸的石板最先被覆盖。
    const front=2190-2920*range(p,.055,.89);
    const blend=g.createLinearGradient(front-255,0,front+255,-83);
    blend.addColorStop(0,'transparent');blend.addColorStop(.5,'#0008');blend.addColorStop(1,'black');
    const sky=g.createLinearGradient(0,0,0,410);
    sky.addColorStop(0,'rgba(0,0,0,'+range(p,.015,.26)+')');
    sky.addColorStop(.65,'rgba(0,0,0,'+range(p,.08,.35)+')');
    sky.addColorStop(1,'transparent');
    m.clearRect(0,0,W,H);
    m.fillStyle=blend;m.fillRect(0,0,W,H);
    m.fillStyle=sky;m.fillRect(0,0,W,410);
    g.globalCompositeOperation='destination-in';
    g.drawImage(mask,0,0);
    g.restore();
    c.drawImage(incoming,0,0);
    waiting(c,time,still,x,feet,size);
    if(p<.515){
      c.save();camera();c.globalAlpha=1-range(p,.22,.515);
      feeding.foreground(c);c.restore();
    }
    feeding.twilight(c,1-range(p,.18,.94));
  }

  // 行走总时长的比例。滚动和按钮均在落脚处停住。
  const beats={turn:.085,land:.17,crawl:.30,away:.355,bend:.675,rest:.989};
  const stops=[0,beats.land,beats.away,1];
  const curb={x:1238,y:391};
  // 侧身图集分为俯身、交替蹬地和收腿。中间的一组首尾相同。
  function crawl(u){
    const entry=.21,exit=.77;
    const lower=range(u,0,entry),rise=range(u,exit,1);
    const cycles=clamp((u-entry)/(exit-entry));
    const position=u<entry ? 16*lower : u>=exit ? 64+16*rise : 16+48*(cycles%1);
    // 俯身时加速，最后一次前脚落地后制动。脚掌接触期按实际迈步距离推进。
    const start=.5*entry,stop=.5*(1-exit);
    const distance=u<entry ? u*u/(2*entry) :
      u>exit ? 1-start-stop-(1-u)**2/(2*(1-exit)) : u-start;
    const d=distance/(1-start-stop);
    return {frame:position/80,d,base:99-16*(lower-rise)};
  }
  function paint(c,p,still,time){
    const {turn,land,crawl:fold,away,rest}=beats;
    c.save();
    // 远处略微推近，保持路沿和小蛤蟆的接触点可见。
    const focus=range(p,away,.976),zoom=1+.74*focus;
    c.translate(-1090*focus,-52*focus);
    c.scale(zoom,zoom);
    c.drawImage(bg,0,0);
    traffic(c,time,still);
    if(p===0){
      waiting(c,time,still,877,901,startSize);
      c.restore();return;
    }
    let x=877,y=901,z=startSize,lift=0,base=84,swivel=0,breath=0;
    let name,frame;
    if(p<turn){
      name='road-turn';
      frame=1-range(p,.011,.083);
      lift=4*Math.sin(Math.PI*frame)**2;
      breath=1-range(p,0,.034);
    }else if(p<land){
      name='road-leap';
      frame=(p-turn)/(land-turn);
      const k=49*frame,d=range(k,8,38);
      lift=108*(range(k,8,23)-range(k,23,38));
      x=mix(877,1144,d);y=mix(901,894,d);
    }else if(p<fold){
      name='night-gait';
      const step=crawl((p-land)/(fold-land));
      frame=step.frame;
      const d=step.d;
      x=mix(1144,1275,d);y=mix(894,879,d);
      z=mix(startSize,startSize*1.1/1.17,d);
      base=step.base-15;
    }else if(p<away){
      name='night-pivot';
      frame=(p-fold)/(away-fold);
      const d=smooth(frame);
      x=mix(1275,1325,d);y=mix(879,852,d);
      z=startSize*mix(1.1,1.06,d)/1.17;base=mix(84,81,d);
      lift=8*Math.sin(Math.PI*frame)**2;
    }else{
      // 从进入弯道到路沿，保持同一个背向步态。每轮首尾都以双脚着地衔接。
      name='night-stride';
      const t=clamp((p-away)/(rest-away));
      const entry=.06,exit=.88,span=1-(entry+1-exit)/2;
      const run=t<entry ? t*t/(2*entry*span) :
        t>exit ? 1-(1-t)**2/(2*(1-exit)*span) : (t-entry/2)/span;
      const cycles=7*run,phase=2*Math.PI*cycles;
      frame=t===1 ? 1 : cycles%1;
      // 远处步幅随透视缩短，最后沿垂直于路沿的方向收步。
      const stride=run-.003*Math.sin(phase*2);
      const d=stride*(1.35-.35*stride);
      z=mix(startSize*1.06/1.17,farSize,d);
      x=mix(1325,curb.x,smooth(d))+370*d*(1-d)**2+4*z*Math.sin(phase);
      y=mix(852,curb.y,d);
      base=81;
      lift=4*z*Math.sin(phase)**2;
      swivel=-.027*Math.sin(phase);
      breath=range(p,rest,1);
    }
    const ground=y+15*z*range(p,turn,land)*(1-range(p,fold,away));
    feeding.shadow(c,x,ground,z,1-.60*lift/108);
    drawActor(c,x,y-base*z-lift,ink=>{
      ink.scale(z,z);ink.rotate(swivel);
      if(!still && breath)breathe(ink,time,breath);
      shore.drawNight(ink,name,frame);
    });
    c.restore();
  }
  const stopView={x:curb.x*1.74-1090,y:curb.y*1.74-52,z:farSize*1.74,zoom:1.74};
  function curbBackground(c,x,y,z,time,still,t){
    c.save();c.translate(x,y);c.scale(z,z);c.translate(-curb.x,-curb.y);
    c.drawImage(bg,0,0);
    traffic(c,time,still,1-range(t,0,.32));
    c.restore();
  }
  return {load,paint,transition,atlases,stops,beats,stopView,curbBackground};
})();
