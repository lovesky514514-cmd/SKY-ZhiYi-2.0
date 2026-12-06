import {docId, fromLegacy, newResume, readDocument} from './document.mjs';

export const storageKey = 'sky_zhiyi_studio_v1';
export const legacyKey = 'sky_zhiyi_builder_draft_v14';
const historyLimit = 80;

export function openStudio(storage, onSave = () => {}) {
  let lastRaw;
  let initialIssue = '';
  let database;
  try {
    lastRaw = storage.getItem(storageKey);
    if (lastRaw) {
      const stored = JSON.parse(lastRaw);
      if (stored.version !== 1 || !Array.isArray(stored.documents)) throw new Error('工作区版本无法识别');
      database = {
        version: 1, active: stored.active, migrated: Boolean(stored.migrated),
        documents: stored.documents.map(entry => ({
          document: readDocument(entry.document),
          versions: (entry.versions ?? []).map(version => ({
            id: version.id, title: version.title, document: readDocument(version.document)
          }))
        }))
      };
    }
  } catch {
    initialIssue = '本地工作区无法读取。请先导出当前内容，检查浏览器存储后再保存。';
  }
  if (!database) {
    let migrated;
    try {
      const old = storage.getItem(legacyKey);
      if (!lastRaw && old) migrated = fromLegacy(JSON.parse(old));
    } catch {
      initialIssue ||= '旧版草稿读取失败。原数据仍在浏览器中。';
    }
    database = {version: 1, active: migrated?.id ?? null, migrated: Boolean(migrated), documents: migrated ? [{document: migrated, versions: []}] : []};
  }
  const scratch = () => ({document: newResume(), versions: []});
  let active = database.documents.find(entry => entry.document.id === database.active) ?? database.documents[0] ?? scratch();
  database.active = database.documents.includes(active) ? active.document.id : null;
  let undo = [];
  let redo = [];
  let group = null;
  let dirty = false;

  // Reject stale writes from another tab. / 防止跨页面覆盖。
  function save() {
    try {
      if (storage.getItem(storageKey) !== lastRaw || initialIssue && lastRaw) {
        throw new Error('另一个页面已修改工作区，或已保存的数据无法读取。请先导出备份，再刷新页面。');
      }
      const next = JSON.stringify(database);
      storage.setItem(storageKey, next);
      lastRaw = next;
      dirty = false;
      onSave({ok: true});
      return true;
    } catch (error) {
      dirty = true;
      onSave({ok: false, message: error.name === 'QuotaExceededError'
        ? '浏览器存储已满。请导出备份或移除较大的照片及历史版本。' : error.message});
      return false;
    }
  }

  function replace(next) {
    next.revision = active.document.revision + 1;
    next.updatedAt = new Date().toISOString();
    active.document = next;
    if (!database.documents.includes(active)) { database.documents.push(active); database.active = next.id; }
    save();
  }

  // Group successive edits into one undo entry. / 合并连续编辑的撤销记录。
  function apply(edit, editGroup = null) {
    const next = structuredClone(active.document);
    edit(next);
    if (JSON.stringify(next) === JSON.stringify(active.document)) return false;
    if (!editGroup || group !== editGroup) {
      undo.push(active.document);
      if (undo.length > historyLimit) undo.shift();
    }
    group = editGroup;
    redo = [];
    replace(next);
    return true;
  }

  function step(from, to) {
    if (!from.length) return false;
    to.push(active.document);
    group = null;
    replace(from.pop());
    return true;
  }

  function begin(entry) {
    active = entry;
    database.active = entry.document.id;
    undo = [];
    redo = [];
    group = null;
    save();
    return active.document;
  }

  function add(document) {
    const copy = readDocument(document);
    copy.id = docId();
    copy.revision = 0;
    const entry = {document: copy, versions: []};
    database.documents.push(entry);
    return begin(entry);
  }

  function load(id) {
    const entry = database.documents.find(row => row.document.id === id);
    if (entry && entry !== active) begin(entry);
    return active.document;
  }

  // Restore in-memory state on failed deletion. / 删除失败时回滚状态。
  function deleteDocument(id) {
    const index = database.documents.findIndex(row => row.document.id === id);
    if (index < 0) return false;
    const previous = { documents: database.documents.slice(), active, activeId: database.active, undo, redo, group };
    const [removed] = database.documents.splice(index, 1);
    if (removed === active) {
      active = database.documents[Math.min(index, database.documents.length - 1)] ?? scratch();
      database.active = database.documents.includes(active) ? active.document.id : null;
      undo = []; redo = []; group = null;
    }
    if (save()) return true;
    database.documents = previous.documents; active = previous.active; database.active = previous.activeId;
    undo = previous.undo; redo = previous.redo; group = previous.group;
    return false;
  }

  // Save an independent document snapshot. / 保存独立版本快照。
  function version(title) {
    if (!database.documents.includes(active)) { database.documents.push(active); database.active = active.document.id; }
    active.versions.unshift({id: docId(), title, document: structuredClone(active.document)});
    return save();
  }

  function restore(id) {
    const version = active.versions.find(entry => entry.id === id);
    if (!version) return false;
    return apply(draft => Object.assign(draft, structuredClone(version.document)));
  }

  function renameDocument(id, title) {
    const entry = database.documents.find(row => row.document.id === id);
    title = String(title ?? '').trim().slice(0, 160);
    if (!entry || !title) throw Error('请选择简历并填写名称');
    const before = entry.document;
    entry.document = {...before, title, revision: before.revision + 1, updatedAt: new Date().toISOString()};
    if (save()) return true;
    entry.document = before;
    return false;
  }
  function duplicateDocument(id) {
    const entry = database.documents.find(row => row.document.id === id);
    if (!entry) throw Error('简历不存在');
    const document = readDocument(structuredClone(entry.document));
    document.id = docId(); document.title = (document.title + ' · 副本').slice(0,160);
    document.revision = 0; document.updatedAt = new Date().toISOString();
    database.documents.push({document, versions: []});
    if (save()) return document;
    database.documents.pop();
    return null;
  }
  return {
    get document() { return active.document; },
    get documents() { return database.documents.map(entry => entry.document); },
    get versions() { return active.versions.slice(); },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    get dirty() { return dirty; },
    initialIssue, migrated: database.migrated, save, apply, add, load, deleteDocument, renameDocument, duplicateDocument, version, restore,
    closeGroup() { group = null; },
    undo() { return step(undo, redo); },
    redo() { return step(redo, undo); },
    duplicate() {
      const copy = structuredClone(active.document);
      copy.title += ' · 副本';
      return add(copy);
    },
    deleteVersion(id) {
      active.versions = active.versions.filter(entry => entry.id !== id);
      return save();
    }
  };
}
