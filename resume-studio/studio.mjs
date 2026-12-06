import {openCareerMemory, memoryStatusLabel} from './career-memory.mjs';
import {draftFromCareerFacts} from './career-handoff.mjs';
import {
  addInlineFormat, addSection, allFields, duplicateItem, fieldById, newResume, plainText, sectionLabels,
  moveEntry, removeEntry, setFormatting, setSectionStyle, setStyle, templates, updateField
} from './document.mjs';
import {openStudio} from './store.mjs';
import {button, node, renderCanvas, safeLink} from './canvas.mjs';
import {renderOutline} from './outline.mjs';
import {exportFile, parseImport, readPhoto} from './files.mjs';
import {addEvidence, cloudRewrite, linkedEvidence, localRewrite} from './assistant.mjs';
import {createResumeController} from './controller.mjs';
import {drawIcon} from './icons.mjs';
import {attachGallery} from './gallery.mjs';
import {resolvedStyle} from './templates.mjs';

const $ = id => document.getElementById(id);
const $$ = selector => [...document.querySelectorAll(selector)];
const canvas = $('canvas');
const workspace = $('workspace');
const matchMobile = matchMedia('(max-width: 880px)');
let activeField = '';
let activeSection = '';
let emphasis = 'page';
let leftView = 'documents';
let selection = null;
let preview = false;
let printing = false;
let tool = 'style';
let composing = null;
let layoutDirty = false;
let layout = {pages: 1, oversized: 0};
let importDraft = null;
let pending = null;
let request = null;
let alternate = false;
let lastAccepted;

function status(message, error = false) {
  $('status').textContent = message;
  $('status').dataset.error = String(error);
}

const store = openStudio(localStorage, result => {
  status(result.ok ? '已自动保存' : result.message, !result.ok);
});
const gallery = attachGallery({getTemplate:() => active().style.template, applyTemplate: key => action(() => {
  controller.run('resume.change_template',{template:key});
  render();
})});
const active = () => store.document;
const controller = createResumeController(store, {
  exportFile,
  measure(doc) {
    const scratch = node('div', 'measurement');
    document.body.append(scratch);
    try { return renderCanvas(scratch, doc, false); }
    finally { scratch.remove(); }
  }
});

function on(id, event, callback) { $(id).addEventListener(event, callback); }
function act(id, callback) { on(id, 'click', callback); }
function action(callback) {
  try { return callback(); }
  catch (error) { status(error.message, true); }
}

// Calculate paper layout independently of viewport zoom. / 纸张排版与视口缩放分离。
function layoutCanvas() {
  layout = renderCanvas(canvas, active(), !preview && !printing);
  layoutDirty = false;
  $('page-status').textContent = layout.oversized ? `至少 ${layout.pages} 页` : `${layout.pages} 页`;
}

function updateZoom() {
  const stage = $('canvas-stage');
  if (!stage) return;
  const style = getComputedStyle(stage);
  const width = (stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 2) / (210 * 96 / 25.4);
  const height = (stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 2) / (297 * 96 / 25.4);
  const mode = $('zoom').value;
  $('zoom-custom-wrap').hidden = mode !== 'custom';
  const percent = Number($('zoom-custom').value) || 100;
  const zoom = mode === 'fit' ? Math.max(.25,Math.min(1,width)) : mode === 'page' ? Math.max(.25,Math.min(1,width,height)) :
    mode === 'custom' ? Math.max(.25, Math.min(1.6,percent / 100)) : Number(mode);
  canvas.style.setProperty('--zoom', zoom);
}

function renderHistory() {
  const list = $('version-list');
  list.replaceChildren();
  if (!store.versions.length) list.append(node('p', 'hint', '暂无已保存版本'));
  for (const version of store.versions) {
    const row = node('div', 'version-row');
    const actions = node('div', 'inline-actions');
    actions.append(button('恢复', () => {
      if (confirm('恢复此版本？当前草稿可用撤销返回。')) {
        controller.run('resume.restore_version', {id: version.id}, {userConfirmed: true});
        render();
        $('history-dialog').close();
      }
    }), button('删除版本', () => {
      if (confirm('删除此历史版本？')) { store.deleteVersion(version.id); renderHistory(); }
    }));
    row.append(node('strong', '', version.title), node('p', '', new Date(version.document.updatedAt).toLocaleString('zh-CN')), actions);
    list.append(row);
  }
}

function renderButtons() {
  $('undo').disabled = !store.canUndo;
  $('redo').disabled = !store.canRedo;
  $('sample-tag').hidden = active().kind !== 'sample';
  $('blank-actions').hidden = preview || active().kind === 'sample' || Boolean(plainText(active()).trim());
  if (document.activeElement !== $('doc-title')) $('doc-title').value = active().title;
  document.title = active().title + ' · SKY 职忆';
  $('preview').setAttribute('aria-pressed', String(preview));
  $('preview-label').textContent = preview ? '继续编辑' : '预览';
}

function render() {
  const doc = active();
  if (activeField && !fieldById(doc, activeField)) resetSelection();
  updateZoom();
  layoutCanvas();
  renderButtons();
  const select = $('doc-picker');
  select.replaceChildren(...store.documents.map(row => {
    const item = node('option', '', row.title);
    item.value = row.id;
    return item;
  }));
  if (!store.documents.some(row => row.id === doc.id)) { const item = node('option', '', '未保存的新简历'); item.value = doc.id; select.prepend(item); }
  select.value = doc.id;
  $('delete-current-doc').disabled = !store.documents.some(row => row.id === doc.id);
  $('delete-doc').disabled = $('delete-current-doc').disabled;
  renderOutline($('outline'), doc, {apply, jump, selected: activeField});
  updatePageControls();
  gallery.refresh();
  $('canvas-template-name').textContent = templates[doc.style.template];
  $('clear-photo').hidden = !doc.style.photo;
  if (document.activeElement !== $('job-description')) $('job-description').value = doc.job?.description || '';
  updateToolSelection();
  renderSuggestion();
  if ($('history-dialog').open) renderHistory();
}

function resetSelection() {
  activeField = '';
  activeSection = '';
  emphasis = 'page';
  selection = null;
  pending = null;
  request?.abort();
}

function updatePageControls() {
  const doc = active();
  const style = resolvedStyle(doc.style);
  for (const input of $$('[data-style]')) {
    const key = input.dataset.style;
    if (input.type === 'checkbox') input.checked = doc.style[key];
    else input.value = input.type === 'color' ? style[key] : doc.style[key];
  }
  for (const output of $$('[data-style-value]')) {
    const key = output.dataset.styleValue;
    output.textContent = doc.style[key] + ({fontSize:' pt',margin:' mm'}[key] ?? '');
  }
  for (const swatch of $$('[data-accent]')) swatch.setAttribute('aria-pressed',String(doc.style.accent === swatch.dataset.accent ||
    doc.style.accent === '' && swatch.dataset.accent === style.accent));
}

const leftTitles = {documents:'文档',outline:'文档大纲',templates:'选择版式',modules:'添加模块',materials:'经历素材'};
function setLeft(view) {
  leftView = view;
  $('left-title').textContent = leftTitles[view];
  for (const command of $$('[data-left]')) command.setAttribute('aria-pressed',String(command.dataset.left === view));
  for (const key of Object.keys(leftTitles)) $('left-' + key).hidden = key !== view;
  if (workspace.classList.contains('no-outline')) setPanel('outline',false);
  if (matchMobile.matches) setMobile('outline');
  if (view === 'templates') gallery.refresh();
  if (view === 'materials') renderLocalMaterials();
}

function renderLocalMaterials() {
  const root = $('local-materials');
  root.replaceChildren();
  const evidence = active().evidence;
  if (!evidence.length) root.append(node('p','hint','暂无关联材料。'));
  for (const item of evidence) {
    const details = node('details','settings-group');
    details.append(node('summary','',item.title),node('p','evidence-quote',item.quote));
    root.append(details);
  }
}

function apply(edit) {
  action(() => {
    store.apply(edit);
    render();
  });
}

function setMobile(view) {
  workspace.dataset.mobile = view;
  for (const control of $$('button[data-mobile]')) control.setAttribute('aria-pressed', String(control.dataset.mobile === view));
  updateZoom();
}

function jump(id) {
  if (matchMobile.matches) setMobile('canvas');
  if (preview) { preview = false; render(); }
  const field = canvas.querySelector(`[data-field="${id}"]`);
  if (!field) return status('该内容已隐藏', true);
  if (!field.getClientRects().length) field.closest('.resume-entry')?.setAttribute('data-editing','');
  field.scrollIntoView({block: 'nearest'});
  if (matchMobile.matches) {
    activeField = id;
    selection = null;
    $('mobile-edit-title').textContent = field.getAttribute('aria-label') || '编辑字段';
    $('mobile-edit-value').value = fieldById(active(), id).value;
    $('mobile-edit-value').rows = field.dataset.multiline === 'true' ? 5 : 2;
    $('mobile-edit').showModal();
    return;
  }
  field.focus({preventScroll: true});
}

function setTool(next) {
  const changed = tool !== next;
  tool = next;
  for (const entry of $$('[data-tool]')) {
    entry.setAttribute('aria-pressed', String(entry.dataset.tool === tool));
    $('tool-' + entry.dataset.tool).hidden = entry.dataset.tool !== tool;
  }
  if (matchMobile.matches) setMobile('inspector');
  if (workspace.classList.contains('no-inspector')) setPanel('inspector', false);
  if (changed) $('inspector-panel').scrollTop = 0;
  updateToolSelection();
}

function setPanel(panel, closed) {
  workspace.classList.toggle('no-' + panel, closed);
  $('expand-' + panel).hidden = !closed;
  updateZoom();
}

const floating = node('div', 'selection-tools');
floating.hidden = true;
floating.addEventListener('pointerdown', event => event.preventDefault());
for (const [name,key] of Object.entries({加粗:'bold',斜体:'italic',下划线:'underline'})) {
  const control = button(name,() => toggleFormat(key));
  control.dataset.floatFormat = key;
  floating.append(control);
}
floating.append(button('颜色',() => openInlineValue('color')),button('链接',() => openInlineValue('link')),
  button('AI 润色', () => setTool('assistant')));
document.body.append(floating);
const entryMenu = node('div','selection-tools entry-menu');
entryMenu.hidden = true;
document.body.append(entryMenu);

function textOffset(editable, container, offset) {
  const prefix = document.createRange();
  const line = (container.nodeType === 1 ? container : container.parentElement)?.closest('li');
  if (line && editable.contains(line)) {
    prefix.selectNodeContents(line);
    prefix.setEnd(container,offset);
    let count = prefix.toString().length;
    for (let before = line.previousElementSibling; before; before = before.previousElementSibling) count += before.textContent.length + 1;
    return count;
  }
  prefix.selectNodeContents(editable);
  prefix.setEnd(container,offset);
  if (container === editable && offset === editable.childNodes.length) return editable.innerText.length;
  return prefix.toString().length;
}

function highlightSelection() {
  const field = fieldById(active(), activeField);
  if (!field) return;
  const selected = getSelection();
  const editable = selected?.anchorNode?.parentElement?.closest('[contenteditable][data-field]');
  if (!editable || editable.dataset.field !== activeField) { floating.hidden = true; return; }
  if (selected.isCollapsed || !selected.rangeCount) {
    selection = null;
    floating.hidden = true;
    updateToolSelection();
    return;
  }
  const range = selected.getRangeAt(0);
  if (!editable.contains(range.commonAncestorContainer)) return;
  const offset = Number(editable.dataset.partStart || 0);
  const start = offset + textOffset(editable, range.startContainer, range.startOffset);
  const end = Math.min(field.value.length, offset + textOffset(editable,range.endContainer,range.endOffset));
  if (end <= start) return;
  selection = {start,end};
  if (!matchMobile.matches) {
    const rect = range.getBoundingClientRect();
    floating.hidden = false;
    floating.style.left = Math.max(8,Math.min(rect.left,innerWidth - floating.offsetWidth - 8)) + 'px';
    floating.style.top = Math.max(62, rect.top - 40) + 'px';
  }
  updateToolSelection();
}

function updateToolSelection() {
  const field = fieldById(active(), activeField);
  const selected = field?.value.slice(selection?.start ?? 0, selection?.end ?? field.value.length);
  $('assistant-selection').textContent = selected ? selected.slice(0, 180) : '在画布中选择文字';
  $('suggest').disabled = !selected?.trim() || Boolean(request);
  if (tool === 'evidence') renderEvidence();
  $('field-format').hidden = !field || emphasis !== 'field';
  $('global-style').hidden = emphasis !== 'page';
  $('section-format').hidden = emphasis !== 'section' || !activeSection;
  $('return-page').hidden = emphasis === 'page';
  $('photo-settings').hidden = !['page','photo'].includes(emphasis);
  if (emphasis === 'photo') $('photo-settings').open = true;
  const titles = {style:'排版设置',assistant:'AI 协作',evidence:'证据检查'};
  $('inspector-title').textContent = titles[tool];
  $('field-heading').textContent = selection ? '所选文本' : '所选字段';
  const format = active().formatting[activeField] ?? {};
  for (const control of $$('[data-format],[data-float-format]')) control.setAttribute('aria-pressed',String(Boolean(formatValue(control.dataset.format || control.dataset.floatFormat))));
  $('field-size').value = format.size || '';
  $('field-link').value = format.link || '';
  $('field-color').value = formatValue('color') || active().style.color;
  $('field-font').value = format.font || '';
  const sectionStyle = active().sectionStyles[activeSection] ?? {};
  $('section-gap').value = sectionStyle.gap || '';
  $('section-heading').value = sectionStyle.titleStyle || '';
  const magazine = resolvedStyle(active().style).columns === 'magazine';
  for (const option of $('section-region').options) {
    if (['middle','edge'].includes(option.value)) option.hidden = option.disabled = !magazine;
  }
  $('section-region').value = !magazine && ['middle','edge'].includes(sectionStyle.region) ? 'side' : sectionStyle.region || '';
}

// Persist canvas edits through the document store. / 画布编辑回写文档。
function commitField(target) {
  const id = target.dataset.field;
  let value = target.dataset.multiline === 'true' ? target.innerText.replace(/\n$/, '') : target.textContent.replaceAll(/\n/g, ' ');
  const existing = fieldById(active(), id).value;
  const start = Number(target.dataset.partStart ?? 0);
  const end = Number(target.dataset.partEnd ?? existing.length);
  const partial = target.dataset.partEnd !== undefined;
  if (partial && existing.slice(start, end).endsWith('\n') && !value.endsWith('\n')) value += '\n';
  const changed = store.apply(doc => updateField(doc, id, existing.slice(0, start) + value + existing.slice(end)), id);
  if (changed) {
    if (partial) {
      const shift = value.length - (end - start);
      target.dataset.partEnd = end + shift;
      for (const sibling of canvas.querySelectorAll(`[data-field="${id}"][data-part-start]`)) {
        if (sibling === target || Number(sibling.dataset.partStart) < end) continue;
        sibling.dataset.partStart = Number(sibling.dataset.partStart) + shift;
        sibling.dataset.partEnd = Number(sibling.dataset.partEnd) + shift;
      }
    }
    layoutDirty = true;
    renderButtons();
    if (pending) renderSuggestion();
  }
}

canvas.addEventListener('focusin', event => {
  const target = event.target.closest('[contenteditable][data-field]');
  if (!target) return;
  activeField = target.dataset.field;
  const section = target.closest('[data-section]');
  activeSection = section?.dataset.section || '';
  emphasis = section?.querySelector(':scope > h2') === target ? 'section' : 'field';
  selection = null;
  updateToolSelection();
});
canvas.addEventListener('focusout', event => {
  if (!event.target.closest('[contenteditable][data-field]')) return;
  store.closeGroup();
  setTimeout(() => {
    if (!layoutDirty || composing || canvas.contains(document.activeElement)) return;
    layoutCanvas();
    renderOutline($('outline'), active(), {apply, jump, selected: activeField});
  }, 0);
});
canvas.addEventListener('beforeinput', event => {
  if (!event.isComposing && event.target.dataset.multiline === 'false' &&
      ['insertParagraph', 'insertLineBreak'].includes(event.inputType)) event.preventDefault();
});
canvas.addEventListener('input', event => {
  if (!event.target.dataset.field || event.isComposing || composing === event.target) return;
  action(() => commitField(event.target));
});
canvas.addEventListener('compositionstart', event => {
  if (event.target.dataset.field) composing = event.target;
});
canvas.addEventListener('compositionend', event => {
  if (composing !== event.target) return;
  composing = null;
  action(() => commitField(event.target));
});
document.addEventListener('selectionchange', highlightSelection);
$('canvas-stage').addEventListener('scroll', () => { floating.hidden = true; });

function openEntryMenu(control) {
  const id = control.dataset.entryTools;
  const owner = active().sections.find(section => section.items.some(item => item.id === id));
  if (!owner) return;
  const index = owner.items.findIndex(entry => entry.id === id);
  const item = owner.items[index];
  const target = control.closest('.resume-entry');
  entryMenu.replaceChildren();
  const command = (name, invoke) => {
    const action = button(name,() => {entryMenu.hidden = true;invoke();});
    entryMenu.append(action);
    return action;
  };
  const withItems = edit => apply(doc => edit(doc.sections.find(section => section.id === owner.id).items,doc));
  command('编辑字段',() => {target.dataset.editing = '';jump(item.subtitle.id);});
  command('上移',() => withItems(items => moveEntry(items,id,index-1))).disabled = index === 0;
  command('下移',() => withItems(items => moveEntry(items,id,index+1))).disabled = index === owner.items.length-1;
  command('复制',() => apply(doc => duplicateItem(doc,owner.id,id)));
  command('隐藏',() => withItems(items => {items.find(item => item.id === id).hidden = true;}));
  command('删除',() => withItems((items,doc) => removeEntry(doc,items,id)));
  command('AI 优化',() => {activeField = item.body.id; selection = null;setTool('assistant');});
  const rect = control.getBoundingClientRect();
  entryMenu.hidden = false;
  entryMenu.style.left = Math.max(8,Math.min(rect.right - entryMenu.offsetWidth,innerWidth-entryMenu.offsetWidth-8)) + 'px';
  entryMenu.style.top = Math.min(innerHeight - 45,rect.bottom + 4) + 'px';
}

canvas.addEventListener('click',event => {
  const entryTools = event.target.closest('[data-entry-tools]');
  if (entryTools) return openEntryMenu(entryTools);
  if (event.target.closest('[data-photo-target]')) {
    emphasis = 'photo';
    setTool('style');
  }
});
$('canvas-stage').addEventListener('pointerdown',event => {
  if (event.target.closest('[contenteditable],button')) return;
  emphasis = 'page';
  activeField = activeSection = '';
  selection = null;
  updateToolSelection();
});

function renderSuggestion(message = '') {
  const target = $('suggestion');
  target.replaceChildren();
  $('cancel-suggest').hidden = !request;
  if (message) target.append(node('p', 'hint', message));
  if (!pending) {
    if (lastAccepted?.id === active().id && lastAccepted.revision === active().revision && store.canUndo) {
      const summary = node('div','inline-actions');
      summary.append(node('p','hint','建议已采用'),button('撤销建议',() => {
        store.undo();
        lastAccepted = null;
        render();
      }));
      target.append(summary);
    }
    return;
  }
  const diff = node('div', 'suggest-diff');
  diff.append(node('h3','',pending.source === 'cloud' ? 'DeepSeek 建议' : '本地规则建议'));
  const revised = node('textarea');
  revised.rows = 4;
  revised.value = pending.after;
  const before = node('pre', '', pending.before);
  const newPreview = node('pre', '', pending.after);
  const after = node('label', '', '编辑建议');
  after.append(revised);
  diff.append(node('strong', '', '原文'), before, node('strong', '', '建议'), newPreview, after);
  const review = node('label', 'checkbox', '已核对其中的事实');
  const confirmed = node('input');
  confirmed.type = 'checkbox';
  review.prepend(confirmed);
  review.hidden = pending.source !== 'cloud';
  const warning = node('p', 'hint');
  const actions = node('div', 'inline-actions');
  const accept = button('采用', () => {
    try {
      const modified = currentSuggestion();
      controller.run('resume.apply_patch', {suggestion: modified, reviewed: confirmed.checked}, {userConfirmed: true});
      lastAccepted = {id:active().id, revision:active().revision};
      pending = null;
      render();
    } catch (error) { warning.textContent = error.message; }
  });
  function currentSuggestion() {
    const next = controller.run('resume.suggest_patch', {...pending, after: revised.value});
    return {...next, revision: pending.revision, documentId: pending.documentId, value: pending.value};
  }
  function evaluate() {
    const previous = Array.from(pending.before);
    const revisedText = Array.from(revised.value);
    let start = 0;
    while (start < Math.min(previous.length, revisedText.length) && previous[start] === revisedText[start]) start++;
    let tail = 0;
    while (tail < Math.min(previous.length, revisedText.length) - start &&
        previous[previous.length - tail - 1] === revisedText[revisedText.length - tail - 1]) tail++;
    const highlight = (container, value, tag) => container.replaceChildren(
      value.slice(0, start).join(''), node(tag, '', value.slice(start, value.length - tail).join('')),
      value.slice(value.length - tail).join('')
    );
    highlight(before, previous, 'del');
    highlight(newPreview, revisedText, 'ins');
    const conflict = active().id !== pending.documentId || active().revision !== pending.revision;
    try {
      const check = conflict ? pending : currentSuggestion();
      warning.textContent = conflict ? '草稿已更新，请重新生成建议' :
        check.unsupported.length ? '待补充依据：' + check.unsupported.join('、') :
        pending.limit && Array.from(revised.value).length > pending.limit ? '建议超过长度目标，可继续精简。' : '';
      accept.disabled = conflict || Boolean(check.unsupported.length) || !review.hidden && !confirmed.checked;
    } catch (error) { warning.textContent = error.message; accept.disabled = true; }
  }
  revised.addEventListener('input', evaluate);
  confirmed.addEventListener('change', evaluate);
  actions.append(accept, button('拒绝', () => { pending = null; renderSuggestion('已拒绝建议'); }),
    button('重新生成', () => { alternate = !alternate; void suggest(); }));
  diff.append(review, warning, actions);
  target.append(diff);
  evaluate();
}

// Prepare a reviewable suggestion without committing changes. / 建议先预览再采用。
async function suggest() {
  const snapshot = active();
  const id = activeField;
  const value = fieldById(snapshot, id)?.value;
  if (!value?.trim()) return renderSuggestion('请先选择文字');
  const range = {start: selection?.start ?? 0, end: selection?.end ?? value.length};
  const before = value.slice(range.start, range.end);
  const mode = $('rewrite-mode').value;
  const provider = $('rewrite-provider').value;
  const job = $('job-description').value.trim();
  const limit = Number($('rewrite-limit').value) || 0;
  pending = null;
  const abort = new AbortController();
  request = abort;
  updateToolSelection();
  renderSuggestion(provider === 'local' ? '正在处理本地建议…' : '正在等待 DeepSeek 回复…');
  try {
    let next = provider === 'local' ? localRewrite(before, mode, job, alternate) :
      await cloudRewrite({before, mode, job: mode === 'tailor' ? job : '',
        instruction: [ $('rewrite-instruction').value.trim(), limit ? '目标不超过 ' + limit + ' 字，保留事实。' : '' ].filter(Boolean).join(' '),
        evidence: linkedEvidence(snapshot, id).filter(e => e.confirmed).map(e => e.quote), signal: abort.signal});
    if (abort.signal.aborted) return;
    if (provider === 'local' && limit && Array.from(next).length > limit) next = localRewrite(next,'concise',job,alternate);
    pending = controller.run('resume.suggest_patch', {base: snapshot, fieldId: id, ...range, after: next, mode, source: provider});
    pending.limit = limit;
  } catch (error) {
    renderSuggestion(abort.signal.aborted ? '已取消请求' : error.message);
  } finally {
    if (request === abort) request = null;
    updateToolSelection();
    if (pending) {
      renderSuggestion(pending.after === pending.before ? '当前文字已符合所选规则，可手动调整建议。' : '');
      $('inspector-panel').scrollTop = 0;
    }
    $('cancel-suggest').hidden = !request;
  }
}

function wholeReview() {
  const doc = active();
  const root = $('whole-review-results');
  root.hidden = !root.hidden;
  $('whole-review').setAttribute('aria-expanded',String(!root.hidden));
  if (root.hidden) return;
  root.replaceChildren();
  const vague = /赋能|扎实的|显著提升|良好的|主要负责|积极参与|大幅度/;
  const rows = [];
  for (const section of doc.sections.filter(section => !section.hidden)) {
    for (const item of section.items.filter(item => !item.hidden && item.body.value.trim())) {
      const notes = [];
      if (vague.test(item.body.value)) notes.push('补充具体动作');
      if (item.body.value.length > 240) notes.push('检查可精简的段落');
      if (!['证据原文支持','本人确认，证据需人工核对'].includes(controller.run('resume.verify',{fieldId:item.body.id}))) notes.push('核对事实依据');
      if (notes.length) rows.push({id:item.body.id,title:item.title.value || section.title.value,notes});
    }
  }
  if (!rows.length) {
    root.append(node('p','hint',plainText(doc) ? '本次规则检查未发现需处理的经历。' : '添加实际经历后可检查。'));
    return;
  }
  for (const result of rows) {
    const row = node('div','review-row');
    row.append(node('strong','',result.title),node('p','hint',result.notes.join(' · ')),
      button('查看条目',() => {jump(result.id);}));
    root.append(row);
  }
}

// Display source links and confirmation state. / 展示证据来源及确认状态。
function renderEvidence() {
  const target = $('evidence-view');
  target.replaceChildren();
  const field = fieldById(active(), activeField);
  if (!field?.value.trim()) {
    target.append(node('p', 'selected-field', '在画布中选择一条事实'));
    return;
  }
  const doc = active();
  const claim = doc.claims[field.id];
  target.append(node('p', 'selected-field', field.value.slice(0, 180)),
    node('strong', '', controller.run('resume.verify', {fieldId: field.id})));
  const list = node('div', 'claim-list');
  const controls = [];
  for (const evidence of doc.evidence.filter(e => e.origin === doc.kind)) {
    const label = node('label', 'checkbox', evidence.title);
    const control = node('input');
    control.type = 'checkbox';
    control.checked = claim?.evidenceIds.includes(evidence.id) ?? false;
    label.prepend(control);
    controls.push({id: evidence.id, control});
    const details = node('details');
    details.append(node('summary', '', '查看原文'), node('p', 'evidence-quote', evidence.quote));
    const source = safeLink(evidence.url);
    if (source) {
      const link = node('a', '', '打开来源');
      link.href = source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      details.append(link);
    }
    if (!evidence.confirmed) details.append(button('已核对原文', () => action(() => {
      if (!confirm('确认已核对这份材料？这不等同于第三方认证。')) return;
      apply(draft => { const item = draft.evidence.find(row => row.id === evidence.id); if (item) item.confirmed = true; });
    })));
    details.append(button('移除此材料', () => {
      if (!confirm('移除这份材料及其所有关联？')) return;
      apply(draft => {
        draft.evidence = draft.evidence.filter(row => row.id !== evidence.id);
        for (const row of Object.values(draft.claims)) row.evidenceIds = row.evidenceIds.filter(id => id !== evidence.id);
      });
    }));
    list.append(label, details);
  }
  if (!controls.length) list.append(node('p', 'hint', '可在下方补充材料'));
  const reviewed = node('input');
  reviewed.type = 'checkbox';
  reviewed.checked = Boolean(claim?.confirmed && claim.value === field.value);
  const label = node('label', 'checkbox', '本人确认当前文字');
  label.prepend(reviewed);
  const reviewLabel = node('label', '', '核对状态');
  const reviewDisplay = node('select');
  for (const [value, text] of Object.entries({pending: '待核对或据证确认', insufficient: '证据不足', conflict: '材料存在冲突'})) {
    const option = node('option', '', text);
    option.value = value;
    reviewDisplay.append(option);
  }
  reviewDisplay.value = claim?.review || 'pending';
  reviewLabel.append(reviewDisplay);
  target.append(list, reviewLabel, label, button('保存关联', () => action(() => {
    controller.run('memory.confirm', {fieldId: field.id, evidenceIds: controls.filter(e => e.control.checked).map(e => e.id),
      reviewed: reviewed.checked, state: reviewDisplay.value}, {userConfirmed: true});
    render();
  })));
}

function openCraft() {
  const snapshot = active();
  const job = {...(snapshot.job || {title: '', city: ''}), description: $('job-description').value.trim()};
  const sources = snapshot.evidence.filter(e => e.confirmed && e.origin === snapshot.kind);
  if (!sources.length) return status('请先在证据面板添加并核对一份材料', true);
  const list = $('craft-sources');
  list.replaceChildren();
  let draft;
  function previewCraft() {
    const ids = [...list.querySelectorAll('input:checked')].map(control => control.value);
    draft = ids.length ? controller.run('resume.generate', {job, evidenceIds: ids}) : null;
    const review = draft ? controller.run('resume.review', {document: draft}) : null;
    $('craft-preview').textContent = review?.text || '请选择至少一份材料';
    $('craft-layout').textContent = review ? templates[draft.style.template] + ' · A4 ' + review.layout.pages + ' 页' : '';
    $('create-crafted-draft').disabled = !draft;
  }
  for (const source of sources) {
    const control = node('input');
    control.type = 'checkbox';
    control.checked = true;
    control.value = source.id;
    control.addEventListener('change', previewCraft);
    const label = node('label', 'checkbox', source.title);
    label.prepend(control);
    list.append(label);
  }
  $('create-crafted-draft').onclick = () => {
    if (!draft) return;
    controller.run('resume.import', {document: draft}, {userConfirmed: true});
    docChanged();
    $('craft-dialog').close();
  };
  previewCraft();
  $('craft-dialog').showModal();
}

function docChanged() {
  resetSelection();
  preview = false;
  $('job-report').hidden = true;
  $('fit-result').hidden = true;
  render();
}

function fitPage() {
  const result = $('fit-result');
  result.hidden = false;
  const current = active();
  const scratch = node('div', 'measurement');
  document.body.append(scratch);
  try {
    const draft = structuredClone(current);
    const fits = () => {
      const measured = renderCanvas(scratch, draft, false);
      return measured.pages === 1 && !measured.oversized;
    };
    if (fits()) { result.textContent = '当前内容可排为一页。'; return; }
    const adjustments = [['gap', Math.min(draft.style.gap, 3)], ['lineHeight', Math.min(draft.style.lineHeight, 1.27)],
      ['margin', Math.min(draft.style.margin, 12)], ['fontSize', Math.min(draft.style.fontSize, 10)]];
    for (const [key, value] of adjustments) {
      setStyle(draft, key, value);
      if (fits()) {
        const updates = adjustments.filter(([property]) => current.style[property] !== draft.style[property]);
        if (confirm('采用单页排版？只调整间距、边距或字号，保留正文。')) {
          apply(doc => { doc.style = draft.style; });
          result.textContent = '已调整 ' + updates.length + ' 项排版参数，可撤销。';
        } else result.textContent = '已取消排版调整。';
        return;
      }
    }
    result.textContent = '按最小可读规格仍超出一页。可保留多页，或手动精简内容。';
  } finally { scratch.remove(); }
}

function renderMemory() {
  const list = $('memory-list');
  list.replaceChildren();
  if (active().kind === 'sample') {
    list.append(node('p', '', '请打开个人简历以关联职业记忆。'));
    return;
  }
  try {
    const engine = openCareerMemory(localStorage);
    const selected = fieldById(active(),activeField);
    if (selected?.value.trim()) {
      const save = button('将当前选中内容存入职业记忆', () => action(() => {
        if(!confirm('将选中内容作为待确认职业事实保存？'))return;
        engine.ingest(selected.value,{title:'简历字段',kind:'resume-field',split:false});
        renderMemory();status('已保存待确认职业事实');
      }));
      list.append(save);
    }
    const usable = engine.list().filter(m=>m.status==='confirmed'&&!m.private&&!['interview','preference'].includes(m.category));
    list.append(node('p','','仅显示本人已确认、允许用于简历的职业记忆；关联后仍需核对证据。'));
    if (!usable.length) list.append(node('p', '', '暂无可关联的已确认职业记忆。'));
    for (const memory of usable) {
      const row = node('div', 'memory-row');
      const use = button('关联并核对材料', () => action(() => {
        const current = engine.list().find(m=>m.id===memory.id);
        if(!current||current.status!=='confirmed'||current.revision!==memory.revision||current.private)throw Error('职业记忆已更新，请重新打开选择');
        const reviewed = confirm('确认已核对这段原文，并允许它用于当前简历？取消将仅关联为待核对材料。');
        apply(doc => addEvidence(doc, {title: memory.title, quote: memory.text, type: 'memory',confirmed:reviewed,memoryRef:{id:memory.id,revision:memory.revision,sourceIds:memory.sources}}));
        $('memory-dialog').close();
      }));
      row.append(node('strong', '', memory.title), node('p', '', memory.text), node('small','',memoryStatusLabel(memory.status)), use);
      use.disabled = active().evidence.some(e => e.type === 'memory' && (e.memoryRef?.id===memory.id&&e.memoryRef?.revision===memory.revision||e.quote===memory.text.trim()));
      list.append(row);
    }
  } catch(error) {list.append(node('p','','职业记忆不可用：'+error.message));}
}

function jobReport() {
  const display = $('job-report');
  display.hidden = false;
  display.replaceChildren();
  const text = $('job-description').value.trim();
  if (!text) return display.append(node('p', 'hint', '请先粘贴岗位要求'));
  const resume = plainText(active()).toLowerCase();
  const requirements = text.split(/[\n；;]/).map(line => line.trim()).filter(Boolean).slice(0, 12);
  for (const requirement of requirements) {
    const terms = requirement.toLowerCase().match(/[a-z][a-z0-9+#.]{1,}|[\p{Script=Han}]{2,4}/gu) ?? [];
    const covered = [...new Set(terms)].filter(term => resume.includes(term));
    const linked = allFields(active()).filter(field => field.value && covered.some(term => field.value.toLowerCase().includes(term)) &&
      controller.run('resume.verify', {fieldId: field.id}) === '证据原文支持').length;
    display.append(node('p', '', requirement),
      node('p', 'hint', covered.length ? '已出现：' + covered.join('、') + (linked ? ' · 有可核对材料' : ' · 需核实经历依据') : '简历暂未呈现对应关键词'));
  }
}

// Export current document content. / 导出当前文档。
async function runExport(format) {
  $('export-menu').open = false;
  if (composing) return status('请先确认正在输入的文字', true);
  if (format === 'pdf') {
    document.activeElement?.blur();
    status('正在准备 A4 页面…');
    await document.fonts.ready;
    window.print();
    return;
  }
  try {
    if (format !== 'copy') status('正在准备导出…');
    await controller.run('resume.export', {format}, {userConfirmed: true});
    status(format === 'copy' ? '已复制简历文本' : '已准备导出');
  } catch (error) { status(error.message, true); }
}

window.addEventListener('beforeprint', () => { printing = true; floating.hidden = true; layoutCanvas(); });
window.addEventListener('afterprint', () => {
  printing = false;
  if ($('status').textContent === '正在准备 A4 页面…') status('A4 打印窗口已关闭');
  render();
});
window.addEventListener('beforeunload', event => { if (store.dirty) event.preventDefault(); });
new ResizeObserver(updateZoom).observe($('canvas-stage'));
document.fonts.addEventListener('loadingdone',() => {
  if (!$('canvas-stage')) return;
  if (canvas.contains(document.activeElement)) layoutDirty = true;
  else layoutCanvas();
});

for (const [kind, name] of Object.entries(sectionLabels)) {
  $('section-options').append(button(name, () => {
    apply(doc => addSection(doc, kind));
    setLeft('outline');
  }));
}
for (const [name,accent] of Object.entries({随版式:'',墨绿:'#245a49',深蓝:'#243e59',酒红:'#773746',暖灰:'#615943',黑色:'#2b302d'})) {
  const control = button(accent ? '' : '默认',() => apply(doc => setStyle(doc,'accent',accent)),name);
  control.className = 'swatch' + (accent ? '' : ' reset-swatch');
  control.dataset.accent = accent;
  if (accent) control.style.setProperty('--swatch',accent);
  $('accent-swatches').append(control);
}
for (const input of $$('[data-style]')) {
  const key = input.dataset.style;
  if (input.type === 'range') {
    input.addEventListener('input',() => {
      store.apply(doc => setStyle(doc,key,input.value),'style-' + key);
      updatePageControls();
      layoutCanvas();
      renderButtons();
    });
    input.addEventListener('change',() => store.closeGroup());
  } else input.addEventListener('change', () => apply(doc => setStyle(doc,key,input.type === 'checkbox' ? input.checked : input.value)));
}
function formatValue(key) {
  const record = active();
  const mark = selection && record.inlineFormats[activeField]?.findLast(mark => mark.key === key && mark.start <= selection.start && mark.end >= selection.end);
  return mark ? mark.value : record.formatting[activeField]?.[key];
}
function formatField(key, value) {
  if (!activeField) return;
  if (selection && ['bold','italic','underline','link','color'].includes(key)) {
    apply(doc => addInlineFormat(doc,activeField,selection.start,selection.end,key,value));
    return;
  }
  apply(doc => setFormatting(doc, activeField, {...doc.formatting[activeField], [key]: value}));
}
function toggleFormat(key) {formatField(key,!formatValue(key));}
let editingStyle = 'link';
function openInlineValue(key) {
  editingStyle = key;
  $('style-value-title').textContent = key === 'link' ? '链接地址' : '所选文字颜色';
  const value = $('inline-value');
  value.type = key === 'link' ? 'url' : 'color';
  value.value = formatValue(key) || (key === 'color' ? active().style.color : '');
  $('inline-value-label').firstChild.nodeValue = key === 'link' ? '网址' : '颜色';
  $('style-value-dialog').showModal();
}
act('inline-apply',() => {
  const value = $('inline-value').value;
  if (editingStyle === 'link' && value && !safeLink(value)) {
    $('inline-value').setCustomValidity('请输入 http:// 或 https:// 链接');
    $('inline-value').reportValidity();
    return;
  }
  formatField(editingStyle,value);
  $('style-value-dialog').close();
});
act('inline-clear',() => {formatField(editingStyle,'');$('style-value-dialog').close();});
on('inline-value','input',event => event.target.setCustomValidity(''));
for (const control of $$('[data-format]')) control.addEventListener('click', () => {
  toggleFormat(control.dataset.format);
});
on('field-size', 'change', event => formatField('size', event.target.value));
on('field-color','change',event => formatField('color',event.target.value));
on('field-font','change',event => formatField('font',event.target.value));
on('field-link', 'change', event => {
  if (event.target.value && !safeLink(event.target.value)) return status('请输入 http:// 或 https:// 链接', true);
  formatField('link', event.target.value);
});
for (const [id,key] of Object.entries({'section-gap':'gap','section-heading':'titleStyle','section-region':'region'})) {
  on(id,'change',event => apply(doc => setSectionStyle(doc,activeSection,{...doc.sectionStyles[activeSection],[key]:event.target.value})));
}
for (const command of $$('[data-left]')) command.addEventListener('click',() => setLeft(command.dataset.left));
for (const icon of $$('[data-icon]')) icon.append(drawIcon(icon.dataset.icon));
act('open-modules',() => setLeft('modules'));
act('blank-import',() => $('import-open').click());
act('open-memory',() => $('memory-open').click());
act('show-documents',() => {$('more-menu').open=false;setLeft('documents');});
act('save-now',() => {store.save();$('more-menu').open=false;});
act('return-page',() => {emphasis='page';activeField=activeSection='';selection=null;updateToolSelection();});
for (const control of $$('button[data-mobile]')) control.addEventListener('click', () => setMobile(control.dataset.mobile));
for (const control of $$('[data-tool]')) control.addEventListener('click', () => setTool(control.dataset.tool));
for (const control of $$('[data-collapse]')) control.addEventListener('click', () => {
  const panel = control.dataset.collapse;
  setPanel(panel, !workspace.classList.contains('no-' + panel));
});
for (const control of $$('[data-export]')) control.addEventListener('click', () => void runExport(control.dataset.export));
on('zoom', 'change', updateZoom);
on('zoom-custom','input',updateZoom);
function setTheme(value) {
  document.documentElement.dataset.theme = value;
  $('theme-label').textContent = value === 'dark' ? '浅色外观' : '深色外观';
}
try { setTheme((localStorage.getItem('sky_zhiyi_studio_theme') || localStorage.getItem('sky_zhiyi_theme_v25')) === 'dark' ? 'dark' : 'light'); }
catch { setTheme('light'); }
act('theme', () => {
  const value = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(value);
  try { localStorage.setItem('sky_zhiyi_studio_theme', value); } catch {}
  $('more-menu').open = false;
});
act('mobile-save', () => {
  apply(doc => updateField(doc, activeField, $('mobile-edit-value').value));
  $('mobile-edit').close();
});
on('doc-picker', 'change', event => { store.load(event.target.value); docChanged(); });
on('doc-title', 'input', event => {
  store.apply(doc => { doc.title = event.target.value.trim() || '未命名简历'; }, 'document-title');
  renderButtons();
});
on('doc-title', 'blur', () => {
  store.closeGroup();
  $('doc-title').value = active().title;
  const option = $('doc-picker').selectedOptions[0];
  if (option) option.textContent = active().title;
});
on('job-description', 'input', event => {
  store.apply(doc => { doc.job = {...(doc.job || {title: '', city: ''}), description: event.target.value}; }, 'job-description');
  renderButtons();
});
on('job-description', 'blur', () => store.closeGroup());
act('preview', () => { preview = !preview; render(); });
act('undo', () => { if (store.undo()) render(); });
act('redo', () => { if (store.redo()) render(); });
act('new-doc', () => { controller.run('resume.create'); docChanged(); });
act('history-open', () => { renderHistory(); $('history-dialog').showModal(); });
act('save-version', () => {
  const input = $('version-name');
  const title = input.value.trim() || '版本 ' + (store.versions.length + 1);
  if (store.version(title)) input.value = '';
  renderHistory();
});
act('duplicate-doc', () => { store.duplicate(); docChanged(); $('history-dialog').close(); });
// Confirm deletion and keep the empty workspace valid. / 删除后保留真实空状态。
function deleteCurrentDocument() {
  if (!confirm('删除这份简历及其历史版本？已导出的文件和投递历史不会被删除。')) return;
  if (!store.deleteDocument(active().id)) { status('删除失败：工作区已变化或存储不可用，请刷新后重试。', true); return; }
  if ($('history-dialog').open) $('history-dialog').close();
  if (!store.documents.some(row => row.kind === 'personal')) { location.assign('../#home'); return; }
  docChanged();
}
act('delete-doc', deleteCurrentDocument);
act('delete-current-doc', deleteCurrentDocument);
act('import-open', () => $('import-dialog').showModal());
const invalidateImport = () => {
  importDraft = null;
  $('confirm-import').disabled = true;
  $('import-preview').hidden = true;
  $('import-status').textContent = '';
};
on('import-file', 'change', invalidateImport);
on('import-paste', 'input', invalidateImport);
act('parse-import', async () => {
  invalidateImport();
  const file = $('import-file').files[0];
  const pasted = $('import-paste').value;
  $('import-status').textContent = '正在读取…';
  try {
    const result = await parseImport(file, pasted);
    if (file !== $('import-file').files[0] || pasted !== $('import-paste').value) return;
    importDraft = result;
    $('import-preview').textContent = plainText(importDraft) || '仅含文档设置';
    $('import-preview').hidden = false;
    $('import-status').textContent = importDraft.kind === 'sample' ? '示例文档将保持独立。' : '确认后新建简历。';
    $('confirm-import').disabled = false;
  } catch (error) { $('import-status').textContent = error.message; }
});
act('confirm-import', () => {
  if (!importDraft) return;
  controller.run('resume.import', {document: importDraft}, {userConfirmed: true});
  docChanged();
  $('import-dialog').close();
  $('import-file').value = '';
  $('import-paste').value = '';
  invalidateImport();
  if (matchMobile.matches) setMobile('canvas');
});
on('photo', 'change', async event => {
  const file = event.target.files[0];
  const doc = active().id;
  if (!file) return;
  try {
    const data = await readPhoto(file);
    if (doc !== active().id) return;
    apply(draft => { setStyle(draft, 'photo', data); setStyle(draft, 'showPhoto', true); });
  } catch (error) { status(error.message, true); }
  finally { event.target.value = ''; }
});
act('clear-photo', () => apply(doc => { setStyle(doc, 'photo', ''); setStyle(doc, 'showPhoto', false); }));
act('fit-page', fitPage);
act('job-review', jobReport);
act('whole-review',wholeReview);
act('craft-draft', openCraft);
act('suggest', () => { alternate = false; void suggest(); });
act('cancel-suggest', () => request?.abort());
on('rewrite-provider', 'change', event => {
  $('cloud-notice').hidden = $('rewrite-instructions').hidden = event.target.value !== 'cloud';
});
act('memory-open', () => { renderMemory(); $('memory-dialog').showModal(); });
act('add-evidence', () => action(() => {
  const quote = $('evidence-quote').value.trim();
  if (!quote) throw new Error('请填写证据原文');
  const url = $('evidence-url').value.trim();
  if (url && !safeLink(url)) throw new Error('来源链接需以 http:// 或 https:// 开头');
  apply(doc => addEvidence(doc, {quote, url, title: $('evidence-title').value, confirmed: $('evidence-confirmed').checked}));
  for (const id of ['evidence-title', 'evidence-quote', 'evidence-url']) $(id).value = '';
  $('evidence-confirmed').checked = false;
}));
document.addEventListener('pointerdown', event => {
  for (const menu of $$('details.menu[open]')) if (!menu.contains(event.target)) menu.open = false;
  if (!entryMenu.contains(event.target) && !event.target.closest('[data-entry-tools]')) entryMenu.hidden = true;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    for (const menu of $$('details.menu[open]')) menu.open = false;
    floating.hidden = true;
    entryMenu.hidden = true;
    if (!composing && event.target.closest('[contenteditable]')) {
      getSelection()?.removeAllRanges();
      event.target.blur();
      $('canvas-stage').focus({preventScroll:true});
    }
  }
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing || composing) return;
  const key = event.key.toLowerCase();
  if (key === 's') {event.preventDefault();store.save();return;}
  if (['b','i'].includes(key) && event.target.closest('[contenteditable][data-field]')) {
    event.preventDefault();
    highlightSelection();
    toggleFormat(key === 'b' ? 'bold' : 'italic');
    return;
  }
  if (event.target.closest('input, textarea')) return;
  if (!['z', 'y'].includes(key)) return;
  event.preventDefault();
  const field = activeField;
  if ((key === 'y' || event.shiftKey ? store.redo : store.undo)()) {
    render();
    if (field && !preview) jump(field);
  }
});

try {
  const handoff = sessionStorage.getItem('sky_zhiyi_studio_handoff');
  if (handoff) {
    sessionStorage.removeItem('sky_zhiyi_studio_handoff');
    const value = JSON.parse(handoff);
    if (value.kind === 'open') {
      if (!store.documents.some(row => row.id === value.id)) throw Error('简历已删除或不存在');
      store.load(value.id);
    } else if (value.kind === 'new') {
      store.add(newResume());
    } else if (value.kind === 'career-job') {
      store.add(draftFromCareerFacts(value, value.references, openCareerMemory(localStorage)));
      if (!matchMobile.matches) setTool('assistant');
    } else if (value.kind === 'job') {
      const draft = structuredClone(active().kind === 'personal' ? active() : newResume());
      draft.title = value.title ? '岗位版本 · ' + value.title : '岗位版本';
      draft.job = {title: value.title || '', city: value.city || '', description: value.description || '', id: value.jobId || ''};
      store.add(draft);
      if (!matchMobile.matches) setTool('assistant');
    } else if (value.kind === 'material' && value.text) {
      $('import-paste').value = value.text;
      $('import-dialog').showModal();
    }
  }
} catch { status('旧版页面传入的内容无法读取', true); }
setLeft(active().kind === 'sample' ? 'templates' : leftView);
setMobile('canvas');
render();
if (store.initialIssue) status(store.initialIssue, true);
else if (store.save() && store.migrated) status('旧版草稿已恢复，请核对经历');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./worker.js',{type:'module'}).catch(() => {});
}
