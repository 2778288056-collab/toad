'use strict';

const crossing=(()=>{
  const W=1672,H=941,R=1920/W;
  const layer=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const background=layer(W,H);
  const reveal=layer(1920,1080);
  const start={x:306,y:573,z:toadScale/R},end={x:1540,y:592,z:start.z*.70/.83};
  const mix=(a,b,t)=>a+(b-a)*t;
  const range=(p,a,b)=>smooth((p-a)/(b-a));
  let elapsed=0,result='',car,tree,grass,crown;
  async function load(){
    const bg=background.getContext('2d');
    for(const id of [1,2,3,4,5,6,7,8,9,10,11,14]){
      const image=new Image();
      image.src='assets/images/第六幕/903D7526-83EB-4877-A29E-C3D54438DFA7-'+id+'.png';
      try{await image.decode();}
      catch{throw new Error('第六幕素材加载失败：'+id)}
      if(id===9)tree=image;
      if(id===10)grass=image;
      if(id===11)crown=image;
      if(id===14)car=image;
      else bg.drawImage(image,0,0);
    }
  }
  function reset(){elapsed=0;result='';}
  function auto(config){
    const t=elapsed/config.carArrivalMs;
    // 车轮的接地点沿同一条透视线向画面下方移动。接近镜头时屏幕速度连续加快。
    const depth=.35*t+.65*t*t+18*Math.max(0,t-.75)**3;
    const near=Math.max(0,depth-1);
    const z=1+.52*(Math.min(depth,1)+near/(1+.17*near));
    return {x:843-40*depth,y:517+196*depth,z};
  }
  function vehicle(c,v){
    // 第 14 层的最高像素在 y=234，保留车顶上方的投影直至整车出画。
    if(v.y-(517-234)*v.z>H)return;
    c.save();c.translate(v.x,v.y);c.scale(v.z,v.z);
    c.drawImage(car,-843,-517);
    c.restore();
  }
  // 转到侧视时，眼睛随着头部转出轮廓，后腿收至身下。
  // 分别绘制背部与可见的侧脸，避免眼睛与背纹在同一帧里叠印。
  const pivot=layer(256,240),side=layer(256,240);
  function profile(ink,turn){
    const k=16*turn;
    if(k<=6 || k>=11){shore.drawNight(ink,'night-pivot',1-turn);return}
    const a=range(k,6,11),b=1-a;
    const g=pivot.getContext('2d'),h=side.getContext('2d');
    g.clearRect(0,0,256,240);h.clearRect(0,0,256,240);
    g.save();g.translate(30+24*a,64*a);g.scale(1-.44*a,1-.35*a);g.translate(98,120);
    g.globalCompositeOperation='lighter';
    shore.drawNight(g,'night-pivot',(10-2*range(k,6,8))/16);
    g.restore();
    h.save();h.translate(228-27*b,7*b);h.scale(1-.34*b,1);h.translate(-100+18*b,120);
    h.globalCompositeOperation='lighter';
    shore.drawNight(h,'night-pivot',(7-2*range(k,9,11))/16);
    h.restore();
    const edge=214-199*a;
    const shade=h.createLinearGradient(edge-12,0,edge+9,0);
    shade.addColorStop(0,'transparent');shade.addColorStop(1,'#000');
    h.save();h.globalCompositeOperation='destination-in';h.fillStyle=shade;h.fillRect(0,0,256,240);h.restore();
    g.save();g.globalCompositeOperation='destination-out';
    g.globalAlpha=range(a,.86,1);g.fillRect(0,0,256,240);g.restore();
    g.drawImage(side,0,0);
    ink.drawImage(pivot,-128,-120);
  }
  function actor(c,x,y,z,angle,base,name,frame,breath=0){
    feeding.shadow(c,x,y,z,1);
    drawActor(c,x,y-base*z,ink=>{
      ink.translate(0,base*z);
      ink.scale(z,z);
      ink.rotate(angle);
      ink.scale(1-breath*.45,1+breath);
      ink.translate(0,-base);
      if(name==='night-pivot')profile(ink,1-frame);
      else shore.drawNight(ink,name,frame);
    });
  }
  // 镜头绕过路沿。两张底图共用同一个脚底坐标，过渡期间只绘制一次角色。
  function transition(c,t,still,time,config){
    reset();
    const from=night.stopView;
    const arc=Math.sin(Math.PI*t)**2;
    const x=mix(from.x,start.x*R,t),y=mix(from.y,start.y*R,t)+88*arc;
    night.curbBackground(c,x,y,from.zoom+1.62*t,time,still,t);
    const g=reveal.getContext('2d');
    const zoom=x/start.x;
    g.save();g.clearRect(0,0,1920,1080);
    g.translate(x,y);g.scale(zoom,zoom);g.translate(-start.x,-start.y);
    g.drawImage(background,0,0);vehicle(g,auto(config));g.restore();
    // 从树影一侧揭开迎面驶来的车灯。
    const edge=mix(-520,2440,range(t,.12,.87));
    const mask=g.createLinearGradient(edge-430,0,edge+430,0);
    mask.addColorStop(0,'#000');mask.addColorStop(1,'transparent');
    g.save();g.globalCompositeOperation='destination-in';
    g.fillStyle=mask;g.fillRect(0,0,1920,1080);g.restore();
    c.drawImage(reveal,0,0);
    const turn=range(t,.24,.78);
    const z=mix(from.z,start.z*R*toadSize.crossing,t);
    const breath=still?0:.011*Math.sin(time*.0035);
    actor(c,x,y,z,-.08*turn,mix(81,84,turn),'night-pivot',1-turn,breath);
  }

  // 每轮两次交替着地。将实际步幅随透视缩短，输入停止时停在支撑帧。
  const cycles=16,units=cycles+1;
  function next(p,delta,config){
    const direction=Math.sign(delta);
    const tick=Math.round(p*units-.5);
    const count=Math.max(1,Math.round(Math.abs(delta)*config.crossingSensitivity*cycles));
    const n=(p<=0?0:p>=1?cycles:tick)+direction*count;
    return n<=0?0:n>=cycles?1:(n+.5)/units;
  }
  function gait(p){
    const u=p*units;
    const lower=range(u,0,.5),rise=range(u,cycles+.5,units);
    const k=Math.max(0,Math.min(cycles,u-.5));
    const phase=k%1;
    const frame=u<.5?16*lower:u>=cycles+.5?64+16*rise:16+48*phase;
    // 前脚先探出树下的路沿，后脚跟着落到排水口右侧，再斜向对岸。
    const d=k/cycles;
    const path=d+.095*d*(1-d);
    const step=range(k,.22,1.84);
    const far=range(k,2,cycles);
    const z=start.z*(1+(.08*step-.21*far)/.83);
    const x=mix(start.x,end.x,path)+1.05*z*Math.sin(4*Math.PI*phase);
    const y=start.y+102*step+(end.y-start.y-102)*far+22*Math.sin(Math.PI*far);
    const angle=-.08+.41*(range(k,0,.73)-range(k,.73,1.97))+.08*step-.068*Math.sin(Math.PI*far);
    return {x,y,z,angle,base:84-(lower-rise),frame:frame/80};
  }
  function arrive(config){
    elapsed=config.carArrivalMs*2;
    result='safe';
  }
  // 横移期间仅画车和公路，角色与街景共用一次绘制。
  function paint(c,p,dt,still,config,time=0,roadOnly=false){
    if(p===0)reset();
    else if(result!=='hit')elapsed=Math.min(elapsed+dt*1000,config.carArrivalMs*2);
    const v=auto(config),a=gait(p);
    // 使用车头和脚底判定，投影、灯光及已驶过的车辆不参与碰撞。
    const inLane=Math.abs(a.x-v.x)<202*v.z+65*a.z;
    const gap=a.y-v.y;
    if(!result && p>0){
      if(inLane && gap<=12*a.z && gap>=-112*v.z)result='hit';
      else if(p===1)result='safe';
    }
    c.save();c.scale(R,R);
    if(result==='hit'){
      c.fillStyle='#060811';c.fillRect(0,0,W,H);c.restore();return;
    }
    c.drawImage(background,0,0);
    // 车辆驶过角色后移到前景，停在路旁的角色不会浮在引擎盖上。
    if(gap>=0)vehicle(c,v);
    const alert=inLane?1-range(gap,10,155):0;
    const breath=still?0:.011*Math.sin(time*.0035)*(1-range(p,0,.025)+range(p,.98,1));
    if(!roadOnly)actor(c,a.x,a.y,a.z*toadSize.crossing,a.angle,a.base-4*alert,'night-gait',a.frame,breath);
    if(gap<0)vehicle(c,v);
    c.restore();
  }
  return {load,arrive,paint,transition,next,reset,
    get tree(){return tree;},get grass(){return grass;},get crown(){return crown;},
    get edge(){return {x:end.x*R,y:end.y*R,z:end.z*R};},
    get result(){return result;}};
})();
