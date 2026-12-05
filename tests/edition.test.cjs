const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {makeEdition,localDate,SAMPLE}=require('../shared/edition.cjs');
const opts={date:'2026-12-05',theme:'dusk'};
test('head and columns preserve the user’s events and order',()=>{
 const e=makeEdition('上午数学卷写完了，订正两题。\n下午去河边散步！\n晚上和朋友打游戏。',opts);
 assert.deepEqual(e.stories.map(x=>x.section),['学习版','运动版','闲趣版']);
 assert.equal(e.stories[0].title,'数学卷写完了');
 assert.equal(e.stories[2].body,'晚上和朋友打游戏');
 assert.equal(e.week,'星期六');assert.equal(e.issue,'1205');assert.equal(e.theme,'dusk');
});
test('validates empty, oversized, too many events and calendar input',()=>{
 for(const s of ['  ',';;;！！','。 \n ？'])assert.throws(()=>makeEdition(s),/小事/);
 assert.throws(()=>makeEdition('岛'.repeat(361)),/360/);
 assert.throws(()=>makeEdition('读书\n'.repeat(7)),/6/);
 assert.throws(()=>makeEdition(SAMPLE,{date:'2026-02-29'}),/日期/);
 assert.equal(makeEdition(SAMPLE,{date:'2028-02-29'}).week,'星期二');
 assert.equal(localDate(new Date(2026,11,4,23)),'2026-12-04');
});
test('keeps all submitted body text, clips titles by code point',()=>{
 const p='🎉'.repeat(360);
 const e=makeEdition(p,opts);
 assert.equal(Array.from(e.stories[0].title).length,23);assert.equal(e.stories[0].body,p);
 assert.equal(makeEdition('<b>我今天写了一个标签</b>',opts).stories[0].body,'<b>我今天写了一个标签</b>');
});
test('Expo bundled engine matches the shared source',()=>{
 const original=fs.readFileSync('shared/edition.cjs','utf8');
 assert.equal(fs.readFileSync('expo/edition.cjs','utf8'),original);
 assert.deepEqual(require('../expo/edition.cjs').makeEdition(SAMPLE,opts),makeEdition(SAMPLE,opts));
});
const {suggestStories,buildPublishedEdition,PALETTES}=require('../shared/edition.cjs');
test('auto splits a spoken paragraph but never sets the newspaper name or invents copy',()=>{
 const draft=suggestStories('上午做数学卷，下午去了公园，晚上喝了咖啡。');
 assert.equal(draft.length,3);assert.equal(draft[0].body,'上午做数学卷');
 assert.equal(draft[2].title,'喝了咖啡');assert.equal(draft[2].photo,'');
 assert.throws(()=>buildPublishedEdition({date:'2026-12-05',name:' ',stories:draft}),/报纸名/);
 const edition=buildPublishedEdition({date:'2026-12-05',name:'我的周六刊',stories:draft});
 assert.equal(edition.name,'我的周六刊');
 assert.deepEqual(edition.colors,PALETTES.moss);
});
test('manual and edited editions preserve colors, names, content, and local data only',()=>{
 const draft={name:'收藏日报',date:'2026-12-05',colors:{paper:'#FAFAFA',accent:'#252525'},stories:[{section:'图文',title:'公园',body:'留下了一张照片',photo:'data:image/png;base64,aaaa'}]};
 const edition=buildPublishedEdition(draft);
 assert.equal(edition.colors.paper,'#fafafa');assert.equal(edition.colors.accent,'#252525');
 assert.equal(edition.stories[0].photo,draft.stories[0].photo);assert.equal(edition.stories[0].section,'图文');
 assert.throws(()=>buildPublishedEdition({...draft,stories:[{...draft.stories[0],photo:'https://example.com/tracker.png'}]}),/本机/);
 assert.throws(()=>buildPublishedEdition({...draft,stories:[{...draft.stories[0],photo:'data:image/svg+xml;base64,aaaa'}]}),/本机/);
 assert.throws(()=>buildPublishedEdition({...draft,colors:{paper:'red'}}),/RRGGBB/);
 assert.throws(()=>buildPublishedEdition({...draft,stories:[{...draft.stories[0],body:''}]}),/正文/);
});
test('automatic grouping preserves all text when input has more segments than slots',()=>{
 const text=Array.from({length:8},(_,i)=>'事件'+(i+1)).join('。');
 const d=suggestStories(text);
 assert.equal(d.length,6);assert.equal(d[5].body,'事件6。事件7。事件8');
});
