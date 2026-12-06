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
  if (!database?.documents.length) {
    let migrated;
    try {
      const old = storage.getItem(legacyKey);
      if (!lastRaw && old) migrated = fromLegacy(JSON.parse(old));
    } catch {
      initialIssue ||= '旧版草稿读取失败。原数据仍在浏览器中。';
    }
    const document = migrated ?? newResume();
    database = {version: 1, active: document.id, migrated: Boolean(migrated), documents: [{document, versions: []}]};
  }
  let active = database.documents.find(entry => entry.document.id === database.active) ?? database.documents[0];
  database.active = active.document.id;
  let undo = [];
  let redo = [];
  let group = null;
  let dirty = false;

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
    save();
  }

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

  function deleteDocument(id) {
    const index = database.documents.findIndex(row => row.document.id === id);
    if (index < 0) return;
    const [removed] = database.documents.splice(index, 1);
    if (removed === active) {
      if (!database.documents.length) add(newResume());
      else begin(database.documents[Math.min(index, database.documents.length - 1)]);
    } else save();
  }

  function version(title) {
    active.versions.unshift({id: docId(), title, document: structuredClone(active.document)});
    return save();
  }

  function restore(id) {
    const version = active.versions.find(entry => entry.id === id);
    if (!version) return false;
    return apply(draft => Object.assign(draft, structuredClone(version.document)));
  }

  return {
    get document() { return active.document; },
    get documents() { return database.documents.map(entry => entry.document); },
    get versions() { return active.versions.slice(); },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    get dirty() { return dirty; },
    initialIssue, migrated: database.migrated, save, apply, add, load, deleteDocument, version, restore,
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
