import {button, node} from './canvas.mjs';
import {addItem, duplicateItem, duplicateSection, moveEntry, removeEntry, sectionLabels} from './document.mjs';
import {drawIcon} from './icons.mjs';

export function renderOutline(root, doc, callbacks) {
  const {jump, apply, selected} = callbacks;
  root.replaceChildren();
  let dragging = null;
  const fields = row => [row.title, row.subtitle, row.date, row.body].filter(Boolean);

  function row(entry, owner, name, onJump) {
    const list = owner ? owner.items : doc.sections;
    const index = list.indexOf(entry);
    const change = (draft, edit) => edit(owner ? draft.sections.find(s => s.id === owner.id).items : draft.sections, draft);
    const wrapper = node('div', 'outline-row' + (owner ? ' outline-item' : ''));
    wrapper.dataset.row = entry.id;
    wrapper.dataset.hidden = String(entry.hidden);
    wrapper.classList.toggle('selected', fields(entry).some(field => field.id === selected));
    const handle = node('span', 'handle');
    handle.append(drawIcon('grip'));
    handle.draggable = true;
    handle.setAttribute('aria-hidden', 'true');
    const group = owner?.id || 'sections';
    handle.addEventListener('dragstart', event => {
      dragging = {id: entry.id, group};
      event.dataTransfer.setData('text/plain', entry.id);
      event.dataTransfer.effectAllowed = 'move';
    });
    handle.addEventListener('dragend', () => { dragging = null; });
    wrapper.addEventListener('dragover', event => {
      if (dragging?.group === group && dragging.id !== entry.id) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        wrapper.classList.add('drag-target');
      }
    });
    wrapper.addEventListener('dragleave', () => wrapper.classList.remove('drag-target'));
    wrapper.addEventListener('drop', event => {
      wrapper.classList.remove('drag-target');
      if (dragging?.group !== group) return;
      event.preventDefault();
      apply(draft => change(draft, rows => moveEntry(rows, dragging.id, index)));
      dragging = null;
    });
    const label = button(name, onJump);
    label.className = 'outline-label';
    label.title = name;
    const menu = node('details', 'menu');
    const summary = node('summary', 'icon');
    summary.append(drawIcon('more'));
    summary.setAttribute('aria-label', name + ' 操作');
    const actions = node('div', 'menu-body');
    function action(title, edit, enabled = true) {
      const control = button(title, () => apply(edit));
      control.disabled = !enabled;
      actions.append(control);
    }
    action('上移', draft => change(draft, rows => moveEntry(rows, entry.id, index - 1)), index > 0);
    action('下移', draft => change(draft, rows => moveEntry(rows, entry.id, index + 1)), index < list.length - 1);
    if (!owner) {
      action('新增条目', draft => addItem(draft, entry.id));
      action('复制栏目', draft => duplicateSection(draft, entry.id));
      action(entry.hidden ? '显示栏目' : '隐藏栏目',
        draft => { draft.sections.find(s => s.id === entry.id).hidden = !entry.hidden; });
    } else {
      action('复制条目', draft => duplicateItem(draft,owner.id,entry.id));
      action(entry.hidden ? '显示条目' : '隐藏条目',
        draft => change(draft,rows => {rows.find(item => item.id === entry.id).hidden = !entry.hidden;}));
    }
    action(owner ? '删除条目' : '删除栏目', draft => change(draft, (rows) => removeEntry(draft, rows, entry.id)));
    menu.append(summary, actions);
    wrapper.append(handle, label, menu);
    return wrapper;
  }

  const profile = button('基本信息', () => jump(doc.profile.name.id));
  profile.className = 'outline-label';
  const top = node('div', 'outline-row');
  top.append(profile);
  root.append(top);
  for (const section of doc.sections) {
    const title = section.title.value.trim() || sectionLabels[section.kind];
    root.append(row(section, null, title + (section.hidden ? '（隐藏）' : ''), () => jump(section.title.id)));
    if (section.hidden) continue;
    section.items.forEach((item, index) => {
      const label = item.title.value.trim() || item.body.value.trim().split('\n')[0] || '条目 ' + (index + 1);
      root.append(row(item, section, label, () => jump(item.title.id)));
    });
  }
}
