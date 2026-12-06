import {formatSegments, fromLegacy, fromText, plainText, readDocument, visibleResume} from './document.mjs';
import {safeLink} from './canvas.mjs';
import {resolvedStyle} from './templates.mjs';

export function download(content, type, name) {
  const blob = content instanceof Blob ? content : new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const vendor = path => new URL('./vendor/' + path, import.meta.url).href;
let docxLoading;

function loadDocx() {
  if (globalThis.docx?.Document) return Promise.resolve(globalThis.docx);
  return docxLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = vendor('docx.js');
    script.onload = () => globalThis.docx?.Document
      ? resolve(globalThis.docx) : reject(new Error('Word 导出组件加载失败'));
    script.onerror = () => { docxLoading = null; reject(new Error('Word 组件未构建，请运行 npm run build')); };
    document.head.append(script);
  });
}

// Build Word from the same document used by the editor. / 从统一文档生成 Word。
export async function wordBlob(doc) {
  const api = await loadDocx();
  const {Document, Packer, Paragraph, TextRun, ExternalHyperlink, ImageRun, HeadingLevel,
    AlignmentType, Table, TableCell, TableRow, WidthType, BorderStyle} = api;
  const {profile, sections} = visibleResume(doc);
  const style = resolvedStyle(doc.style);
  const cjk = style.font === 'serif' ? 'SimSun' : 'Microsoft YaHei';
  const latin = style.font === 'serif' ? 'Georgia' : style.font === 'mono' ? 'Consolas' : 'Arial';
  const font = {ascii: latin, hAnsi: latin, eastAsia: cjk, cs: latin};
  const accent = style.template === 'minimal' || style.blackAndWhite ? '222222' : style.accent.slice(1);
  const bodyColor = style.blackAndWhite ? '171717' : style.color.slice(1);
  const dual = Boolean(style.columns);
  const featured = Boolean(style.preset.source);
  const run = (text, options = {}) => new TextRun({text, font, color: bodyColor, ...options});
  function content(value, id, options = {}, fallbackLink = '', offset = 0) {
    const base = doc.formatting[id] ?? {};
    return formatSegments(value, doc.inlineFormats[id], offset).map(part => {
      const format = {...base, ...part.style};
      const url = Object.hasOwn(part.style,'link') ? safeLink(part.style.link) : safeLink(base.link || '') || fallbackLink;
      const customFont = format.font === 'serif' ? 'Georgia' : format.font === 'mono' ? 'Consolas' : 'Arial';
      const span = run(part.value, {...options, ...(format.bold !== undefined ? {bold:format.bold || (!Object.hasOwn(part.style,'bold') && options.bold)} : {}),
        ...(format.italic !== undefined ? {italics:format.italic} : {}), ...(format.underline || url ? {underline:{}} : {}),
        ...(format.color && !style.blackAndWhite && style.template !== 'minimal' ? {color:format.color.slice(1)} : {}),
        ...(format.font ? {font:{ascii:customFont,hAnsi:customFont,eastAsia:format.font === 'serif' ? 'SimSun' : 'Microsoft YaHei'}} : {}),
        ...(format.size ? {size:Math.round(format.size*2)} : {})});
      return url ? new ExternalHyperlink({link:url,children:[span]}) : span;
    });
  }
  const centered = ['academic','curated-executive','curated-serif','curated-classic'].includes(style.template)
    ? AlignmentType.CENTER : AlignmentType.LEFT;
  const margin = Math.round(style.margin * 1440 / 25.4);
  const contentWidth = 11906 - margin * 2;
  const children = [];
  const header = [];
  let portrait;
  function borderlessRow(widths, cells) {
    const hidden = {style:BorderStyle.NONE,size:0};
    return new Table({
      width:{size:contentWidth,type:WidthType.DXA},columnWidths:widths,
      borders:{top:hidden,bottom:hidden,left:hidden,right:hidden,insideVertical:hidden,insideHorizontal:hidden},
      rows:[new TableRow({children:cells.map((items,index) =>
        new TableCell({width:{size:widths[index],type:WidthType.DXA},children:items}))})]
    });
  }
  if (style.photo && style.showPhoto) {
    const image = await imageForWord(style.photo, style.photoSize, style.blackAndWhite || style.template === 'minimal',style.photoCrop);
    portrait = new Paragraph({
      alignment: style.photoPosition === 'left' ? AlignmentType.LEFT : AlignmentType.RIGHT,
      keepNext: !featured, children: [new ImageRun(image)]
    });
  }
  if (profile.name) header.push(new Paragraph({heading: HeadingLevel.TITLE, alignment: centered, keepNext: true,
    children: content(profile.name, doc.profile.name.id, {size: style.template === 'compact' ? 48 : 56, bold: true})}));
  if (profile.headline) header.push(new Paragraph({alignment: centered, keepNext: true,
    children: content(profile.headline, doc.profile.headline.id, {color: accent, bold: true})}));
  const info = Object.entries(profile).filter(([key, value]) => !['name', 'headline'].includes(key) && value);
  if (info.length) {
    const lines = info.flatMap(([key, value], index) => {
      const url = safeLink(value, key);
      const entry = content(value, doc.profile[key].id, {}, url);
      return index ? [run('   '), ...entry] : entry;
    });
    header.push(new Paragraph({children: lines, alignment: centered}));
  }
  if (portrait && header.length && featured) {
    const imageWidth = Math.round((style.photoSize + 5) * 1440 / 25.4);
    const widths = [contentWidth - imageWidth,imageWidth];
    const cells = [header,[portrait]];
    if (style.photoPosition === 'left') {
      widths.reverse();
      cells.reverse();
    }
    children.push(borderlessRow(widths,cells));
  } else {
    if (portrait) children.push(portrait);
    children.push(...header);
  }
  for (const block of sections) {
    const source = doc.sections.find(section => section.id === block.id);
    const gap = doc.sectionStyles[source.id]?.gap || style.gap;
    const spacing = featured ? {before:Math.round(gap * 30),after:45,line:264} : {before:Math.round(gap * 43),after:45};
    const heading = new Paragraph({heading: HeadingLevel.HEADING_1, keepNext: !dual, spacing,
      children: content(block.title, source.title.id, {color: accent, bold: true, ...(featured ? {size:26} : {})})});
    const sectionChildren = [];
    for (const entry of block.items) {
      const original = source.items.find(item => item.id === entry.id);
      const meta = ['title', 'subtitle', 'date'].filter(key => entry[key]).flatMap((key, index) => {
        const span = content(entry[key], original[key].id, {bold: key === 'title'});
        return index ? [run('   '), ...span] : span;
      });
      if (meta.length) sectionChildren.push(new Paragraph({keepNext: Boolean(entry.body), children: meta}));
      let offset = original.body.value.indexOf(entry.body);
      const points = entry.body.split('\n');
      const bullet = points.length > 1 && ['projects','research','experience'].includes(block.kind);
      for (const line of points) {
        if (line) {
          const trim = bullet ? (/^[•·]\s+/.exec(line)?.[0].length ?? 0) : 0;
          sectionChildren.push(new Paragraph({
            children: content(line.slice(trim), original.body.id, {}, '', offset + trim),
            ...(bullet ? {bullet:{level:0}} : {})
          }));
        }
        offset += line.length + 1;
      }
    }
    if (dual && block.title) {
      const divider = Math.round(contentWidth * .24);
      children.push(borderlessRow([divider,contentWidth - divider],[[heading],sectionChildren]));
    } else {
      if (block.title) children.push(heading);
      children.push(...sectionChildren);
    }
  }
  if (!children.length) children.push(new Paragraph(''));
  const document = new Document({
    title: doc.title, creator: 'SKY 职忆',
    styles: {default: {document: {
      run: {font, size: Math.round(style.fontSize * 2)},
      paragraph: {spacing: {after: 42, line: Math.round(240 * style.lineHeight)}}
    }}},
    sections: [{properties: {page: {size: {width: 11906, height: 16838},
      margin: {left: margin, right: margin, top: margin, bottom: margin}}}, children}]
  });
  return Packer.toBlob(document);
}

async function imageForWord(dataUrl, widthMM, grayscale, crop) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 320;
  const cropWidth = Math.min(image.width, image.height * .75);
  const cropHeight = Math.min(image.height, image.width / .75);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (grayscale) context.filter = 'grayscale(1)';
  const vertical = crop === 'top' ? 0 : crop === 'bottom' ? 1 : .5;
  context.drawImage(image, (image.width - cropWidth) / 2, (image.height - cropHeight) * vertical,
    cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
  const data = Uint8Array.from(atob(canvas.toDataURL('image/jpeg').split(',')[1]), c => c.charCodeAt(0));
  const width = Math.round(widthMM * 96 / 25.4);
  return {type: 'jpg', data, transformation: {width, height: Math.round(width * 4 / 3)}};
}

export async function readPhoto(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 12 * 1024 ** 2) {
    throw new Error('请选择 12 MB 以内的 JPEG、PNG 或 WebP 图片');
  }
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 640 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', .86);
}

async function readWord(buffer) {
  const {unzipSync, strFromU8} = await import(vendor('fflate.mjs'));
  const xml = unzipSync(new Uint8Array(buffer), {
    filter: entry => entry.name === 'word/document.xml' && entry.originalSize <= 5 * 1024 ** 2
  })['word/document.xml'];
  if (!xml) throw new Error('Word 文件缺少可读取的正文');
  const doc = new DOMParser().parseFromString(strFromU8(xml), 'application/xml');
  const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  return [...doc.getElementsByTagNameNS(word, 'p')].map(p =>
    [...p.getElementsByTagNameNS(word, 't')].map(text => text.textContent).join('')).join('\n');
}

// Parse PDF locally using bundled PDF.js. / 使用本地 PDF.js 解析。
async function readPDF(buffer) {
  const pdf = await import(vendor('pdf.mjs'));
  pdf.GlobalWorkerOptions.workerSrc = vendor('pdf.worker.mjs');
  const process = pdf.getDocument({
    data: new Uint8Array(buffer), cMapUrl: vendor('cmaps/'), cMapPacked: true,
    standardFontDataUrl: vendor('standard_fonts/'), wasmUrl: vendor('wasm/'), isEvalSupported: false
  });
  try {
    const doc = await process.promise;
    if (doc.numPages > 40) throw new Error('简历 PDF 最多支持 40 页');
    const out = [];
    for (let index = 1; index <= doc.numPages; index++) {
      const contents = await (await doc.getPage(index)).getTextContent();
      out.push(contents.items.map(item => item.str + (item.hasEOL ? '\n' : '')).join(''));
    }
    return out.join('\n\n');
  } finally {
    await process.destroy();
  }
}

// Convert supported inputs into the canonical schema. / 统一导入格式。
export async function parseImport(file, pasted) {
  if (!file) return fromText(pasted);
  if (file.size > 12 * 1024 ** 2) throw new Error('文件不能超过 12 MB');
  const extension = file.name.split('.').pop().toLowerCase();
  if (extension === 'json') {
    const source = JSON.parse(await file.text());
    return source?.schemaVersion ? readDocument(source) : fromLegacy(source);
  }
  const title = file.name.replace(/\.[^.]+$/, '');
  let result;
  if (extension === 'docx') result = await readWord(await file.arrayBuffer());
  else if (extension === 'pdf') result = await readPDF(await file.arrayBuffer());
  else if (['txt', 'md', 'markdown'].includes(extension)) result = await file.text();
  else throw new Error('请选择 PDF、DOCX、TXT、Markdown 或 SKY JSON');
  if (!result.trim()) throw new Error('找不到可提取文字。扫描件可先转换为文本，再粘贴导入。');
  return fromText(result, title);
}

// Route exports without sending personal data to a server. / 本地分发导出任务。
export async function exportFile(doc, format) {
  const stem = doc.title.replace(/[\\/:*?"<>|]/g, '_') || '简历';
  if (format === 'word') download(await wordBlob(doc), '', stem + '.docx');
  if (format === 'text') download(plainText(doc), 'text/plain;charset=utf-8', stem + '.txt');
  if (format === 'json') download(JSON.stringify(doc, null, 2), 'application/json', stem + '.json');
  if (format === 'copy') await navigator.clipboard.writeText(plainText(doc));
}
