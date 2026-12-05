import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Image,Keyboard,Platform,Pressable,SafeAreaView,ScrollView,StatusBar,StyleSheet,Text,TextInput,View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import {manipulateAsync,SaveFormat} from 'expo-image-manipulator';
import {captureRef,releaseCapture} from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
const {suggestStories,buildPublishedEdition,PALETTES,localDate,MAX,AUTO_LIMIT}=require('./edition.cjs');
const storageKey='island-daily-v1', sample='上午做完一套数学卷，下午去河边散步，晚上和朋友玩了一局游戏。';
const blank=()=>({section:'',title:'',body:'',photo:''}), paperKeys={paper:'纸张颜色',ink:'文字颜色',accent:'栏目强调色'};
const idFor=e=>JSON.stringify([e.name,e.date,e.stories,e.colors]);
const serif=Platform.OS==='ios'?'Georgia':'serif';
function Button({children,onPress,primary=false,disabled=false,label}){return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.button,primary&&s.primary,disabled&&s.disabled]}><Text style={[s.buttonText,primary&&s.primaryText]}>{children}</Text></Pressable>;}
function Input({label,value,onChangeText,multiline=false,maxLength,placeholder,style}){return <View style={[s.field,style]}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} style={[s.input,multiline&&s.multiline]} value={value} onChangeText={onChangeText} multiline={multiline} maxLength={maxLength} placeholder={placeholder} placeholderTextColor="#737373" autoCapitalize="none" textAlignVertical={multiline?'top':'center'}/></View>;}
function Newspaper({edition,innerRef}){const {paper,ink,accent}=edition.colors;return <View ref={innerRef} collapsable={false} style={[s.paper,{backgroundColor:paper,borderColor:ink+'33'}]}>
 <View style={[s.masthead,{borderColor:ink}]}><Text style={[s.paperTitle,{color:ink}]}>{edition.name}</Text><Text style={[s.paperDate,{color:accent}]}>{edition.dateLabel} · {edition.week}</Text></View>
 {edition.stories.map((item,i)=><View key={i} style={[s.paperStory,i>0&&{borderTopWidth:1,borderTopColor:ink+'33'}]}><Text style={[s.paperKicker,{color:accent}]}>{item.section}</Text><Text style={[s.paperHeadline,{color:ink},i===0&&s.paperLead]}>{item.title}</Text>
 {!!item.photo&&<Image accessibilityLabel={item.title+'的配图'} source={{uri:item.photo}} style={s.paperPhoto} resizeMode="cover"/>}<Text style={[s.paperBody,{color:ink}]}>{item.body}</Text></View>)}
 <Text style={[s.paperFooter,{color:accent,borderTopColor:ink}]}>{edition.stories.length} 则记录</Text></View>;}
export default function App(){
 const [mode,setMode]=useState('auto'),[name,setName]=useState(''),[date,setDate]=useState(localDate),[notes,setNotes]=useState(''),[theme,setTheme]=useState('moss'),[colors,setColors]=useState({...PALETTES.moss}),[stories,setStories]=useState([]),[archive,setArchive]=useState([]),[history,setHistory]=useState(false),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const paper=useRef(null),archiveRef=useRef([]),scroll=useRef(null),previewOffset=useRef(0);
 const result=useMemo(()=>{try{return {edition:buildPublishedEdition({name,date:date.trim(),theme,colors,stories,source:notes})};}catch(e){return {error:e.message};}},[name,date,theme,colors,stories,notes]);
 useEffect(()=>{let mounted=true;AsyncStorage.getItem(storageKey).then(raw=>{if(mounted&&raw&&!archiveRef.current.length){const a=JSON.parse(raw);if(Array.isArray(a)){archiveRef.current=a.filter(e=>e&&Array.isArray(e.stories)&&e.stories.length);setArchive(archiveRef.current);}}}).catch(()=>{});return()=>{mounted=false;};},[]);
 function changeMode(next){setMode(next);setStatus('');if(next==='manual'&&!stories.length)setStories([blank()]);}
 function update(index,key,value){setStories(old=>old.map((s,i)=>i===index?{...s,[key]:value}:s));}
 function move(index,delta){setStories(old=>{const copy=[...old],next=index+delta;if(next<0||next>=copy.length)return old;[copy[index],copy[next]]=[copy[next],copy[index]];return copy;});}
 function generate(){try{const next=suggestStories(notes);if(stories.some(x=>x.title||x.body||x.photo)){Alert.alert('替换当前栏目？','报纸名、日期和颜色会保留。',[{text:'取消',style:'cancel'},{text:'替换',onPress:()=>{setStories(next);setStatus('已生成栏目，可以继续编辑。');}}]);}
 else {setStories(next);setStatus('已生成栏目，可以继续编辑。');}Keyboard.dismiss();}catch(e){setStatus(e.message);}}
 async function selectPhoto(index){
  setBusy(true);
  try{const pick=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:1});if(pick.canceled||!pick.assets[0])return;
    const img=pick.assets[0];let output;
    for(const width of [950,720,500]){
      const resize={width:Math.min(img.width||width,width)};
      output=await manipulateAsync(img.uri,[{resize}],{base64:true,compress:.65,format:SaveFormat.JPEG});
      if(output.base64&&output.base64.length<240000)break;
    }
    if(!output?.base64||output.base64.length>=240000)throw Error('照片太大，请换一张。');
    update(index,'photo','data:image/jpeg;base64,'+output.base64);setStatus('');
  }catch(e){setStatus(e.message||'无法读取照片。');}finally{setBusy(false);}
 }
 function restore(e){setName(e.name||'');setDate(e.date||localDate());setNotes(e.source||'');setTheme(e.theme==='dusk'?'dusk':'moss');setColors(e.colors||{...PALETTES[e.theme==='dusk'?'dusk':'moss']});setStories(e.stories.map(x=>({...blank(),...x})));setMode('manual');setHistory(false);setStatus(e.name?'已打开存档。':'旧报纸已恢复，请填写报纸名。');}
 async function save(){
  if(!result.edition){setStatus(result.error);return;}
  Keyboard.dismiss();
  const prior=archiveRef.current,entries=[result.edition,...prior.filter(x=>idFor(x)!==idFor(result.edition))].slice(0,30);
  const full=JSON.stringify(entries).length<1450000;
  const saved=full?entries:[{...result.edition,stories:result.edition.stories.map(s=>({...s,photo:''}))},...entries.slice(1)];
  try{
    const json=JSON.stringify(saved);
    if(json.length>=1450000)throw Error('storage full');
    await AsyncStorage.setItem(storageKey,json);archiveRef.current=saved;setArchive(saved);
    setStatus(full?'报纸已保存。':'本机空间有限，本次存档只保留文字；请导出 PNG 留住照片。');
    requestAnimationFrame(()=>scroll.current?.scrollTo({y:previewOffset.current,animated:true}));
  }catch{setStatus('未能存档，原有报纸未改动。当前报纸可以从预览导出。');}
 }
 async function share(){if(!result.edition||busy)return;setBusy(true);let uri;
  try{if(!await Sharing.isAvailableAsync())throw Error('此设备不支持分享。');uri=await captureRef(paper.current,{format:'png',result:'tmpfile'});await Sharing.shareAsync(uri,{mimeType:'image/png',UTI:'public.png',dialogTitle:'分享报纸'});}
  catch(e){setStatus(e.message||'未能导出 PNG。');}finally{if(uri)releaseCapture(uri);setBusy(false);}
 }
 return <SafeAreaView style={s.root}><StatusBar barStyle="dark-content" backgroundColor="#fff"/><ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
  <View style={s.row}><Text style={s.brand}>daypress</Text><Button onPress={()=>setHistory(v=>!v)}>往期报纸 {archive.length}</Button></View>
  {history&&<View style={s.card}><Text style={s.heading}>往期报纸</Text>{archive.length?archive.map((e,i)=><Button key={i} onPress={()=>restore(e)}>{e.name||'旧报纸'} · {e.dateLabel}</Button>):<Text style={s.muted}>还没有保存的报纸。</Text>}</View>}
  <Text style={s.hero}>编辑今天的报纸</Text>
  <Input label="报纸名（必填）" value={name} onChangeText={setName} maxLength={24} placeholder="给这份报纸取个名字"/>
  <Input label="日期（YYYY-MM-DD）" value={date} onChangeText={setDate} maxLength={10}/>
  <View style={s.row}><Button primary={mode==='auto'} onPress={()=>changeMode('auto')}>自动生成</Button><Button primary={mode==='manual'} onPress={()=>changeMode('manual')}>从空白开始</Button></View>
  {mode==='auto'&&<View style={s.card}><Input label="今天发生了什么" value={notes} onChangeText={setNotes} maxLength={AUTO_LIMIT} multiline placeholder="可以直接写一段话，也可以用手机键盘的语音输入"/><View style={s.row}><Button onPress={()=>setNotes(sample)}>填入示例</Button><Button onPress={generate}>生成栏目</Button></View></View>}
  <View style={s.card}><View style={s.row}><Text style={s.heading}>颜色</Text><View style={s.inline}>{Object.keys(PALETTES).map(t=><Button key={t} onPress={()=>{setTheme(t);setColors({...PALETTES[t]});}}>{t==='moss'?'白纸':'暖纸'}</Button>)}</View></View>{Object.keys(paperKeys).map(k=><Input key={k} label={paperKeys[k]} value={colors[k]||''} onChangeText={value=>setColors(c=>({...c,[k]:value}))} maxLength={7} placeholder="#ffffff"/>)}</View>
  {stories.map((story,i)=><View style={s.card} key={i}><View style={s.row}><Text style={s.heading}>栏目 {i+1}</Text><View style={s.inline}><Button label="上移栏目" disabled={!i||busy} onPress={()=>move(i,-1)}>↑</Button><Button label="下移栏目" disabled={i===stories.length-1||busy} onPress={()=>move(i,1)}>↓</Button><Button disabled={busy} onPress={()=>setStories(list=>list.filter((_,j)=>j!==i))}>删除</Button></View></View>
   <Input label="栏目名" value={story.section} onChangeText={v=>update(i,'section',v)} maxLength={20} placeholder="例如：生活"/>
   <Input label="标题" value={story.title} onChangeText={v=>update(i,'title',v)} maxLength={48}/>
   <Input label="正文" value={story.body} onChangeText={v=>update(i,'body',v)} maxLength={600} multiline/>
   {!!story.photo&&<Image accessibilityLabel="已选照片" source={{uri:story.photo}} resizeMode="cover" style={s.thumb}/>}
   <View style={s.row}><Button disabled={busy} onPress={()=>selectPhoto(i)}>{story.photo?'更换照片':'添加照片'}</Button>{!!story.photo&&<Button onPress={()=>update(i,'photo','')}>移除照片</Button>}</View></View>)}
  {stories.length<MAX&&<Button disabled={busy} onPress={()=>setStories(list=>[...list,blank()])}>＋ 添加栏目</Button>}
  <View style={[s.row,s.save]}><Button primary onPress={save}>保存报纸</Button><Button disabled={!result.edition||busy} onPress={share}>分享 PNG</Button></View>
  <Text accessibilityLiveRegion="polite" style={s.muted}>{status||'报纸和照片保存在本机。'}</Text>
  <View onLayout={e=>{previewOffset.current=e.nativeEvent.layout.y;}} style={s.preview}><Text style={s.heading}>报纸预览</Text>{result.edition?<Newspaper edition={result.edition} innerRef={paper}/>:<Text style={s.muted}>填好报纸名和至少一个栏目后，就能看到预览。</Text>}</View>
 </ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#fff',paddingTop:Platform.OS==='android'?(StatusBar.currentHeight||0):0},content:{padding:18,paddingBottom:44,width:'100%',maxWidth:620,alignSelf:'center',gap:11},row:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},inline:{flexDirection:'row',alignItems:'center',gap:4},brand:{fontSize:19,fontWeight:'800',color:'#161616'},hero:{fontSize:29,fontWeight:'800',color:'#141414',marginTop:8},heading:{fontSize:15,fontWeight:'750',color:'#171717'},field:{gap:5,marginVertical:4},label:{fontSize:12,fontWeight:'700',color:'#242424'},input:{backgroundColor:'#fff',borderColor:'#d6d6d6',borderWidth:1,borderRadius:6,paddingHorizontal:10,paddingVertical:8,color:'#171717',fontSize:14},multiline:{minHeight:85},card:{borderColor:'#e2e2e2',borderWidth:1,borderRadius:8,padding:12,gap:8},button:{paddingHorizontal:10,paddingVertical:8,borderColor:'#d7d7d7',borderWidth:1,borderRadius:6,minHeight:36,alignItems:'center',justifyContent:'center',backgroundColor:'#fff'},buttonText:{fontSize:12,fontWeight:'700',color:'#191919'},primary:{backgroundColor:'#141414',borderColor:'#141414'},primaryText:{color:'#fff'},disabled:{opacity:.4},muted:{fontSize:12,color:'#606060'},thumb:{width:108,height:70,borderRadius:4},save:{marginTop:2},preview:{gap:8,borderTopWidth:1,borderTopColor:'#e3e3e3',paddingTop:12},paper:{borderWidth:1,padding:16},masthead:{borderTopWidth:3,borderBottomWidth:1,paddingVertical:12},paperTitle:{fontFamily:serif,fontSize:31,fontWeight:'900'},paperDate:{fontSize:11,marginTop:6},paperStory:{gap:5,paddingVertical:10},paperKicker:{fontSize:11,fontWeight:'750'},paperHeadline:{fontFamily:serif,fontWeight:'900',fontSize:19},paperLead:{fontSize:24},paperBody:{fontFamily:serif,fontSize:15,lineHeight:23},paperPhoto:{width:'100%',height:undefined,aspectRatio:2},paperFooter:{borderTopWidth:1,paddingTop:7,fontSize:11}});
