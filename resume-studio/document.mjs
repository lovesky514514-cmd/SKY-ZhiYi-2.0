import {catalog, metrics, templates} from './templates.mjs';
export {templates} from './templates.mjs';
export const schemaVersion = 1;
export const profileLabels = {
  name: '姓名', headline: '求职方向', email: '邮箱', phone: '电话', location: '地点', website: '链接'
};
export const sectionLabels = {
  education: '教育经历', experience: '实习与工作', projects: '项目经历',
  research: '科研成果', skills: '专业技能', certificates: '证书与奖项', custom: '自定义栏目'
};
export const styleDefaults = {
  template: 'editorial', font: 'template', fontSize: 10.5, lineHeight: 1.52, margin: 17,
  gap: 8, accent: '', color: '#252e29', layout: 'template', photo: '',
  photoPosition: 'right', photoCrop: 'center', photoSize: 25, showPhoto: false, blackAndWhite: false
};
export const numberLimits = {
  fontSize: [9, 16], lineHeight: [1.15, 2], margin: [10, 30], gap: [2, 12], photoSize: [16, 40]
};
export const docId = () => globalThis.crypto.randomUUID();
const field = (value = '') => ({id: docId(), value: String(value ?? '')});
const item = (values = {}) => ({
  id: docId(), title: field(values.title), subtitle: field(values.subtitle),
  date: field(values.date), body: field(values.body), hidden: values.hidden === true
});
const section = (kind, title = sectionLabels[kind], items = [item()]) => ({
  id: docId(), kind, title: field(title), hidden: false, items
});

// Create the canonical document, independent of template appearance. / 建立统一文档模型。
export function newResume({title = '未命名简历', kind = 'personal', sections = true} = {}) {
  return {
    schemaVersion, id: docId(), revision: 0, kind, title, updatedAt: new Date().toISOString(),
    profile: Object.fromEntries(Object.keys(profileLabels).map(key => [key, field()])),
    sections: sections ? ['education', 'projects', 'skills'].map(key => section(key)) : [],
    style: {...styleDefaults}, formatting: {}, inlineFormats: {}, sectionStyles: {}, evidence: [], claims: {}, job: null
  };
}

export function allFields(doc) {
  return [
    ...Object.values(doc.profile),
    ...doc.sections.flatMap(s => [s.title, ...s.items.flatMap(i => [i.title, i.subtitle, i.date, i.body])])
  ];
}

export function fieldById(doc, id) {
  return allFields(doc).find(entry => entry.id === id);
}

export function updateField(doc, id, value) {
  const entry = fieldById(doc, id);
  if (!entry) throw new Error('字段已删除');
  const next = String(value).replaceAll('\r\n', '\n');
  const formats = doc.inlineFormats[id];
  if (formats?.length && next !== entry.value) {
    const before = entry.value;
    let from = 0;
    let suffix = 0;
    while (from < Math.min(before.length, next.length) && before[from] === next[from]) from++;
    while (suffix < Math.min(before.length, next.length) - from &&
      before[before.length - suffix - 1] === next[next.length - suffix - 1]) suffix++;
    const end = before.length - suffix;
    const delta = next.length - before.length;
    doc.inlineFormats[id] = formats.flatMap(format => {
      if (format.end <= from) return [format];
      if (format.start >= end) return [{...format, start: format.start + delta, end: format.end + delta}];
      if (format.start < from && format.end > end) return [{...format, end: format.end + delta}];
      if (format.start < from) return [{...format, end: from}];
      if (format.end > end) return [{...format, start: end + delta, end: format.end + delta}];
      return [];
    });
  }
  entry.value = next;
}

export function addSection(doc, kind) {
  if (!Object.hasOwn(sectionLabels, kind)) throw new Error('未知栏目');
  const value = section(kind);
  doc.sections.push(value);
  return value;
}

export function addItem(doc, sectionId) {
  const container = doc.sections.find(s => s.id === sectionId);
  if (!container) throw new Error('栏目已删除');
  const value = item();
  container.items.push(value);
  return value;
}

export function moveEntry(list, id, to) {
  const from = list.findIndex(entry => entry.id === id);
  if (from < 0 || to < 0 || to >= list.length || from === to) return;
  const [value] = list.splice(from, 1);
  list.splice(to, 0, value);
}

export function removeEntry(doc, list, id) {
  const index = list.findIndex(entry => entry.id === id);
  if (index < 0) return;
  const [removed] = list.splice(index, 1);
  const fields = removed.items
    ? [removed.title, ...removed.items.flatMap(i => [i.title, i.subtitle, i.date, i.body])]
    : [removed.title, removed.subtitle, removed.date, removed.body];
  for (const entry of fields) {
    delete doc.claims[entry.id];
    delete doc.formatting[entry.id];
    delete doc.inlineFormats[entry.id];
  }
  if (removed.items) delete doc.sectionStyles[id];
}

function copyFieldStyle(doc, original, next) {
  for (const store of [doc.formatting, doc.inlineFormats, doc.claims]) {
    if (store[original.id]) store[next.id] = structuredClone(store[original.id]);
  }
}

function cloneItem(doc, source) {
  const keys = ['title','subtitle','date','body'];
  const copy = item({hidden: source.hidden, ...Object.fromEntries(keys.map(key => [key, source[key].value]))});
  for (const key of keys) copyFieldStyle(doc, source[key], copy[key]);
  return copy;
}

export function duplicateItem(doc, sectionId, itemId) {
  const section = doc.sections.find(value => value.id === sectionId);
  const index = section?.items.findIndex(value => value.id === itemId) ?? -1;
  if (index < 0) return;
  const copy = cloneItem(doc, section.items[index]);
  section.items.splice(index + 1, 0, copy);
  return copy;
}

export function duplicateSection(doc, id) {
  const index = doc.sections.findIndex(entry => entry.id === id);
  if (index < 0) return;
  const source = doc.sections[index];
  const copy = section(source.kind, source.title.value, source.items.map(old => cloneItem(doc, old)));
  copy.hidden = source.hidden;
  copyFieldStyle(doc, source.title, copy.title);
  if (doc.sectionStyles[id]) doc.sectionStyles[copy.id] = {...doc.sectionStyles[id]};
  doc.sections.splice(index + 1, 0, copy);
  return copy;
}

export function setStyle(doc, key, value) {
  if (Object.hasOwn(numberLimits, key)) {
    const [min, max] = numberLimits[key];
    const number = Number(value);
    if (!Number.isFinite(number)) return;
    value = Math.min(max, Math.max(min, number));
  } else if (key === 'template') {
    if (!Object.hasOwn(templates, value)) return;
    const previous = catalog[doc.style.template] ?? catalog.editorial;
    metrics.forEach((metric, index) => {
      if (doc.style[metric] === previous.metrics[index]) doc.style[metric] = catalog[value].metrics[index];
    });
    if (doc.style.photoPosition === (previous.photoPosition ?? styleDefaults.photoPosition)) {
      doc.style.photoPosition = catalog[value].photoPosition ?? styleDefaults.photoPosition;
    }
  } else if (key === 'font' && !['template','sans','serif','mono'].includes(value)) return;
  else if (key === 'layout' && !['template', 'single', 'double'].includes(value)) return;
  else if (key === 'photoPosition' && !['left', 'right'].includes(value)) return;
  else if (key === 'photoCrop' && !['top','center','bottom'].includes(value)) return;
  else if ((key === 'accent' && value !== '' || key === 'color') && !/^#[0-9a-f]{6}$/i.test(value)) return;
  else if (key === 'photo' && value && !/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)) return;
  else if (key === 'showPhoto' || key === 'blackAndWhite') value = Boolean(value);
  if (Object.hasOwn(styleDefaults, key)) doc.style[key] = value;
}

export function setFormatting(doc, id, format) {
  if (!fieldById(doc, id)) throw new Error('字段已删除');
  const size = Number(format?.size);
  const link = /^https?:\/\/[^\s]+$/i.test(format?.link ?? '') ? format.link : '';
  const result = {bold: format?.bold === true, italic: format?.italic === true,
    underline: format?.underline === true, link, size: size >= 9 && size <= 28 ? size : null,
    color: /^#[0-9a-f]{6}$/i.test(format?.color ?? '') ? format.color : '',
    font: ['sans','serif','mono'].includes(format?.font) ? format.font : ''};
  if (Object.values(result).some(Boolean)) doc.formatting[id] = result;
  else delete doc.formatting[id];
}

export function addInlineFormat(doc, id, start, end, key, value) {
  const entry = fieldById(doc, id);
  if (!entry || !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > entry.value.length) return;
  if (['bold','italic','underline'].includes(key) && typeof value !== 'boolean') return;
  if (key === 'link' && value !== '' && !/^https?:\/\/[^\s]+$/i.test(value)) return;
  if (key === 'color' && value !== '' && !/^#[0-9a-f]{6}$/i.test(value)) return;
  if (!['bold','italic','underline','link','color'].includes(key)) return;
  const list = doc.inlineFormats[id] ?? [];
  const kept = list.flatMap(mark => {
    if (mark.key !== key || mark.end <= start || mark.start >= end) return [mark];
    const rest = [];
    if (mark.start < start) rest.push({...mark, end: start});
    if (mark.end > end) rest.push({...mark, start: end});
    return rest;
  });
  doc.inlineFormats[id] = [...kept, {start,end,key,value}];
}

export function formatSegments(value, marks = [], offset = 0) {
  const end = offset + value.length;
  const active = marks.filter(mark => mark.start < end && mark.end > offset);
  const bounds = [...new Set([offset, end, ...active.flatMap(mark => [Math.max(offset,mark.start),Math.min(end,mark.end)])])].sort((a,b) => a-b);
  return bounds.slice(0,-1).map((start,index) => ({
    value: value.slice(start-offset, bounds[index+1]-offset),
    style: Object.fromEntries(active.filter(mark => mark.start <= start && mark.end > start).map(mark => [mark.key,mark.value]))
  }));
}

export function setSectionStyle(doc, id, input) {
  if (!doc.sections.some(section => section.id === id)) return;
  const gap = Number(input.gap);
  doc.sectionStyles[id] = {
    gap: input.gap !== '' && input.gap != null && Number.isFinite(gap) ? Math.min(14,Math.max(2,gap)) : null,
    titleStyle: ['rule','plain','accent'].includes(input.titleStyle) ? input.titleStyle : '',
    region: ['main','side','middle','edge'].includes(input.region) ? input.region : ''
  };
}

const text = value => typeof value === 'string' ? value : '';
const sectionKinds = new Set(Object.keys(sectionLabels));
const allowedId = /^[a-z\d][a-z\d-]{0,63}$/i;

// Validate and normalize imported documents. / 校验并规范化导入内容。
export function readDocument(input) {
  if (!input || input.schemaVersion !== schemaVersion || !Array.isArray(input.sections)) {
    throw new Error('无法识别此简历文件的版本');
  }
  const doc = newResume({sections: false});
  const ids = new Set();
  const ensureId = value => {
    const id = typeof value === 'string' && allowedId.test(value) && !ids.has(value) ? value : docId();
    ids.add(id);
    return id;
  };
  const readField = value => ({id: ensureId(value?.id), value: text(value?.value)});
  doc.id = ensureId(input.id);
  doc.revision = Math.max(0, Number.isSafeInteger(input.revision) ? input.revision : 0);
  doc.title = text(input.title).trim() || doc.title;
  doc.kind = input.kind === 'sample' ? 'sample' : 'personal';
  doc.updatedAt = text(input.updatedAt) || doc.updatedAt;
  for (const key of Object.keys(profileLabels)) doc.profile[key] = readField(input.profile?.[key]);
  for (const source of input.sections.filter(Boolean)) {
    doc.sections.push({
      id: ensureId(source.id), kind: sectionKinds.has(source.kind) ? source.kind : 'custom',
      title: readField(source.title), hidden: source.hidden === true,
      items: (Array.isArray(source.items) ? source.items.filter(Boolean) : []).map(entry => ({
        id: ensureId(entry.id), title: readField(entry.title), subtitle: readField(entry.subtitle),
        date: readField(entry.date), body: readField(entry.body), hidden: entry.hidden === true
      }))
    });
  }
  if (input.style?.template) setStyle(doc, 'template', input.style.template);
  for (const [key, value] of Object.entries(input.style ?? {})) if (key !== 'template') setStyle(doc, key, value);
  for (const section of doc.sections) if (input.sectionStyles?.[section.id]) setSectionStyle(doc, section.id,input.sectionStyles[section.id]);
  doc.job = input.job && typeof input.job === 'object'
    ? {title: text(input.job.title), city: text(input.job.city), description: text(input.job.description), ...(typeof input.job.id === 'string' && input.job.id ? {id:text(input.job.id)} : {})} : null;
  doc.evidence = (Array.isArray(input.evidence) ? input.evidence : []).filter(e => e?.quote).map(e => ({
    id: ensureId(e.id), title: text(e.title), quote: text(e.quote), url: text(e.url),
    type: e.type === 'memory' ? 'memory' : e.type === 'legacy' ? 'legacy' : 'document',
    origin: e.origin === 'sample' ? 'sample' : 'personal', confirmed: e.confirmed === true,
    ...(e.type === 'memory' && typeof e.memoryRef?.id === 'string' && Number.isSafeInteger(e.memoryRef?.revision) && Array.isArray(e.memoryRef?.sourceIds) ? {memoryRef:{id:e.memoryRef.id,revision:e.memoryRef.revision,sourceIds:e.memoryRef.sourceIds.filter(x=>typeof x==='string')}} : {})
  }));
  for (const entry of allFields(doc)) {
    if (input.formatting?.[entry.id]) setFormatting(doc, entry.id, input.formatting[entry.id]);
    const marks = input.inlineFormats?.[entry.id];
    if (Array.isArray(marks)) for (const mark of marks.filter(Boolean)) addInlineFormat(doc, entry.id, mark.start, mark.end, mark.key, mark.value);
    const claim = input.claims?.[entry.id];
    if (Array.isArray(claim?.evidenceIds)) {
      doc.claims[entry.id] = {
        value: text(claim.value), confirmed: claim.confirmed === true,
        review: ['conflict', 'insufficient'].includes(claim.review) ? claim.review : 'pending',
        evidenceIds: [...new Set(claim.evidenceIds)].filter(id => doc.evidence.some(e => e.id === id))
      };
    }
  }
  return doc;
}

const placeholders = new Set([
  '张三', 'Zhang San', '姓名待补充', 'Your Name', '目标岗位', 'Target Position', '通用求职方向',
  'Career Assistant', '138-0000-0000', 'example@email.com', 'China', '求职城市待补充', '待补充',
  'To be added', 'Bachelor Candidate', 'Bachelor Candidate, University', '本科在读 / 高校学生',
  '候选人', 'Candidate', '核心参与者', 'Core contributor', '快速学习', '沟通表达', '项目执行',
  'Fast learning', 'Learning Ability', 'Communication', 'Project execution', 'Project Execution',
  '将分散经历整理为可用于简历、岗位匹配和面试表达的结构化材料。',
  'Translated scattered experiences into structured resume-ready evidence.',
  '将个人经历整理为适合岗位投递的结构化简历材料。',
  'Organized personal experience into structured resume materials.',
  '围绕目标岗位整理项目材料并完成阶段性成果输出。',
  'Organized career-related materials and supported project delivery.'
]);
const legacyText = value => {
  const clean = text(value).trim();
  if (placeholders.has(clean) || /^(面向.+方向，具备|A motivated candidate for )/.test(clean)) return '';
  return clean;
};

// Migrate previous drafts without inventing missing facts. / 迁移旧草稿，不补造经历。
export function fromLegacy(draft) {
  if (!draft || Array.isArray(draft) || typeof draft !== 'object') throw new Error('旧版简历格式无效');
  const doc = newResume({title: '从旧版恢复的简历', sections: false});
  const oldKey = {name: 'name', headline: 'target_position', email: 'email', phone: 'phone', location: 'location', website: 'website'};
  for (const key of Object.keys(oldKey)) doc.profile[key].value = legacyText(draft[oldKey[key]]);
  const summary = legacyText(draft.self_summary);
  if (summary) doc.sections.push(section('custom', '个人简介', [item({body: summary})]));
  for (const kind of ['education', 'experience', 'projects', 'skills', 'certificates']) {
    const values = Array.isArray(draft[kind]) ? draft[kind] : draft[kind] ? [draft[kind]] : [];
    const entries = values.map(value => {
      if (typeof value === 'string') return item({body: legacyText(value)});
      if (!value || typeof value !== 'object') return item();
      const title = legacyText(value.title || value.school || value.company || value.name);
      return item({title: title === doc.profile.headline.value && !legacyText(value.role) ? '' : title,
        subtitle: legacyText(value.role || value.major), date: legacyText(value.time),
        body: (Array.isArray(value.bullets) ? value.bullets : [value.summary]).map(legacyText).filter(Boolean).join('\n')});
    }).filter(entry => ['title', 'subtitle', 'date', 'body'].some(key => entry[key].value));
    if (entries.length) doc.sections.push(section(kind, undefined, entries));
  }
  if (!doc.sections.length) doc.sections.push(section('education'), section('projects'), section('skills'));
  const material = allFields(doc).map(entry => entry.value).filter(Boolean).join('\n');
  if (material) doc.evidence.push({
    id: docId(), title: '旧版草稿（待核实）', quote: material, url: '', type: 'legacy', origin: 'personal', confirmed: false
  });
  return doc;
}

export function fromText(source, title = '导入的简历') {
  const lines = source.replaceAll('\r\n', '\n').split('\n');
  const doc = newResume({title, sections: false});
  let current = section('custom', '导入经历', []);
  let linesInSection = [];
  const flush = () => {
    const content = linesInSection.join('\n').trim();
    if (content) {
      current.items.push(...content.split(/\n\s*\n/).map(body => item({body})));
      doc.sections.push(current);
    }
    linesInSection = [];
  };
  const headings = new Map([
    ...Object.entries(sectionLabels).map(([key, label]) => [label, key]),
    ['教育背景', 'education'], ['教育', 'education'], ['项目', 'projects'], ['实习经历', 'experience'],
    ['工作经历', 'experience'], ['科研经历', 'research'], ['技能', 'skills'], ['Education', 'education'],
    ['Experience', 'experience'], ['Projects', 'projects'], ['Skills', 'skills']
  ]);
  for (const line of lines) {
    const heading = line.trim().replace(/^#{1,6}\s+/, '').replace(/[:：]$/, '');
    if (headings.has(heading) || /^#{1,6}\s+\S/.test(line)) {
      flush();
      current = section(headings.get(heading) ?? 'custom', heading, []);
    } else linesInSection.push(line);
  }
  flush();
  if (!doc.sections.length) throw new Error('文件中没有可导入的文字');
  doc.evidence.push({
    id: docId(), title: '导入原文', quote: source, url: '', type: 'document', origin: 'personal', confirmed: false
  });
  return doc;
}

// Synthetic template-preview fixture; never an actual personal record. / 模板预览专用虚构资料。
export function sampleResume() {
  const doc = newResume({title: '示例 · 林知夏', kind: 'sample', sections: false});
  const details = {name: '林知夏', headline: '前端开发实习生', phone: '000-0000-0000',
    email: 'lin.zhixia@example.com', location: '长春', website: 'https://example.com'};
  for (const [key, value] of Object.entries(details)) doc.profile[key].value = value;
  const education = section('education', '教育经历', [item({
    title: '北屿理工大学', subtitle: '计算机科学与技术 · 本科', date: '2023.09 – 2027.06',
    body: '相关课程：数据结构、计算机网络、数据库系统'
  })]);
  const projects = section('projects', '项目经历', [
    item({title: '拾页 · 校园阅读笔记', subtitle: '前端开发 / 课程项目', date: '2026.03 – 2026.05',
      body: '使用 TypeScript 实现笔记编辑、标签筛选和全文搜索。\n使用 IndexedDB 保存本地草稿，支持断网编辑和恢复。\n编写 Playwright 用例，覆盖新建、编辑和导入流程。'}),
    item({title: '校园活动日历', subtitle: '前端开发 / 小组项目', date: '2025.10 – 2025.12',
      body: '设计活动筛选界面，支持按日期、地点与活动类别组合筛选。\n实现移动端列表与空状态，补充键盘操作说明。'})
  ]);
  const skills = section('skills', '专业技能', [
    item({title: '开发与测试', body: 'TypeScript、JavaScript、HTML / CSS、IndexedDB、Playwright'})
  ]);
  doc.sections.push(education, projects, skills);
  const proof = {id: docId(), title: '示例项目记录', quote: projects.items[0].body.value,
    url: '', type: 'document', origin: 'sample', confirmed: true};
  doc.evidence.push(proof);
  doc.claims[projects.items[0].body.id] = {value: proof.quote, evidenceIds: [proof.id], confirmed: true};
  return doc;
}

// Exclude hidden fields from the export projection. / 导出时排除隐藏字段。
export function visibleResume(doc) {
  return {
    profile: Object.fromEntries(Object.entries(doc.profile).map(([key, entry]) => [key, entry.value.trim()])),
    sections: doc.sections.filter(s => !s.hidden).map(s => ({
      id: s.id, title: s.title.value.trim(), kind: s.kind,
      items: s.items.filter(i => !i.hidden).map(i => ({...Object.fromEntries(['title', 'subtitle', 'date', 'body']
        .map(key => [key, i[key].value.trim()])), id: i.id})).filter(i => i.title || i.subtitle || i.date || i.body)
    })).filter(s => s.items.length),
    style: {...doc.style}
  };
}

export function plainText(doc) {
  const {profile, sections} = visibleResume(doc);
  return [
    ...Object.values(profile).filter(Boolean),
    ...sections.flatMap(s => ['', s.title, ...s.items.flatMap(i => [i.title, i.subtitle, i.date, i.body].filter(Boolean))])
  ].join('\n').trim();
}
