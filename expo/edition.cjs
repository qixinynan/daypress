'use strict';
const LIMIT=360, MAX=6;
const sections=[
 ['学习版','✎',/学习|复习|上课|听课|作业|刷题|考试|模考|数学|卷子|看书|读书|背词|图书馆|做题/],
 ['工作版','▤',/开会|项目|工作|代码|上线|写稿|开发|修了|交付|加班/],
 ['运动版','⚑',/散步|跑步|骑车|骑行|健身|打球|游泳|快走|瑜伽|锻炼/],
 ['美食版','☕',/咖啡|午饭|晚饭|早餐|火锅|奶茶|蛋糕|拉面|做饭|吃了|喝了/],
 ['闲趣版','✿',/游戏|动森|宝可梦|电影|追剧|听歌|画画|公园|逛街|拍照|夕阳|明日方舟/]];
const chars=s=>Array.from(s);
function clip(s,n){const a=chars(s);return a.length>n?a.slice(0,n-1).join('')+'…':s;}
function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function makeEdition(input, opts={}) {
 if(typeof input!=='string') throw new Error('请先写下今天做了什么。');
 const source=input.trim();
 if(chars(source).length>LIMIT) throw new Error('今天的投稿最多 '+LIMIT+' 字。');
 const events=source.split(/[\r\n。！？!?；;]+/u).map(s=>s.trim().replace(/^(?:[-•·]\s*|[0-9]{1,2}[.、]\s*)/u,'').trim()).filter(s=>/[\p{L}\p{N}\p{S}]/u.test(s));
 if(!events.length) throw new Error('写一件今天发生的小事，就可以出报。');
 if(events.length>MAX) throw new Error('一张报纸最多收录 '+MAX+' 条，请合并几条再印。');
 const day=opts.date||localDate(), parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
 if(!parts) throw new Error('请选择有效日期。');
 const [,y,m,d]=parts, dt=new Date(+y,+m-1,+d,12);
 if(localDate(dt)!==day) throw new Error('请选择有效日期。');
 const theme=opts.theme==='dusk'?'dusk':'moss';
 const stories=events.map((body,index)=>{
   const matched=sections.find(x=>x[2].test(body))||['岛民随记','✦'];
   const phrase=body.replace(/^(今天|上午|下午|早上|中午|晚上|傍晚|刚刚|然后)[，、：: ]*/u,'')||body;
   const headline=phrase.split(/[，,、：:]/u)[0].trim()||phrase;
   return {index,section:matched[0],symbol:matched[1],title:clip(headline,index===0?23:17),body};
 });
 return {date:day,dateLabel:y+' 年 '+Number(m)+' 月 '+Number(d)+' 日',week:'星期'+'日一二三四五六'[dt.getDay()],issue:m+d,theme,source,stories};
}
const SAMPLE='上午做完一套数学卷，把最难的两题重新算了一遍。\n下午去河边散了步，顺手拍了张夕阳。\n晚上和朋友打了一局游戏，喝了杯热拿铁。';


const AUTO_LIMIT=1200;
const PALETTES={
  moss:{paper:'#ffffff',ink:'#1a1a1a',accent:'#484848'},
  dusk:{paper:'#fbf1e7',ink:'#543e32',accent:'#865139'}
};
function suggestStories(notes){
  const source=typeof notes==='string'?notes.trim():'';
  if(!source)throw new Error('先写下或口述今天发生的事。');
  if(chars(source).length>AUTO_LIMIT)throw new Error('自动生成最多 '+AUTO_LIMIT+' 字。');
  const events=source
    .replace(/[，,]\s*(?=(?:早上|上午|中午|下午|傍晚|晚上|夜里|后来|最后|然后))/gu,'；')
    .split(/[\r\n。！？!?；;]+/u)
    .map(s=>s.trim().replace(/^(?:[-•·]\s*|\d{1,2}[.、]\s*)/u,'').trim())
    .filter(s=>/[\p{L}\p{N}\p{S}]/u.test(s));
  if(!events.length)throw new Error('至少写一件事，才能自动生成栏目。');
  let groups=events.length>MAX?[...events.slice(0,MAX-1),events.slice(MAX-1).join('。')]:events;
  if(groups.some(s=>chars(s).length>600))throw new Error('一则正文最长 600 字，请把原文分成更短的段落。');
  return groups.map((body,index)=>{
    const matched=sections.find(x=>x[2].test(body));
    const phrase=body.replace(/^(今天|上午|下午|早上|中午|晚上|傍晚|夜里|刚刚|后来|最后|然后)[，、：: ]*/u,'')||body;
    return {section:matched?.[0]||'日常',title:clip(phrase.split(/[，,、：:]/u)[0].trim()||phrase,index===0?28:22),body,photo:''};
  });
}
function clean(value,max,label){
  const s=typeof value==='string'?value.trim():'';
  if(!s||chars(s).length>max)throw new Error(label+'需填写，最多 '+max+' 字。');
  return s;
}
function validatedPhoto(photo){
  if(photo===undefined||photo===null||photo==='')return '';
  if(typeof photo!=='string'||photo.length>3500000)throw new Error('照片过大或格式不受支持。');
  const isData=/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo);
  const isLocal=/^(?:(?:wxfile|file):\/\/|https?:\/\/(?:usr|tmp)\/|_doc\/)[^\s<>"']+$/i.test(photo);
  if(!isData&&!isLocal)throw new Error('请选择本机的 JPEG、PNG 或 WebP 照片。');
  return photo;
}
function buildPublishedEdition(opts={}){
  const name=clean(opts.name,24,'报纸名');
  const theme=opts.theme==='dusk'?'dusk':'moss';
  const colors={...PALETTES[theme]};
  for(const key of Object.keys(colors)){
    const input=opts.colors?.[key];
    if(input===undefined||input==='')continue;
    if(typeof input!=='string'||!/^#[0-9a-f]{6}$/i.test(input))throw new Error('颜色请用 #RRGGBB 格式，例如 #ffffff。');
    colors[key]=input.toLowerCase();
  }
  if(!Array.isArray(opts.stories)||!opts.stories.length||opts.stories.length>MAX)throw new Error('一份报纸需要 1 至 '+MAX+' 个栏目。');
  if(typeof opts.date!=='string'||!opts.date)throw new Error('请选择有效日期。');
  const {date,dateLabel,week,issue}=makeEdition('今日', {date:opts.date,theme});
  const stories=opts.stories.map((story,index)=>{
    const body=clean(story?.body,600,'第 '+(index+1)+' 栏正文');
    const section=clean(story?.section,20,'第 '+(index+1)+' 栏栏目名');
    const title=clean(story?.title,48,'第 '+(index+1)+' 栏标题');
    return {index,section,title,body,photo:validatedPhoto(story?.photo),symbol:''};
  });
  const source=typeof opts.source==='string'?Array.from(opts.source.trim()).slice(0,AUTO_LIMIT).join(''):'';
  return {name,colors,date,dateLabel,week,issue,theme,source,stories};
}
module.exports={makeEdition,localDate,SAMPLE,LIMIT,MAX,AUTO_LIMIT,PALETTES,suggestStories,buildPublishedEdition};
