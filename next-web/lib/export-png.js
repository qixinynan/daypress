import { isPhoto } from './photo';

function wrap(ctx, value, width) {
  const lines = [];
  for (const paragraph of String(value || '').split('\n')) {
    let line = '';
    for (const ch of paragraph) {
      if (line && ctx.measureText(line + ch).width > width) { lines.push(line); line = ch; }
      else line += ch;
    }
    lines.push(line);
  }
  return lines;
}

async function loadImage(source) {
  const img = new Image();
  img.src = source;
  try { await img.decode(); return img; }
  catch { throw new Error('无法读取待导出的配图。'); }
}

export async function exportPng(edition, { sample = false } = {}) {
  await document.fonts.ready;
  const images = await Promise.all(edition.stories.map((story, index) =>
    isPhoto(story.photo) ? loadImage(story.photo) : sample && index === 0 ? loadImage('./island.svg') : null));
  if (!edition.stories.length) throw new Error('这份报纸没有文章。');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('当前浏览器无法生成图片。');
  const W = 900, M = 50, inner = W - 2 * M, gap = 30, col = (inner - gap) / 2;
  const leadW = images[0] ? 526 : inner;
  const dusk = edition.theme === 'dusk';
  const ink = edition.colors?.ink || (dusk ? '#543e32' : '#1a1a1a');
  const accent = edition.colors?.accent || (dusk ? '#865139' : '#484848');
  const bg = edition.colors?.paper || (dusk ? '#fbf1e7' : '#ffffff');
  const serif = '"Songti SC","Noto Serif CJK SC","Noto Serif SC","SimSun",serif';
  const sans = 'system-ui, sans-serif';
  function font(size, bold = false, face = serif) { ctx.font = (bold ? 'bold ' : '') + size + 'px ' + face; }
  function text(s, x, y, size, { bold = false, color = ink, face = serif, align = 'left' } = {}) {
    font(size, bold, face); ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y);
  }
  const name = edition.name || '小岛日报';
  let nameSize = 68;
  font(nameSize, true);
  while (nameSize > 40 && ctx.measureText(name).width > inner - 164) font(--nameSize, true);
  const nameLines = wrap(ctx, name, inner - 164);
  const headingLast = 62 + nameSize + (nameLines.length - 1) * (nameSize + 8);
  const headerRule = headingLast + 50;
  const first = headerRule + 20;

  function layout(story, index) {
    const main = index === 0, width = main ? leadW : col, size = main ? 51 : 31;
    font(size, true); const title = wrap(ctx, story.title, width);
    font(24); const body = wrap(ctx, story.body, width);
    font(18, true, sans); const label = wrap(ctx, (main ? '头条 · ' : '') + story.section, width);
    const textHeight = 33 + label.length * 23 + title.length * (size + 8) + body.length * 35;
    const photoHeight = !main && images[index] ? Math.round(col * 0.59) + 18 : 0;
    return { story, index, size, label, title, body, photoHeight, h: textHeight + photoHeight + 9 };
  }
  const lead = layout(edition.stories[0], 0);
  const layouts = edition.stories.slice(1).map((s, i) => layout(s, i + 1));
  const rows = [];
  for (let i = 0; i < layouts.length; i += 2) rows.push(layouts.slice(i, i + 2));
  const rowHeights = rows.map((r) => Math.max(...r.map((s) => s.h)));
  const leadHeight = Math.max(lead.h, images[0] ? 219 : 0);
  const foot = first + leadHeight + 22 + rowHeights.reduce((a, b) => a + b, 0);
  canvas.width = W; canvas.height = foot + 70;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, canvas.height);

  function rule(y, thickness = 1) { ctx.fillStyle = ink; ctx.fillRect(M, y, inner, thickness); }
  function photo(img, x, y, width, height, filter = 'none') {
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const cropW = width / scale, cropH = height / scale;
    ctx.filter = filter;
    ctx.drawImage(img, (img.naturalWidth - cropW) / 2, (img.naturalHeight - cropH) / 2, cropW, cropH, x, y, width, height);
    ctx.filter = 'none';
  }
  rule(43, 4);
  nameLines.forEach((line, i) => text(line, M, 62 + nameSize + i * (nameSize + 8), nameSize, { bold: true }));
  text('个人生活记录', M, headingLast + 30, 17, { color: accent, face: sans });
  text(edition.date.slice(5).replace('-', '/'), W - M, headingLast, 54, { bold: true, align: 'right', face: 'Georgia, serif' });
  text(edition.date.slice(0, 4) + ' · ' + edition.week, W - M, headingLast + 30, 17, { color: accent, face: sans, align: 'right' });
  rule(headerRule, 2);

  function article(a, x, y) {
    let cy = y + 23;
    for (const l of a.label) { text(l, x, cy, 18, { bold: true, face: sans, color: accent }); cy += 23; }
    cy += a.size - 12;
    for (const l of a.title) { text(l, x, cy, a.size, { bold: true }); cy += a.size + 8; }
    cy += 3;
    for (const l of a.body) { text(l, x, cy, 24); cy += 35; }
    if (a.photoHeight) photo(images[a.index], x, cy - 12, col, a.photoHeight - 18);
  }
  article(lead, M, first);
  if (images[0]) {
    const artX = M + leadW + gap;
    photo(images[0], artX, first + 13, W - M - artX, 189, sample ? 'saturate(.53) contrast(.94)' : 'none');
  }

  let y = first + leadHeight + 10;
  rows.forEach((row, i) => {
    rule(y, i === 0 ? 2 : 1);
    row.forEach((a, j) => article(a, M + j * (col + gap), y + 7));
    if (row.length === 2) {
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = ink;
      ctx.fillRect(M + col + gap / 2, y + 10, 1, Math.max(1, rowHeights[i] - 8)); ctx.restore();
    }
    y += rowHeights[i];
  });
  rule(foot, 2);
  text(edition.dateLabel, M, foot + 36, 17, { color: accent, face: sans });
  text(edition.stories.length + ' 则记录', W - M, foot + 36, 17, { color: accent, align: 'right', face: sans });

  const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(Error('未能生成图片')), 'image/png'));
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  const filename = name.replace(/[\\/:*?"<>|]/g, '-');
  link.href = url;
  link.download = filename + '-' + edition.date + '.png';
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
