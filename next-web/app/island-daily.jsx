'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import core from '../lib/edition.generated.cjs';
import { exportPng } from '../lib/export-png';
import { compressPhoto, isPhoto } from '../lib/photo';

const { makeEdition, localDate, SAMPLE, MAX, AUTO_LIMIT, suggestStories, buildPublishedEdition } = core;
const STORAGE = 'island-daily-v1';
const DEFAULTS = { paper: '#ffffff', ink: '#1a1a1a', accent: '#484848' };
const PRESETS = [
  ['白纸', DEFAULTS],
  ['米白', { paper: '#fbf1e7', ink: '#543e32', accent: '#865139' }],
  ['淡蓝', { paper: '#eaf2f5', ink: '#183340', accent: '#345d6d' }],
  ['浅绿', { paper: '#ecf2e7', ink: '#25342b', accent: '#43614b' }],
];
const HEX = /^#[\da-f]{6}$/i;
const fields = [['paper', '纸张'], ['ink', '正文'], ['accent', '版面标签']];
const cleanPhoto = (p) => isPhoto(p) ? p : '';
const blank = (id) => ({ id, section: '', title: '', body: '', photo: '' });

function palette(issue) {
  const fallback = issue?.theme === 'dusk' ? PRESETS[1][1] : DEFAULTS;
  return Object.fromEntries(fields.map(([key]) => [key, HEX.test(issue?.colors?.[key]) ? issue.colors[key] : fallback[key]]));
}

function loadArchive() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.slice(0, 30).flatMap((item) => {
      try {
        if (!item?.name) {
          return [{ ...makeEdition(item.source, { date: item.date, theme: item.theme }), name: '小岛日报', colors: palette(item) }];
        }
        return [buildPublishedEdition({
          name: item.name, date: item.date, theme: item.theme, colors: palette(item), source: item.source,
          stories: item.stories.map((s) => ({ section: s.section, title: s.title, body: s.body, photo: cleanPhoto(s.photo) })),
        })];
      } catch { return []; }
    });
  } catch { return []; }
}

const signature = (issue) => JSON.stringify([issue.name, issue.date, issue.colors, issue.stories]);
function saveArchive(issue, archive) {
  const fingerprint = signature(issue);
  const older = archive.filter((item) => signature(item) !== fingerprint).slice(0, 29);
  const complete = [issue, ...older];
  try {
    localStorage.setItem(STORAGE, JSON.stringify(complete));
    return { outcome: 'full', records: complete };
  } catch {
    // Never remove photos from an older edition in order to save a new one.
    if (!issue.stories.some((s) => s.photo)) return { outcome: 'none', records: archive };
    try {
      const textOnly = { ...issue, stories: issue.stories.map((s) => ({ ...s, photo: '' })) };
      const records = [textOnly, ...older.filter((item) => signature(item) !== signature(textOnly))];
      localStorage.setItem(STORAGE, JSON.stringify(records));
      return { outcome: 'text', records };
    } catch { return { outcome: 'none', records: archive }; }
  }
}

function Story({ story, lead = false }) {
  return <section className={lead ? 'lead' : 'column'}>
    <div className="kicker">{lead ? '头条 · ' : ''}{story.section || '随记'}</div>
    {lead ? <h2>{story.title || '尚未填写标题'}</h2> : <h3>{story.title || '尚未填写标题'}</h3>}
    <p className="body">{story.body}</p>
    {!lead && cleanPhoto(story.photo) && <img className="article-photo" src={story.photo} alt={story.title + '的照片'} />}
  </section>;
}

function Newspaper({ issue, sample }) {
  const colors = palette(issue);
  const lead = issue.stories[0] || {};
  const leadPhoto = cleanPhoto(lead.photo);
  const art = leadPhoto || (sample ? './island.svg' : '');
  return <article id="paper" className="paper" style={{ '--paper': colors.paper, '--print': colors.ink, '--accent': colors.accent }}>
    <header className="paper-header flex items-end justify-between">
      <div><div className="paper-title">{issue.name || '未命名报纸'}</div><p className="edition">个人生活记录</p></div>
      <div className="paper-date"><strong>{issue.date.slice(5).replace('-', '/')}</strong><span>{issue.date.slice(0, 4)} · {issue.week}</span></div>
    </header>
    <div className={'lead-row' + (art ? '' : ' no-art')}>
      <Story story={lead} lead />
      {art && <img className={'art' + (leadPhoto ? ' user-photo' : '')} src={art} alt={leadPhoto ? '头条照片' : '一座海边小岛的插画'} />}
    </div>
    {issue.stories.length > 1 && <div className="columns grid grid-cols-2">
      {issue.stories.slice(1).map((story, index) => <Story key={index} story={story} />)}
    </div>}
    <footer className="paper-footer flex items-center justify-between"><span>{issue.dateLabel}</span><span>{issue.stories.length} 则记录</span></footer>
  </article>;
}

export default function IslandDaily({ initialDate, initialDemo }) {
  const [date, setDate] = useState(initialDate);
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState('auto');
  const [drafts, setDrafts] = useState({ auto: [], manual: [blank(1)] });
  const [colors, setColors] = useState(DEFAULTS);
  const [archive, setArchive] = useState([]);
  const [demoIssue, setDemoIssue] = useState(initialDemo);
  const [published, setPublished] = useState(null);
  const [stateLabel, setStateLabel] = useState('');
  const [status, setStatus] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(null);
  const archiveDialog = useRef(null);
  const notesInput = useRef(null);
  const nameInput = useRef(null);
  const preview = useRef(null);
  const storiesInput = useRef(null);
  const nextId = useRef(2);
  const stories = drafts[mode];

  useEffect(() => {
    const today = localDate();
    setDate(today);
    setDemoIssue({ ...makeEdition(SAMPLE, { date: today }), name: '我的生活日报' });
    setArchive(loadArchive());
  }, []);

  function notify(text, ok = false) { setStatus({ text, ok }); }
  function markEdit() { setPublished(null); setStateLabel(''); notify(''); }
  function updateModeStories(targetMode, update) {
    setDrafts((current) => ({ ...current, [targetMode]: update(current[targetMode]) }));
  }
  function editStory(id, update, targetMode = mode) {
    updateModeStories(targetMode, (items) => items.map((s) => s.id === id ? { ...s, ...update } : s));
    markEdit();
  }
  function setEditedColors(next) { setColors(next); markEdit(); }
  function newItems(items) { return items.map((s) => ({ ...s, id: nextId.current++ })); }
  function switchMode(target) {
    if (target === mode) return;
    setMode(target);
    markEdit();
  }

  function fillExample() {
    setNotes(SAMPLE);
    notesInput.current?.focus();
    notify('示例已填入。点击整理段落，看看它会怎样排成报纸。', true);
  }

  function draftFromNotes() {
    try {
      const generated = suggestStories(notes);
      if (generated.length + drafts.auto.length > MAX) throw new Error('最多 6 条文章。先移除不需要的草稿条目，再继续添加。');
      const items = newItems(generated);
      updateModeStories('auto', (old) => [...old, ...items]);
      setPublished(null);
      setStateLabel('');
      notify('已整理 ' + items.length + ' 条草稿。标题、正文、栏目和照片都可以再改。', true);
      requestAnimationFrame(() => storiesInput.current?.scrollIntoView({ block: 'nearest' }));
    } catch (error) { notify(error.message); }
  }

  function addArticle() {
    if (stories.length >= MAX) return;
    const fresh = blank(nextId.current++);
    updateModeStories(mode, (old) => [...old, fresh]);
    markEdit();
  }
  function removeArticle(id) {
    updateModeStories(mode, (old) => old.filter((s) => s.id !== id));
    markEdit();
  }
  function reorder(index, offset) {
    updateModeStories(mode, (old) => {
      const target = index + offset;
      if (target < 0 || target >= old.length) return old;
      const sorted = [...old];
      [sorted[index], sorted[target]] = [sorted[target], sorted[index]];
      return sorted;
    });
    markEdit();
  }

  async function attachPhoto(event, id) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploading !== null) return;
    const targetMode = mode;
    setUploading(id);
    try { editStory(id, { photo: await compressPhoto(file) }, targetMode); }
    catch (err) { notify(err.message || '无法读取这张图片。'); }
    finally { setUploading(null); }
  }

  function printEdition(event) {
    event.preventDefault();
    if (!name.trim()) { notify('请先填一个报纸名称。'); nameInput.current?.focus(); return; }
    if (!date) { notify('请选择日期。'); return; }
    if (uploading !== null) { notify('照片正在处理，请稍等。'); return; }
    try {
      const issue = buildPublishedEdition({ name, date, colors, stories, source: mode === 'auto' ? notes : '' });
      setPublished(issue);
      const { outcome, records } = saveArchive(issue, archive);
      setArchive(records);
      setStateLabel(outcome === 'full' ? '已保存' : '已生成');
      notify(outcome === 'full' ? '已保存到往期报纸。'
        : outcome === 'text' ? '设备空间不足，往期报纸只保留文字；请下载当前 PNG 留住照片。'
        : '设备未能存档，请下载 PNG 保存这份报纸。', outcome === 'full');
      if (matchMedia('(max-width: 820px)').matches) preview.current?.scrollIntoView({ block: 'start' });
    } catch (error) { notify(error.message); }
  }

  function restore(record) {
    setNotes(record.source || '');
    setDate(record.date);
    setName(record.name);
    setColors(palette(record));
    setMode('manual');
    const items = newItems(record.stories.map((s) => ({ section: s.section || '', title: s.title || '', body: s.body || '', photo: cleanPhoto(s.photo) })));
    setDrafts({ auto: [], manual: items });
    setPublished(record);
    setStateLabel('存档');
    notify('');
    archiveDialog.current?.close();
    preview.current?.scrollIntoView({ block: 'nearest' });
  }

  const hasDraft = Boolean(name.trim() || stories.some((s) => s.title.trim() || s.section.trim() || s.body.trim() || s.photo) || fields.some(([key]) => colors[key] !== DEFAULTS[key]));
  const shown = useMemo(() => {
    if (published) return published;
    if (!hasDraft) return demoIssue;
    let meta;
    try { meta = makeEdition(SAMPLE, { date }); }
    catch { meta = demoIssue; }
    return { ...meta, name: name.trim(), colors, stories: stories.filter((s) => s.title.trim() || s.section.trim() || s.body.trim() || s.photo) };
  }, [published, hasDraft, demoIssue, date, name, colors, stories]);
  const isDemo = !published && !hasDraft;

  async function download() {
    if (!published) { notify('先填写报纸名称并生成报纸，再下载 PNG。'); return; }
    setBusy(true);
    try { await exportPng(shown, { sample: isDemo }); }
    catch { notify('图片生成失败，请重试。'); }
    finally { setBusy(false); }
  }

  return <>
    <header className="top">
      <div className="topin flex items-center justify-between">
        <a className="brand flex items-center" href="./" aria-label="daypress 首页">
          <span className="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" width="19" height="19"><path d="M6 4.5h12v15H6zM9 8.5h6M9 12h6m-6 3.5h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span>daypress</span>
        </a>
        <button className="archive-btn" id="archiveBtn" type="button" onClick={() => archiveDialog.current?.showModal()}><span>往期报纸</span><b aria-label={archive.length + ' 份报纸'} id="archiveCount">{archive.length}</b></button>
      </div>
    </header>
    <main className="shell">
      <section className="editor" aria-labelledby="hero">
        <h1 id="hero">写下今天</h1>
        <p className="intro">把一段日常整理成草稿，或从空白开始排一张自己的报纸。</p>
        <form id="composer" noValidate onSubmit={printEdition}>
          <div className="setup-grid grid gap-3">
            <label className="control">报纸名称 <small>必填</small><input id="paper-name" ref={nameInput} required value={name} onChange={(e) => { setName(e.target.value); markEdit(); }} placeholder="给报纸起个名字" /></label>
            <label className="control">日期<input id="date" type="date" required value={date} onChange={(e) => { setDate(e.target.value); markEdit(); }} /></label>
          </div>
          <div className="mode-switch grid grid-cols-2" aria-label="编辑方式">
            <button type="button" aria-pressed={mode === 'auto'} onClick={() => switchMode('auto')}>自动整理</button>
            <button type="button" aria-pressed={mode === 'manual'} onClick={() => switchMode('manual')}>从空白写</button>
          </div>
          {mode === 'auto' && <section className="source-panel" aria-label="自动草稿">
            <div className="fieldhead flex items-center justify-between">
              <label htmlFor="notes">今天干了什么？</label>
              <button id="example" type="button" className="text-btn" onClick={fillExample}>填入示例</button>
            </div>
            <textarea id="notes" ref={notesInput} rows={4} value={notes} onChange={(e) => { setNotes(e.target.value); notify(''); }} placeholder={'早上做了一套卷子，下午去河边散步。晚上和朋友吃饭。'} aria-describedby="noteHelp" />
            <div className="fieldfoot flex items-center justify-between" id="noteHelp"><span>也可用系统键盘自带的语音输入。</span><span>{Array.from(notes).length} / {AUTO_LIMIT}</span></div>
            <button type="button" className="archive-btn source-action" onClick={draftFromNotes}>{stories.length ? '整理并追加草稿' : '整理段落为草稿'} <span aria-hidden="true">↘</span></button>
          </section>}
          <section ref={storiesInput} className="stories-editor" aria-label="文章草稿">
            <div className="section-label flex items-center justify-between"><h2>文章草稿</h2><span>{stories.length} / {MAX}</span></div>
            {stories.length === 0 && <p className="empty-articles">整理后的文章会出现在这里，可以继续修改，或自己新增一条。</p>}
            {stories.map((story, index) => <section className="story-editor" key={story.id} aria-label={'第 ' + (index + 1) + ' 条文章'}>
              <div className="story-top flex items-center justify-between">
                <b>{index === 0 ? '01 · 头条' : String(index + 1).padStart(2, '0') + ' · 文章'}</b>
                <div className="story-actions flex items-center">
                  <button type="button" className="text-btn" disabled={index === 0} aria-label={'上移第 ' + (index + 1) + ' 条'} onClick={() => reorder(index, -1)}>↑</button>
                  <button type="button" className="text-btn" disabled={index === stories.length - 1} aria-label={'下移第 ' + (index + 1) + ' 条'} onClick={() => reorder(index, 1)}>↓</button>
                  <button type="button" className="text-btn" onClick={() => removeArticle(story.id)}>移除</button>
                </div>
              </div>
              <label className="control">栏目<input required value={story.section} placeholder="例如：学习、散步、随记" onChange={(e) => editStory(story.id, { section: e.target.value })} /></label>
              <label className="control">标题<input required value={story.title} placeholder="给这条报道起个标题" onChange={(e) => editStory(story.id, { title: e.target.value })} /></label>
              <label className="control">正文<textarea required rows={3} value={story.body} placeholder="事情是怎样发生的？" onChange={(e) => editStory(story.id, { body: e.target.value })} /></label>
              <div className="photo-row flex items-center">
                <label className="archive-btn photo-button">{uploading === story.id ? '正在处理…' : story.photo ? '更换照片' : '添加照片'}
                  <input className="photo-file" type="file" aria-label={'第 ' + (index + 1) + ' 条文章的照片'} accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif" disabled={uploading !== null} onChange={(e) => attachPhoto(e, story.id)} />
                </label>
                {story.photo ? <><img className="photo-thumb" src={story.photo} alt="已附上的照片" /><button type="button" className="text-btn" onClick={() => editStory(story.id, { photo: '' })}>移除照片</button></> : <span>可选，每条 1 张</span>}
              </div>
            </section>)}
            <button className="archive-btn add-story" type="button" onClick={addArticle} disabled={stories.length >= MAX}>＋ 新增一条文章</button>
          </section>
          <section className="color-editor" aria-label="报纸配色">
            <div className="section-label flex items-center justify-between"><h2>报纸配色</h2><button className="text-btn" type="button" onClick={() => setEditedColors(DEFAULTS)}>恢复默认</button></div>
            <div className="preset-row flex flex-wrap">{PRESETS.map(([label, value]) => <button type="button" key={label} className="color-preset" aria-pressed={fields.every(([key]) => colors[key] === value[key])} onClick={() => setEditedColors(value)}>
              <span style={{ backgroundColor: value.paper, borderColor: value.ink }} aria-hidden="true" />{label}
            </button>)}</div>
            <div className="color-controls grid grid-cols-3 gap-2">{fields.map(([key, label]) => <label className="color-choice" key={key}>
              <input type="color" value={colors[key]} onChange={(e) => setEditedColors({ ...colors, [key]: e.target.value })} />{label}</label>)}
            </div>
          </section>
          <button type="submit" className="generate flex items-center justify-between"><span>生成报纸</span><span aria-hidden="true">→</span></button>
          <p className={'status' + (status.ok ? ' ok' : '')} id="status" role="status">{status.text}</p>
        </form>
        <div className="local">文字和照片只处理并保存在当前浏览器，不上传。</div>
      </section>
      <section className="preview" aria-label="报纸预览" ref={preview}>
        <div className="previewbar flex items-center justify-between"><div className="preview-heading"><h2>报纸预览</h2><span id="previewLabel">{isDemo ? '示例' : stateLabel || '草稿'}</span></div><button id="download" className="archive-btn" type="button" disabled={busy || !published} onClick={download}>{busy ? '正在生成…' : '下载 PNG'}</button></div>
        <Newspaper issue={shown} sample={isDemo} />
      </section>
    </main>
    <dialog id="archive" ref={archiveDialog} aria-labelledby="archive-title" onClick={(e) => { if (e.target === e.currentTarget) archiveDialog.current?.close(); }}>
      <div className="dialog-top flex items-center justify-between"><h2 id="archive-title">往期报纸</h2><button type="button" className="archive-btn" aria-label="关闭档案" onClick={() => archiveDialog.current?.close()}>×</button></div>
      <p>看回最近 30 份保存在这个浏览器的报纸。</p>
      <div id="archiveList">{archive.length ? archive.map((record, index) => <button className="archive-row" type="button" key={index} onClick={() => restore(record)}><strong>{record.name}</strong><small>{record.dateLabel} · {record.stories.length} 则 · {record.stories[0]?.title}</small></button>)
        : <p>还没有存档。第一份报纸会出现在这里。</p>}</div>
    </dialog>
  </>;
}
