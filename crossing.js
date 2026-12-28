'use strict';

const crossing=(()=>{
  const background=document.createElement('canvas');
  background.width=1672;
  background.height=941;
  const images=[];
  let elapsed=0, result='';
  async function load(){
    const bg=background.getContext('2d');
    for(let id=1;id<=14;id++){
      const image=new Image();
      image.src='assets/images/第六幕/903D7526-83EB-4877-A29E-C3D54438DFA7-'+id+'.png';
      try{await image.decode();}
      catch{throw new Error('第六幕素材加载失败：'+image.src);}
      if(id<=11)bg.drawImage(image,0,0);
      else images[id]=image;
    }
  }
  function reset(){elapsed=0;result='';}
  function paint(c,p,dt,still,config){
    if(p===0)reset();
    if(p>0 && !result)elapsed=Math.min(elapsed+dt*1000,config.carArrivalMs*2);
    const time=elapsed/config.carArrivalMs;
    const travel=.65*p+.35*smooth(p);
    const x=800+740*travel,y=710-119*travel;
    const size=.87-.23*travel;
    // 车头和蛤蟆脚底使用同一原画坐标系，灯光和透明投影不参与碰撞。
    const approach=.35*time+.65*time*time;
    const front=517+196*approach;
    const scale=1+.52*approach;
    // 错车后驶出近景，避免在路边停留时汽车无限放大。
    const carX=843-100*approach-670*Math.max(0,approach-1)**2;
    const inLane=Math.abs(x-carX)<202*scale+55*size;
    if(!result){
      if(front>=y-12*size && inLane)result='hit';
      else if(p===1)result='safe';
    }
    c.save();
    const ratio=c.canvas.width/background.width;
    c.scale(ratio,ratio);
    if(result==='hit'){
      c.fillStyle='black';
      c.fillRect(0,0,1672,941);
      c.restore();
      return;
    }
    c.drawImage(background,0,0);
    if(carX+340*scale>0){
      c.save();
      c.translate(carX,front);
      c.scale(scale,scale);
      c.drawImage(images[14],-843,-517);
      c.restore();
    }
    const alarm=!result && inLane && front>y-90;
    const step=still?0:Math.sin(p*Math.PI*8)**2;
    c.translate(x,y-14*step);
    c.scale(size,size);
    c.drawImage(images[alarm?13:12],-820,-710);
    c.restore();
  }
  return {load,paint,reset,get result(){return result;}};
})();
