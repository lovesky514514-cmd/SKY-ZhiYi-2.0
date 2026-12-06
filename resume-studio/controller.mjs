import {applySuggestion, craftFromEvidence, evidenceStatus, propose, setClaim} from './assistant.mjs';
import {fieldById, newResume, plainText, setStyle} from './document.mjs';

export function createResumeController(store, services) {
  const current = () => store.document;
  const guarded = new Set(['resume.import', 'resume.apply_patch', 'resume.restore_version', 'resume.export', 'memory.confirm']);
  const modes = {
    'resume.create': ({title}) => store.add(newResume({title})),
    'resume.import': ({document}) => store.add(document),
    'resume.read': () => structuredClone(current()),
    'resume.generate': ({job, evidenceIds}) => {
      const draft = craftFromEvidence(current(), job, evidenceIds);
      const purpose = job.title + ' ' + job.description;
      if (/研究|科研|博士|research|academic/i.test(purpose)) setStyle(draft, 'template', 'academic');
      else if (/前端|开发|engineer|developer/i.test(purpose)) setStyle(draft, 'template', 'compact');
      return draft;
    },
    'resume.review': ({document = current()}) => ({text: plainText(document), layout: services.measure(document)}),
    'resume.verify': ({fieldId}) => evidenceStatus(current(), fieldId),
    'resume.suggest_patch': ({fieldId, base = current(), ...options}) => propose(base, fieldId, options),
    'resume.apply_patch': ({suggestion, reviewed}) => store.apply(doc => applySuggestion(doc, suggestion, reviewed)),
    'resume.change_template': ({template}) => store.apply(doc => setStyle(doc, 'template', template)),
    'resume.export': ({format}) => services.exportFile(current(), format),
    'resume.list_versions': () => store.versions.map(version => ({id: version.id, title: version.title})),
    'resume.restore_version': ({id}) => store.restore(id),
    'memory.retrieve': ({fieldId}) => structuredClone(fieldId
      ? current().evidence.filter(e => current().claims[fieldId]?.evidenceIds.includes(e.id))
      : current().evidence),
    'memory.confirm': ({fieldId, evidenceIds, reviewed, state}) => {
      if (!fieldById(current(), fieldId)) throw new Error('字段已删除');
      return store.apply(doc => setClaim(doc, fieldId, evidenceIds, reviewed, state));
    }
  };
  return {
    list: () => Object.keys(modes).map(name => ({name, requiresConfirmation: guarded.has(name)})),
    run(name, input = {}, options = {}) {
      if (!Object.hasOwn(modes, name)) throw new Error('此简历操作不存在');
      if (guarded.has(name) && options.userConfirmed !== true) throw new Error('请先确认此操作');
      return modes[name](input);
    }
  };
}
