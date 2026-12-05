import Taro from '@tarojs/taro';

const BW={paper:'#ffffff',ink:'#171717',accent:'#555555'};
const WARM={paper:'#fbf1e7',ink:'#543e32',accent:'#865139'};
const face='"Songti SC","PingFang SC","Noto Serif CJK SC",serif';

function draw(canvas,edition,images) {
  const w=720,m=32,inner=w-2*m,ctx=canvas.getContext('2d');
  if(!ctx)throw Error('画板不可用');
  const {ink,paper:bg,accent}={...BW,...(edition.theme==='dusk'?WARM:{}),...edition.colors};
  const col=(inner-26)/2;
  function wrap(text,width){
    const lines=[];let line='';
    for(const ch of text){
      if(ch==='\n'){lines.push(line);line='';continue;}
      if(line && ctx.measureText(line+ch).width>width){lines.push(line);line=ch;}else line+=ch;
    }
    return [...lines,line];
  }
  const layouts=edition.stories.map((it,i)=>{
    const size=i===0?36:27,width=i===0?inner:col;
    ctx.font='bold 16px '+face;const kicker=wrap((i===0?'头条 / ':'')+it.section,width);
    ctx.font='bold '+size+'px '+face;const heads=wrap(it.title,width);
    ctx.font='21px '+face;const lines=wrap(it.body,width);
    const photoH=images[i]?Math.round(width*0.56):0;
    return {it,size,kicker,heads,lines,width,photoH,image:images[i],
      height:33+kicker.length*21+heads.length*(size+7)+lines.length*30+(photoH?photoH+15:0)};
  });
  const rows=[[layouts[0]]];
  for(let i=1;i<layouts.length;i+=2)rows.push(layouts.slice(i,i+2));
  const name=edition.name||'未命名旧报纸';
  ctx.font='bold 52px '+face;
  const names=wrap(name,inner-140);
  const namesTop=68, subTop=namesTop+(names.length-1)*54+37, metaTop=subTop+57, first=metaTop+21;
  const heights=rows.map(row=>Math.max(...row.map(s=>s.height)));
  const h=Math.ceil(first+heights.reduce((a,b)=>a+b,0)+56);
  const scale=Math.min(1,3800/h);
  canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
  ctx.scale(scale,scale);ctx.fillStyle=bg;ctx.fillRect(0,0,w+1,h+1);
  const line=(y,height=1)=>{ctx.fillStyle=ink;ctx.fillRect(m,y,inner,height);};
  const txt=(value,x,y,size,bold=false,align='left',color=ink)=>{
    ctx.textAlign=align;ctx.font=(bold?'bold ':'')+size+'px '+face;ctx.fillStyle=color;ctx.fillText(value,x,y);
  };
  line(24,5);
  names.forEach((segment,i)=>txt(segment,m,namesTop+i*54,52,true));
  txt(edition.date.slice(5).replace('-','/'),w-m,namesTop,39,true,'right');
  txt(edition.week,w-m,namesTop+22,16,false,'right',accent);
  txt('DAYPRESS',m,subTop,18,true,'left',accent);
  line(subTop+17,2);txt(edition.dateLabel,m,metaTop,16);
  txt('NO. '+edition.issue,w-m,metaTop,16,true,'right');
  function cover(image,x,y,width,height){
    const iw=image.width||image.naturalWidth,ih=image.height||image.naturalHeight;
    if(!iw||!ih){ctx.drawImage(image,x,y,width,height);return;}
    const ratio=Math.max(width/iw,height/ih),sw=width/ratio,sh=height/ratio;
    ctx.drawImage(image,(iw-sw)/2,(ih-sh)/2,sw,sh,x,y,width,height);
  }
  let y=first;
  rows.forEach((row,i)=>{
    line(y);
    row.forEach((a,j)=>{
      const x=m+j*(col+26);let cy=y+25;
      a.kicker.forEach(t=>{txt(t,x,cy,16,true,'left',accent);cy+=21;});
      cy+=a.size-13;
      a.heads.forEach(t=>{txt(t,x,cy,a.size,true);cy+=a.size+7;});
      cy+=21-a.size;
      a.lines.forEach(t=>{txt(t,x,cy,21);cy+=30;});
      if(a.image)cover(a.image,x,cy-9,a.width,a.photoH);
    });
    y+=heights[i];
  });
  line(y+4,2);txt('DAYPRESS',m,y+34,17,true);
  txt(edition.stories.length+' 则',w-m,y+34,17,true,'right');
  return {w:canvas.width,h:canvas.height};
}

function loadArt(image,src){
  return new Promise((resolve,reject)=>{
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(Error('无法读取照片，请重新选图。'));
    image.src=src;
  });
}
function normalizeAsset(s){
  if(/^[a-z][\w+.-]*:/i.test(s)||s.startsWith('/'))return s;
  return '/'+s.replace(/^\.\//,'');
}

export async function exportPng(edition,demoCover=''){
  const photos=edition.stories.map((s,i)=>s.photo||(i===0?demoCover:''));
  if(process.env.TARO_ENV==='h5'){
    const canvas=document.createElement('canvas');
    const images=await Promise.all(photos.map(src=>src?loadArt(new Image(),src):null));
    draw(canvas,edition,images);
    return canvas.toDataURL('image/png');
  }
  const canvas=await new Promise((resolve,reject)=>{
    Taro.createSelectorQuery().select('#exportCanvas').node(res=>res?.node?resolve(res.node):reject(Error('画板不可用'))).exec();
  });
  const images=await Promise.all(photos.map(src=>src?loadArt(canvas.createImage(),normalizeAsset(src)):null));
  const {w,h}=draw(canvas,edition,images);
  const {tempFilePath}=await Taro.canvasToTempFilePath({canvas,x:0,y:0,width:w,height:h,destWidth:w,destHeight:h,fileType:'png'});
  await Taro.previewImage({current:tempFilePath,urls:[tempFilePath]});
  return null;
}
