import {addItem, addSection, docId, fieldById, newResume, updateField} from './document.mjs';

const skills = /(?<![a-z\d])(?:typescript|javascript|python|java|c\+\+|c#|react|vue|angular|node(?:\.js)?|docker|kubernetes|postgresql|mysql|flask|pytorch|tensorflow|playwright|figma|html|css|git|aws|comsol|matlab|rust|azure|sql|kafka|solidworks|autocad)(?![a-z\d])/gi;
const accomplishments = /独立(?:开发|完成|负责)|主导|上线|获得|获奖|领导|精通|营收|节省|提升|降低|增长/g;
const factTokens = /[+−-]?\d+(?:[.,]\d+)*(?:\s*(?:%|％|倍|万|亿|人|次|项|条|年|月|天|小时))?|[零一二三四五六七八九十百千万两]+(?:倍|万|亿|人|次|项|条|年|月|天|小时|成)/g;
const tokenSet = value => new Set([...value.toLowerCase().matchAll(factTokens), ...value.toLowerCase().matchAll(skills),
  ...value.matchAll(accomplishments)]
  .map(match => match[0].replaceAll(/\s/g, '').replace('％', '%')));
const lines = text => text.split('\n').map(line => line.trim()).filter(Boolean);

export function linkedEvidence(doc, id) {
  const claim = doc.claims[id];
  if (!claim) return [];
  return doc.evidence.filter(e => claim.evidenceIds.includes(e.id) && e.origin === doc.kind);
}

export function evidenceStatus(doc, id) {
  const field = fieldById(doc, id);
  const claim = doc.claims[id];
  const evidence = linkedEvidence(doc, id);
  if (!claim) return '待确认';
  if (claim.value !== field?.value) return '内容已改动，待重新核实';
  if (claim.review === 'conflict') return '材料存在冲突';
  if (claim.review === 'insufficient') return '证据不足';
  if (!claim.confirmed) return evidence.length ? '已关联，待核实' : '待确认';
  if (evidence.some(e => e.confirmed && e.quote.includes(field.value.trim()) && field.value.trim())) return '证据原文支持';
  if (evidence.length) return '本人确认，证据需人工核对';
  return '本人确认，暂无外部材料';
}

export function addEvidence(doc, details) {
  const record = {
    id: docId(), title: details.title.trim() || '补充材料', quote: details.quote.trim(),
    url: details.url?.trim() ?? '', type: details.type ?? 'document', origin: doc.kind,
    confirmed: Boolean(details.confirmed)
  };
  if (!record.quote) throw new Error('请填写证据原文');
  if (details.memoryRef && record.type === 'memory') record.memoryRef = structuredClone(details.memoryRef);
  doc.evidence.push(record);
  return record;
}

export function setClaim(doc, id, evidenceIds, confirmed, review = 'pending') {
  const field = fieldById(doc, id);
  if (!field?.value.trim()) throw new Error('请先填写简历内容');
  doc.claims[id] = {
    value: field.value,
    evidenceIds: evidenceIds.filter(evidenceId => doc.evidence.some(e => e.id === evidenceId && e.origin === doc.kind)),
    confirmed, review
  };
}

// Draft only from selected, confirmed evidence. / 仅使用选中且确认的证据。
export function craftFromEvidence(doc, job, chosenIds = null) {
  const terms = job.description.toLowerCase().match(/[a-z][a-z\d+#.]+|[\p{Script=Han}]{2,4}/gu) ?? [];
  const found = doc.evidence.filter(e => e.confirmed && e.origin === doc.kind &&
    (!chosenIds || chosenIds.includes(e.id))).map(e => ({
    evidence: e, relevance: [...new Set(terms)].filter(term => e.quote.toLowerCase().includes(term)).length
  })).sort((a, b) => b.relevance - a.relevance);
  if (!found.length) throw new Error('请先在证据面板添加并核对一份材料');
  const draft = newResume({title: job.title ? '岗位草稿 · ' + job.title : '来自证据的草稿', kind: doc.kind, sections: false});
  draft.job = structuredClone(job);
  const section = addSection(draft, 'custom');
  section.title.value = '经历与项目';
  section.items = [];
  for (const {evidence} of found.slice(0, 8)) {
    const entry = addItem(draft, section.id);
    entry.title.value = evidence.title;
    entry.body.value = evidence.quote;
    const retained = {...evidence, id: docId()};
    draft.evidence.push(retained);
    setClaim(draft, entry.body.id, [retained.id], true);
  }
  return draft;
}

export function localRewrite(before, mode, job = '', alternate = false) {
  let result = lines(before).map(line => line.replace(/[\u0020\t]{2,}/g, ' ')
    .replace(/\s+([，。；：、])/g, '$1'));
  if (mode === 'concise') result = [...new Set(result.map(line => line.replace(/^(本人|主要|具体|深度|积极)(?:参与)?[，、：\s]*/, '')))];
  if (mode === 'professional') result = result.map(line => line.replace(/^(?:主要)?负责(?:了)?[：:\s]*(?=设计|实现|开发|编写|维护|分析|组织)/, ''));
  if (mode === 'tailor' && job.trim()) {
    const terms = [...new Set(job.toLowerCase().match(/[a-z][a-z\d+#.]+|[\p{Script=Han}]{2,4}/gu) ?? [])];
    const score = line => terms.filter(term => line.toLowerCase().includes(term)).length;
    result.sort((a, b) => score(b) - score(a));
  }
  if (alternate) result = result.map(line => line.replace(/^(?:[•·-]\s*|\s*)/, '')).filter(Boolean);
  return result.join('\n');
}

// Bind each suggestion to its source field and revision. / 建议绑定字段与版本。
export function propose(doc, id, {start = 0, end, after, mode = 'polish', source = 'local'} = {}) {
  const value = fieldById(doc, id)?.value;
  if (typeof value !== 'string') throw new Error('请先选择一处文字');
  end ??= value.length;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end || end > value.length) {
    throw new Error('请选择有效的文字范围');
  }
  const before = value.slice(start, end);
  if (!before.trim() || typeof after !== 'string' || !after.trim()) throw new Error('没有可供比较的修改');
  const materials = before + '\n' + linkedEvidence(doc, id).filter(e => e.confirmed).map(e => e.quote).join('\n');
  const supported = tokenSet(materials);
  const unsupported = [...tokenSet(after)].filter(token => !supported.has(token));
  if (doc.sections.some(section => section.kind === 'skills' &&
      section.items.some(item => [item.title.id, item.body.id].includes(id)))) {
    const qualifications = after.split(/[、，,；;\n]+/).map(line => line.trim()).filter(Boolean);
    unsupported.push(...qualifications.filter(phrase => !materials.toLowerCase().includes(phrase.toLowerCase())));
  }
  return {
    id: docId(), documentId: doc.id, revision: doc.revision, fieldId: id, value, before, after,
    start, end, mode, source, unsupported: [...new Set(unsupported)]
  };
}

// Reject stale or unsupported suggestions before editing. / 拒绝过期或缺乏证据的建议。
export function applySuggestion(doc, suggestion, reviewed = false) {
  const field = fieldById(doc, suggestion.fieldId);
  if (doc.id !== suggestion.documentId || doc.revision !== suggestion.revision || field?.value !== suggestion.value) {
    throw new Error('草稿已有新修改，请重新生成建议');
  }
  if (suggestion.unsupported.length) throw new Error('建议包含未获支持的技能或量化信息');
  if (suggestion.source === 'cloud' && !reviewed) throw new Error('请核对修改后的事实');
  updateField(doc, field.id, field.value.slice(0, suggestion.start) + suggestion.after + field.value.slice(suggestion.end));
}

export async function cloudRewrite() {
  throw new Error('GitHub Pages 静态版未启用云端模型，请使用本地建议。');
}
