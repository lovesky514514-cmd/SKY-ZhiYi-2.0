import { newResume, addSection, addItem, setStyle } from './document.mjs';
import { addEvidence, setClaim } from './assistant.mjs';
// An explicitly selected and freshly confirmed memory is copied verbatim; no generated claims.
export function draftFromCareerFacts(job, references, memory) {
    if (!Array.isArray(references) || !references.length)
        throw Error('请先选择职业事实');
    const facts = memory.list(), chosen = [];
    for (const ref of references) {
        const f = facts.find(x => x.id === ref.id && x.revision === ref.revision);
        if (!f || f.status !== 'confirmed' || f.private || ['interview', 'preference'].includes(f.category))
            throw Error('部分职业事实已变动或不再可用，请重新选择');
        if (!chosen.some(x => x.id === f.id))
            chosen.push(f);
    }
    const d = newResume({ title: job.title ? '岗位草稿 · ' + job.title : '职业经历草稿', sections: false });
    d.job = { title: String(job.title || ''), city: String(job.city || ''), description: String(job.description || ''), id: String(job.jobId || '') };
    d.profile.headline.value = String(job.title || '');
    const groups = { education: 'education', project: 'projects', skill: 'skills', certificate: 'certificates', other: 'custom' };
    const sections = new Map();
    for (const f of chosen) {
        const kind = groups[f.category] || 'custom';
        if (!sections.has(kind)) {
            const section = addSection(d, kind);
            section.items = [];
            sections.set(kind, section);
        }
        const item = addItem(d, sections.get(kind).id);
        item.title.value = f.title;
        item.body.value = f.text;
        const evidence = addEvidence(d, { title: f.title, quote: f.text, type: 'memory', confirmed: true, memoryRef: { id: f.id, revision: f.revision, sourceIds: f.sources } });
        setClaim(d, item.body.id, [evidence.id], true);
    }
    if (/研究|科研|学术/.test(job.title))
        setStyle(d, 'template', 'academic');
    else if (/工程|开发|技术/.test(job.title))
        setStyle(d, 'template', 'compact');
    return d;
}
