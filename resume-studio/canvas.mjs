import {formatSegments, profileLabels} from './document.mjs';
import {resolvedStyle, sidebarKinds} from './templates.mjs';
import {drawIcon} from './icons.mjs';

export const fonts = {
  sans: '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", Arial, sans-serif',
  serif: '"Noto Serif SC", "Noto Serif CJK SC", "Songti SC", SimSun, Georgia, serif',
  mono: 'Consolas, "Microsoft YaHei", monospace'
};
const pageRatio = 297 / 210;

export function node(tag, className, text) {
  const value = document.createElement(tag);
  if (className) value.className = className;
  if (text !== undefined) value.textContent = text;
  return value;
}

export function button(label, listener, title) {
  const value = node('button', '', label);
  value.type = 'button';
  if (title) {
    value.title = title;
    value.setAttribute('aria-label', title);
  }
  value.addEventListener('click', listener);
  return value;
}

export function safeLink(value, type = 'website') {
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? 'mailto:' + value : '';
  if (type === 'phone') return /^[+\d() .-]+$/.test(value) ? 'tel:' + value.replace(/[^+\d]/g, '') : '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function dress(value, format) {
  if (format.bold) value.style.fontWeight = 'bold';
  if (format.italic) value.style.fontStyle = 'italic';
  if (format.underline) value.style.textDecoration = 'underline';
  if (format.size) value.style.fontSize = format.size + 'pt';
  if (format.color) value.style.color = format.color;
  if (format.font) value.style.fontFamily = fonts[format.font];
}

function fieldNode(entry, tag, className, label, editable, linkType, doc, options = {}) {
  const format = doc.formatting[entry.id] ?? {};
  const value = node(tag, className);
  const marks = doc.inlineFormats[entry.id] ?? [];
  const defaultLink = safeLink(format.link || '') || (linkType ? safeLink(entry.value.trim(), linkType) : '');
  function append(parent, source, offset) {
    if (!source) return;
    if (!marks.length && (editable || !defaultLink)) { parent.append(source); return; }
    for (const part of formatSegments(source, marks, offset)) {
      const href = editable ? '' : (Object.hasOwn(part.style,'link') ? safeLink(part.style.link) : defaultLink);
      const span = node(href ? 'a' : 'span', '', part.value);
      if (href) span.href = href;
      dress(span, part.style);
      if (part.style.bold === false) span.style.fontWeight = 'normal';
      if (part.style.italic === false) span.style.fontStyle = 'normal';
      if (part.style.underline === false) span.style.textDecoration = 'none';
      parent.append(span);
    }
  }
  let offset = options.offset ?? 0;
  if (options.bullets && entry.value.trim()) {
    const list = node('ul', 'entry-points');
    const pieces = entry.value.split('\n');
    for (const [index,line] of pieces.entries()) {
      if (line || index < pieces.length - 1) {
        const point = node('li', line.trim() ? '' : 'empty-point');
        const marker = /^[•·]\s+/.exec(line)?.[0].length ?? 0;
        append(point, editable ? line : line.slice(marker), offset + (editable ? 0 : marker));
        if (!line) point.append(node('br'));
        if (marker && editable) point.classList.add('typed-point');
        list.append(point);
      }
      offset += line.length + 1;
    }
    value.append(list);
  } else if (options.splitName && entry.value.trim()) {
    const surname = /\s+\S+\s*$/.exec(entry.value);
    const parts = surname
      ? [entry.value.slice(0,surname.index),entry.value.slice(surname.index)]
      : /^\p{Script=Han}.{1,}$/u.test(entry.value) ? ['',entry.value.charAt(0),entry.value.slice(1)] : [entry.value];
    for (const [index,part] of parts.entries()) {
      const container = index === 1 ? node('span','split-surname') : value;
      append(container,part,offset);
      if (container !== value) value.append(container);
      offset += part.length;
    }
  } else append(value, entry.value, offset);
  dress(value, format);
  value.dataset.field = entry.id;
  if (!editable) return value;
  value.contentEditable = 'plaintext-only';
  value.setAttribute('role', 'textbox');
  value.setAttribute('aria-label', label);
  value.dataset.placeholder = label;
  value.dataset.multiline = String(tag === 'div');
  if (options.optional) value.dataset.optional = '';
  if (tag === 'div') value.setAttribute('aria-multiline', 'true');
  return value;
}

function header(doc, editable, style) {
  const wrapper = node('header', 'resume-header');
  const content = node('div', 'resume-header-text');
  const contact = node('div', 'contact');
  const keys = style.template === 'product' ? ['name','headline','website','email','phone','location'] : Object.keys(doc.profile);
  for (const key of keys) {
    const entry = doc.profile[key];
    if (!editable && !entry.value.trim()) continue;
    const field = fieldNode(entry, key === 'name' ? 'h2' : 'p',
      key === 'name' ? 'name' : key === 'headline' ? 'headline' : 'contact-' + key,
      profileLabels[key], editable, key, doc, {optional:key !== 'name',splitName:key === 'name' && style.preset.nameTreatment === 'split'});
    if (key === 'name' || key === 'headline') content.append(field);
    else contact.append(field);
  }
  if (contact.children.length) (style.preset.header === 'split' ? wrapper : content).append(contact);
  if (content.children.length) wrapper.append(content);
  if (doc.style.photo && doc.style.showPhoto) {
    const image = node('img', 'photo ' + doc.style.photoPosition);
    image.src = doc.style.photo;
    image.alt = '简历照片';
    if (editable) {
      const target = node('button','photo-target ' + style.photoPosition);
      target.type = 'button';
      target.dataset.photoTarget = '';
      target.setAttribute('aria-label','设置简历照片');
      target.append(image);
      wrapper.append(target);
    } else wrapper.append(image);
  }
  return wrapper;
}

function renderEntry(item, editable, doc, section, segment) {
  const entry = node('article', 'resume-entry');
  const meta = node('div', 'entry-meta');
  if ([item.title,item.subtitle,item.date,item.body].some(value => value.value.trim())) entry.classList.add('has-content');
  if (!segment?.start) {
    entry.id = 'entry-' + item.id;
    entry.dataset.item = item.id;
    if (editable || item.title.value.trim()) meta.append(fieldNode(item.title, 'h3', 'entry-title', '条目标题', editable, '', doc,{optional:true}));
    if (editable || item.date.value.trim()) meta.append(fieldNode(item.date, 'p', 'entry-date', '时间', editable, '', doc,{optional:true}));
    if (editable || item.subtitle.value.trim()) meta.append(fieldNode(item.subtitle, 'p', 'entry-subtitle', '机构或职责', editable, '', doc,{optional:true}));
    if (editable) {
      const tools = node('button','entry-tools');
      tools.type = 'button';
      tools.dataset.entryTools = item.id;
      tools.setAttribute('aria-label','条目操作');
      tools.append(drawIcon('more'));
      entry.append(tools);
    }
  }
  if (meta.children.length) entry.append(meta);
  if (editable || item.body.value.trim()) {
    const source = segment ? {...item.body, value: item.body.value.slice(segment.start, segment.end)} : item.body;
    const bullets = ['projects','experience','research'].includes(section.kind) && item.body.value.includes('\n');
    const body = fieldNode(source, 'div', 'entry-body', segment?.start ? '经历正文（续）' : '经历正文', editable, '', doc,
      {bullets, offset:segment?.start ?? 0, optional:true});
    if (segment) {
      body.dataset.partStart = segment.start;
      body.dataset.partEnd = segment.end;
    }
    entry.append(body);
  }
  return entry;
}

function fitName(field, standard, minimum, fraction) {
  if (!field?.textContent || field.style.fontSize) return;
  field.style.whiteSpace = 'nowrap';
  const width = field.getBoundingClientRect().width * fraction;
  const range = document.createRange();
  range.selectNodeContents(field);
  const naturalWidth = range.getBoundingClientRect().width;
  if (naturalWidth > width) {
    field.classList.add('name-constrained');
    field.style.setProperty('--name-fit',Math.max(minimum,standard * width / naturalWidth) + 'pt');
  }
  field.style.whiteSpace = '';
}

export function renderCanvas(canvas, doc, editable = true) {
  canvas.replaceChildren();
  const records = [];
  let page, column;
  let oversized = 0;
  const style = resolvedStyle(doc.style);
  const lead = header(doc, editable, style);
  const leadRegion = style.columns && style.preset.header === 'side' ? 'side' : '';
  const railPhoto = style.columns && style.preset.photo === 'side' && style.photoPosition === 'left'
    ? lead.querySelector(':scope > .photo, :scope > .photo-target') : null;
  if (railPhoto) railPhoto.remove();
  const mainContact = style.columns && style.preset.contact === 'main' ? lead.querySelector('.contact') : null;
  if (mainContact) mainContact.remove();
  const magazine = style.columns === 'magazine';
  const signature = style.preset.nameTreatment === 'signature' ? lead.querySelector('.name') : null;
  if (signature) {
    signature.classList.add('paper-signature');
    signature.remove();
  }
  const regions = magazine ? ['side','middle','edge','main'] : style.columns ? ['main','side'] : ['main'];
  const entryCount = doc.sections.filter(section => !section.hidden)
    .reduce((total,section) => total + section.items.filter(item => !item.hidden && [item.title,item.body,item.subtitle,item.date]
      .some(field => field.value.trim())).length,0);
  function recordAt(index) {
    if (records[index]) return records[index];
    const paper = node('article', 'paper ' + style.template + (style.columns ? ' two-columns side-' + style.columns : '') +
      (style.blackAndWhite || style.template === 'minimal' ? ' monochrome' : ''));
    if (style.preset.source) paper.classList.add('paper-curated');
    paper.setAttribute('aria-label', '第 ' + (index + 1) + ' 页');
    if (entryCount >= 12) paper.dataset.density = 'long';
    const properties = {
      'margin': style.margin + 'mm', 'font': fonts[style.font], 'font-size': style.fontSize + 'pt',
      'line': style.lineHeight, 'accent': style.accent, 'text': style.color,
      'gap': style.gap + 'mm', 'photo': style.photoSize + 'mm', 'crop': style.photoCrop
    };
    for (const [name, value] of Object.entries(properties)) paper.style.setProperty('--paper-' + name, value);
    if (index === 0 && lead.children.length && !leadRegion) paper.append(lead);
    const flow = node('div','paper-flow');
    const columns = Object.fromEntries(regions.map(region => {
      const column = node('div',region + '-flow');
      flow.append(column);
      return [region,column];
    }));
    if (index === 0) {
      if (leadRegion && lead.children.length) columns.side.append(lead);
      if (railPhoto) columns.side.append(railPhoto);
      if (mainContact) columns.main.append(mainContact);
      if (signature) paper.append(signature);
    }
    paper.append(flow);
    canvas.append(paper);
    if (index === 0) {
      // Measure the full name and allow wrapping at the readable minimum.
      if (signature) fitName(signature,92,29,.89);
      else if (style.preset.fitName) fitName(lead.querySelector('.name'),...style.preset.fitName);
    }
    return records[index] = {paper, ...columns};
  }

  let pageIndex = 0;
  let region = 'main';
  function usePage(index) {
    pageIndex = index;
    const record = recordAt(index);
    page = record.paper;
    column = record[region];
  }
  function hasLead() {
    return pageIndex === 0 && ((lead.children.length && (!leadRegion || leadRegion === region)) ||
      (region === 'side' && railPhoto) || (region === 'main' && mainContact));
  }
  function fits() {
    const last = column.lastElementChild || (hasLead() ? lead : null);
    if (!last) return true;
    const bounds = page.getBoundingClientRect();
    // Reserve a small physical margin for Chromium's PDF rounding. 为打印取整留余量。
    const bottom = bounds.top + bounds.width * (pageRatio - (style.margin + 1.5) / 210)
      - (pageIndex === 0 && signature ? signature.getBoundingClientRect().height : 0);
    return !page.classList.contains('oversize') && last.getBoundingClientRect().bottom <= bottom;
  }
  function allowNaturalBreaks() {
    if (!fits() && !page.classList.contains('oversize')) {
      page.classList.add('oversize');
      oversized++;
    }
  }
  function fillRegion(target) {
    region = target;
    usePage(0);
    allowNaturalBreaks();
    const sections = doc.sections.filter(section => {
      const inSide = style.preset.sideKinds?.includes(section.kind) ?? sidebarKinds.has(section.kind);
      const defaultRegion = magazine && inSide
        ? ({skills:'edge',custom:'middle'})[section.kind] || 'side' : inSide ? 'side' : 'main';
      const custom = doc.sectionStyles[section.id]?.region;
      const selected = !magazine && ['middle','edge'].includes(custom) ? 'side' : custom || defaultRegion;
      return !section.hidden && (!style.columns || selected === target);
    });
    for (const section of sections) {
      const items = section.items.filter(item => !item.hidden && (editable ||
        [item.title, item.subtitle, item.date, item.body].some(field => field.value.trim())));
      if (!editable && !items.length) continue;
      let block;
      let list;
      function addSection(continued) {
        block = node('section', 'resume-section');
        block.dataset.kind = section.kind;
        block.dataset.section = section.id;
        const custom = doc.sectionStyles[section.id];
        if (custom?.gap) block.style.setProperty('--section-gap', custom.gap + 'mm');
        if (custom?.titleStyle) block.dataset.titleStyle = custom.titleStyle;
        list = node('div', 'resume-items');
        if (!continued) {
          block.id = 'section-' + section.id;
          const title = fieldNode(section.title, 'h2', '', '栏目名称', editable, '', doc);
          if (editable || section.title.value.trim()) block.append(title);
        }
        block.append(list);
        column.append(block);
      }
      if (page.classList.contains('oversize')) usePage(pageIndex+1);
      addSection(false);
      if (!items.length) {
        if (!fits() && (column.children.length > 1 || hasLead())) {
          block.remove();
          usePage(pageIndex+1);
          addSection(false);
        }
        continue;
      }
      for (const [index, data] of items.entries()) {
        const entry = renderEntry(data, editable, doc, section);
        list.append(entry);
        if (fits()) continue;
        const maximumHeight = page.getBoundingClientRect().width * (pageRatio - (style.margin * 2 + 3) / 210);
        if (entry.getBoundingClientRect().height > maximumHeight && data.body.value.length > 1) {
          entry.remove();
          let start = 0;
          const length = data.body.value.length;
          while (start < length) {
            const whole = renderEntry(data, editable, doc, section, {start, end: length});
            list.append(whole);
            if (fits()) break;
            whole.remove();
            let low = start;
            let high = length - 1;
            while (low < high) {
              const middle = Math.ceil((low + high) / 2);
              const trial = renderEntry(data, editable, doc, section, {start, end: middle});
              list.append(trial);
              if (fits()) low = middle;
              else high = middle - 1;
              trial.remove();
            }
            if (low > start) {
              const newline = data.body.value.lastIndexOf('\n', low - 1);
              let end = newline >= start + (low - start) * .75 ? newline + 1 : low;
              if (/[\uD800-\uDBFF]/.test(data.body.value[end - 1] ?? '')) end--;
              if (end <= start) end = Math.min(start + 2, length);
              list.append(renderEntry(data, editable, doc, section, {start, end}));
              start = end;
            } else if (column.querySelectorAll('.resume-section').length === 1 && !list.children.length && !hasLead()) {
              list.append(whole);
              allowNaturalBreaks();
              break;
            } else if (!list.children.length) block.remove();
            if (start === length) break;
            usePage(pageIndex+1);
            addSection(start > 0 || index > 0);
          }
          continue;
        }
        const onlyContent = column.querySelectorAll('.resume-section').length === 1 && list.children.length === 1 && !hasLead();
        if (!onlyContent) {
          entry.remove();
          if (!list.children.length) block.remove();
          usePage(pageIndex+1);
          addSection(index > 0);
          list.append(entry);
        }
        allowNaturalBreaks();
      }
    }
  }
  regions.forEach(fillRegion);
  if (style.columns && style.preset.keepRailTogether && records.length > 1) {
    const last = records.at(-1);
    const previous = records.at(-2);
    const tail = last.side.querySelectorAll('.has-content');
    const previousItems = previous.side.querySelectorAll('.has-content');
    const before = [...previousItems].at(-1);
    if (tail.length === 1 && before && !last.main.querySelector('.has-content') &&
        (previousItems.length > 1 || previous.main.querySelector('.has-content'))) {
      const block = before.closest('.resume-section');
      const nextBlock = tail[0].closest('.resume-section');
      const ownList = before.parentElement;
      const nextSibling = before.nextSibling;
      const wholeSection = ownList.children.length === 1 && block.dataset.section !== nextBlock.dataset.section;
      if (wholeSection) last.side.prepend(block);
      else if (block.dataset.section === nextBlock.dataset.section) nextBlock.querySelector('.resume-items').prepend(before);
      else {
        const continuation = block.cloneNode(false);
        continuation.removeAttribute('id');
        const list = node('div','resume-items');
        list.append(before);
        continuation.append(list);
        last.side.prepend(continuation);
      }
      region = 'side';
      usePage(records.length - 1);
      if (!fits()) {
        if (wholeSection) previous.side.append(block);
        else {
          const movedList = before.parentElement;
          ownList.insertBefore(before,nextSibling);
          if (!movedList.children.length) movedList.parentElement.remove();
        }
      } else if (!ownList.children.length) {
        const heading = block.querySelector('h2');
        if (heading && !nextBlock.querySelector('h2')) nextBlock.prepend(heading);
        block.remove();
      }
    }
  }
  return {pages:records.length, oversized};
}
