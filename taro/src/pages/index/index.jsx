import React,{useEffect,useRef,useState} from 'react';
import Taro from '@tarojs/taro';
import {View,Text,Button,Input,Textarea,Picker,Canvas,Image} from '@tarojs/components';
import {localDate,SAMPLE,AUTO_LIMIT,MAX,suggestStories,buildPublishedEdition} from '../../edition';
import island from '../../assets/island.png';
import {exportPng} from './print';
import {selectPhoto} from './photos';
import './index.css';

const KEY='island-daily-v1';
const BW={paper:'#ffffff',ink:'#171717',accent:'#555555'};
const WARM={paper:'#fbf1e7',ink:'#543e32',accent:'#865139'};
const options=[['paper','纸张'],['ink','正文'],['accent','栏目']];
let nextId=0;
const asDraft=(story={})=>({section:'',title:'',body:'',photo:'',...story,key:++nextId});
const copyColor=(e)=>({...BW,...(e?.theme==='dusk'?WARM:{}),...e?.colors});
const safe=(value)=>/^#[0-9a-f]{6}$/i.test(value);
const demoEdition=()=>buildPublishedEdition({
  name:'海风日报',date:localDate(),theme:'moss',colors:BW,stories:suggestStories(SAMPLE),source:SAMPLE
});

export default function Home(){
  const [notes,setNotes]=useState('');
  const [name,setName]=useState('');
  const [date,setDate]=useState(localDate);
  const [theme,setTheme]=useState('moss');
  const [colors,setColors]=useState(BW);
  const [mode,setMode]=useState('auto');
  const [stories,setStories]=useState([]);
  const [edition,setEdition]=useState(demoEdition);
  const [demo,setDemo]=useState(true);
  const [archive,setArchive]=useState([]);
  const [history,setHistory]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [picture,setPicture]=useState('');
  const inFlight=useRef(false);
  const photoFlight=useRef(false);
  const repo=useRef([]);

  useEffect(()=>{
    try{
      const items=Taro.getStorageSync(KEY);
      if(Array.isArray(items)){
        repo.current=items.filter(e=>e && typeof e.date==='string' && Array.isArray(e.stories) && e.stories[0]?.title).slice(0,30);
        setArchive(repo.current);
      }
    }catch{}
  },[]);
  function report(text,failed=false){setStatus(text);setError(failed);}
  function changeMode(which){
    setMode(which);report('');
    if(which==='manual' && !stories.length)setStories([asDraft()]);
  }
  function updateStory(key,prop,value){setStories(current=>current.map(item=>item.key===key?{...item,[prop]:value}:item));}
  function removeStory(key){setStories(current=>current.filter(item=>item.key!==key));}
  function propose(){
    try{
      const suggested=suggestStories(notes).map(asDraft);
      setStories(suggested);report('草稿已排好，可以继续改栏目、标题、正文和照片。');
    }catch(err){report(err.message,true);}
  }
  async function insertPhoto(key){
    if(photoFlight.current)return;
    photoFlight.current=true;
    try{
      const photo=await selectPhoto();
      if(photo){updateStory(key,'photo',photo);report('照片已添加。');}
    }catch(err){report(err.message||'照片未能添加。',true);}
    finally{photoFlight.current=false;}
  }
  function restore(e){
    setEdition(e);setDate(e.date);setTheme(e.theme==='dusk'?'dusk':'moss');setNotes(e.source||'');
    setName(e.name||'');setColors(copyColor(e));setStories(e.stories.map(item=>asDraft(({section:item.section,title:item.title,body:item.body,photo:item.photo||''}))));
    setMode('manual');setDemo(false);setHistory(false);report(e.name?'':'这份旧报纸没有报头名称，再次印刷前请填写。');
  }
  function chooseTheme(which){
    setTheme(which);setColors(which==='dusk'?WARM:BW);report('');
  }
  function generate(){
    try{
      if(!name.trim())throw Error('请先给你的报纸起个名字。');
      if(options.some(([key])=>!safe(colors[key])))throw Error('颜色请使用 6 位十六进制，例如 #171717。');
      const all=stories.length?stories:(mode==='auto'?suggestStories(notes):[]);
      const next={...buildPublishedEdition({name,date,theme,colors,stories:all,source:mode==='auto'?notes:''}),id:String(Date.now())};
      const items=[next,...repo.current.filter(e=>!(e.date===next.date&&e.name===next.name&&JSON.stringify(e.colors)===JSON.stringify(next.colors)&&JSON.stringify(e.stories)===JSON.stringify(next.stories)))].slice(0,30);
      repo.current=items;setEdition(next);setArchive(items);setDemo(false);
      if(!stories.length)setStories(next.stories.map(asDraft));
      try{Taro.setStorageSync(KEY,items);report('报纸印好了，已存入往期报纸。');}
      catch{report('报纸印好了，但这台设备未能存档；请先下载 PNG。',true);}
      Taro.nextTick(()=>Taro.pageScrollTo({selector:'#preview',duration:260,fail:()=>{}}));
    }catch(err){report(err.message,true);}
  }
  async function openPng(){
    if(inFlight.current)return;
    inFlight.current=true;setExporting(true);
    try{const url=await exportPng(edition,demo?island:'');if(url)setPicture(url);}
    catch(err){Taro.showToast({title:err?.message||'图片生成失败，请重试',icon:'none'});}
    finally{inFlight.current=false;setExporting(false);}
  }
  const {paper,ink,accent}=copyColor(edition);
  return <>
    {process.env.TARO_ENV==='h5'&&<div className="mini-nav">daypress<small>微信小程序 · Taro H5 界面预览</small></div>}
    <View className="wrap">
      <View className="row top"><View><View className="brand">daypress</View><View className="micro">日报编辑部</View></View><Button className="little" onClick={()=>setHistory(!history)}>往期报纸 {archive.length}</Button></View>
      {history&&<View className="archive">
        <View className="brand">往期报纸</View>
        {!archive.length&&<View className="hint">还没有存档，印出第一张小报吧。</View>}
        {archive.map((e,i)=><Button key={e.id||i} className="archive-item" onClick={()=>restore(e)}><View>{e.name||e.stories[0].title}</View><View className="hint">{e.dateLabel} · {e.stories.length} 则</View></Button>)}
      </View>}
      <View className="hero">把今天，<Text className="hero-line">印成一张报纸。</Text></View>
      <View className="intro">今天发生的小事，也值得见报。</View>
      <View className="mode" aria-label="编辑模式">
        <Button className={'mode-btn '+(mode==='auto'?'selected':'')} onClick={()=>changeMode('auto')}>自动起草</Button>
        <Button className={'mode-btn '+(mode==='manual'?'selected':'')} onClick={()=>changeMode('manual')}>手动排版</Button>
      </View>
      <View className="paper-settings">
        <View className="label input-caption">你的报纸叫什么？ <Text className="required">必填</Text></View>
        <Input className="field name-input" value={name} onInput={e=>setName(e.detail.value)} maxlength={24} placeholder="例如：我的周末报" aria-label="报纸名称" />
        <View className="row settings-row">
          <Picker mode="date" value={date} onChange={e=>setDate(e.detail.value)}><View className="label date">日期　{date} ▾</View></Picker>
          <View className="row swatches"><Text className="label">预设</Text>
            <Button className="swatch moss" aria-label="黑白" onClick={()=>chooseTheme('moss')}>{theme==='moss'?'✓':' '}</Button>
            <Button className="swatch dusk" aria-label="暖纸" onClick={()=>chooseTheme('dusk')}>{theme==='dusk'?'✓':' '}</Button>
          </View>
        </View>
        <View className="color-row">
          {options.map(([key,label])=><View className="color-field" key={key}>
            <View className="hint">{label}</View>
            <View className="color-control"><View className="color-chip" style={{backgroundColor:safe(colors[key])?colors[key]:BW[key]}} />
              <Input className="color-value" aria-label={label+'颜色'} value={colors[key]} maxlength={7} onInput={e=>setColors(old=>({...old,[key]:e.detail.value}))} />
            </View>
          </View>)}
        </View>
      </View>
      {mode==='auto'&&<View className="auto-box">
        <View className="row"><View className="label">说说今天做了什么</View><Button className="little" onClick={()=>{setNotes(SAMPLE);report('示例已填入。');}}>填入示例</Button></View>
        <Textarea className="notes" value={notes} onInput={e=>setNotes(e.detail.value)} maxlength={-1} aria-label="今天干了什么" placeholder="写一段话，或用手机键盘的麦克风口述……" />
        <View className="row hint"><Text>可用手机键盘语音输入</Text><Text>{Array.from(notes).length} / {AUTO_LIMIT}</Text></View>
        <Button className="little draft-btn" onClick={propose}>{stories.length?'重新起草（替换栏目）':'生成可编辑草稿'}</Button>
      </View>}
      <View className="draft">
        <View className="row"><View className="label">栏目编辑</View><Button className="little" disabled={stories.length>=MAX} onClick={()=>setStories(items=>[...items,asDraft()])}>＋ 添加栏目</Button></View>
        {!stories.length&&<View className="hint empty">还没有栏目。可以先起草，也可以自己添加。</View>}
        {stories.map((item,i)=><View key={item.key} className="draft-story">
          <View className="row"><Text className="label">{i===0?'01 / 头条':String(i+1).padStart(2,'0')+' / 栏目'}</Text>
            <Button className="little" onClick={()=>removeStory(item.key)}>删除栏目</Button></View>
          <View className="input-caption hint">栏目名称</View>
          <Input className="field" value={item.section} placeholder="例如：今天的好事" maxlength={20} aria-label={'第 '+(i+1)+' 栏栏目名称'} onInput={e=>updateStory(item.key,'section',e.detail.value)} />
          <View className="input-caption hint">标题</View>
          <Input className="field" value={item.title} placeholder="给这件事一个标题" maxlength={48} aria-label={'第 '+(i+1)+' 栏标题'} onInput={e=>updateStory(item.key,'title',e.detail.value)} />
          <View className="input-caption hint">正文</View>
          <Textarea className="notes body-field" value={item.body} placeholder="想记下哪些细节？" maxlength={600} aria-label={'第 '+(i+1)+' 栏正文'} onInput={e=>updateStory(item.key,'body',e.detail.value)} />
          {!!item.photo&&<Image className="draft-photo" src={item.photo} mode="aspectFill" aria-label={'第 '+(i+1)+' 栏照片'} />}
          <View className="photo-actions"><Button className="little" onClick={()=>insertPhoto(item.key)}>{item.photo?'更换照片':'添加照片'}</Button>
            {!!item.photo&&<Button className="little" onClick={()=>updateStory(item.key,'photo','')}>移除照片</Button>}</View>
        </View>)}
      </View>
      <Button className="generate" onClick={generate}>印刷报纸　→</Button>
      <View className={'hint status '+(error?'error':'')} aria-live="polite">{status||'文字和照片留在本机。'}</View>
      <View className="row preview-label" id="preview">
        <Text className="label">{demo?'示例报纸':'报纸预览'}</Text>
        <Button className="little" onClick={openPng} loading={exporting} disabled={exporting||demo}>打开 PNG</Button>
      </View>
      <View className="paper" style={{backgroundColor:paper,color:ink}}>
        <View className="row masthead">
          <View className="paper-identity"><View className="paper-title">{edition.name||'未命名旧报纸'}</View><View className="paper-name" style={{color:accent}}>daypress</View></View>
          <View className="paper-date">{edition.date.slice(5).replace('-','/')}<View><Text>{edition.week}</Text></View></View>
        </View>
        <View className="row meta"><Text>{edition.dateLabel}</Text><Text>NO. {edition.issue}</Text></View>
        <View className="stories">
          {edition.stories.map(item=>{
            const cover=item.photo||(demo&&item.index===0?island:'');
            return <View key={item.index} className={'story '+(item.index===0?'lead':'small')}>
              <View className="mini-kicker" style={{color:accent}}>{item.index===0?'头条 / ':''}{item.section}</View>
              <View className="headline">{item.title}</View>
              <View className="body">{item.body}</View>
              {!!cover&&<Image className="story-photo" src={cover} mode="aspectFill" aria-label={item.title+'的照片'} />}
            </View>;
          })}
        </View>
        <View className="row foot"><Text>daypress</Text><Text>{edition.stories.length} 则</Text></View>
      </View>
      {process.env.TARO_ENV==='weapp'&&<Canvas type="2d" id="exportCanvas" className="export-canvas" />}
    </View>
    {process.env.TARO_ENV==='h5'&&picture&&<div className="image-preview"><div className="image-card">
      <div className="image-toolbar"><a href={picture} download={(edition.name||'daypress')+'-'+edition.date+'.png'}>下载 PNG</a><Button className="little" onClick={()=>setPicture('')}>关闭</Button></div>
      <img className="preview-img" src={picture} alt="导出的报纸" />
    </div></div>}
  </>;
}
