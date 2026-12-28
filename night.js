'use strict';

const night = (() => {
  const background=document.createElement('canvas');
  background.width=1920;
  background.height=1088;
  const poses=[];
  // 原画中的脚底中心、主体宽度和裁切区域。第一帧保留纸张投影。
  const bounds=[
    [877,905,240,660,610,410,400],
    [1181,887,318,1010,705,345,195],
    [1261,904,302,1098,700,330,220],
    [1298,890,296,1138,696,320,210],
    [1364,742,221,1242,558,245,200],
    [1381,676,173,1282,512,200,180],
    [1411,593,144,1326,454,170,154],
    [1441,534,102,1376,436,130,112]
  ];
  async function load(){
    const bg=background.getContext('2d');
    bg.fillStyle='#131c32';
    bg.fillRect(0,0,1920,1088);
    for(let id=1;id<=16;id++){
      const image=new Image();
      image.src='assets/images/第五幕/428-'+id+'.png';
      try{await image.decode();}
      catch{throw new Error('第五幕素材加载失败：428-'+id+'.png');}
      if(id<=8){
        bg.drawImage(image,0,0);
        continue;
      }
      const [cx,feet,width,x,y,w,h]=bounds[id-9];
      const tile=document.createElement('canvas');
      tile.width=w;tile.height=h;
      tile.getContext('2d').drawImage(image,-x,-y);
      poses.push({tile,cx:cx-x,feet:feet-y,width});
    }
  }

  // 转身、侧向移动、背向交替迈步。位置和大小沿原稿锚点插值。
  const stops=[0,.21,.29,.36,.56,.70,.86,1];
  const steps=[0,1,2,3,4,5,4,6,4,5,4,6,7];
  function walk(c,p,still){
    const i=stops.findIndex(end=>end>=p && end>0);
    const f=(p-stops[i-1])/(stops[i]-stops[i-1]);
    const t=still?f:.55*f+.45*smooth(f);
    const lerp=k=>bounds[i-1][k]*(1-t)+bounds[i][k]*t;
    const step=p<.36 ? (p<.055?0:p<.24?1:p<.31?2:3)
      : Math.round(3+9*(p-.36)/.64);
    const pose=poses[steps[step]];
    const scale=lerp(2)/pose.width;
    const stride=clamp((p-.36)/.64)*9;
    const lift=still?0:Math.sin(Math.PI*clamp(p/.29))*48+
      Math.sin(Math.PI*stride)**2*lerp(2)*.042;
    c.save();
    c.translate(lerp(0),lerp(1)-lift);
    c.scale(scale,scale);
    c.drawImage(pose.tile,-pose.cx,-pose.feet);
    c.restore();
  }
  function paint(c,p,still){
    c.save();
    c.translate(0,-4);
    c.drawImage(background,0,0);
    walk(c,p,still);
    c.restore();
  }
  return {load,paint};
})();
