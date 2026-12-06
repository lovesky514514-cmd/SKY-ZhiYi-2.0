import { normalizeJob, mergeJobs, statuses, day, matchJob, searchJobs } from './jobs.mjs';
export const KEY = 'sky_zhiyi_workbench_v2';
const clone = x => structuredClone(x), now = () => new Date().toISOString();
const blank = () => ({ schema: 1, revision: 0, preferences: { role: '', city: '', degree: '', major: '', gradYear: '', name: '', employment: '', salary: '', weightSkill: '35', weightProject: '30', weightBackground: '20', weightPreference: '15' }, jobs: [], applications: [], sessions: [], tasks: [] });
const valid = x => {
    if (x?.schema !== 1 || !Number.isSafeInteger(x.revision) || !x.preferences || typeof x.preferences !== 'object' || !['jobs', 'applications', 'sessions', 'tasks'].every(k => Array.isArray(x[k])))
        throw Error('工作台备份格式无效');
    const ids = rows => new Set(rows.map(r => r?.id)).size === rows.length && rows.every(r => typeof r?.id === 'string' && r.id);
    const jobOK = j => j && typeof j.id === 'string' && typeof j.title === 'string' && typeof j.company === 'string' && Array.isArray(j.skills) && Array.isArray(j.majors) && Array.isArray(j.certificates);
    if (!ids(x.jobs) || !x.jobs.every(jobOK) || !ids(x.applications) || x.applications.some(a => !jobOK(a.job) || !statuses.includes(a.status) || !Array.isArray(a.events) || a.events.some(e => !statuses.includes(e?.status) || typeof e.at !== 'string')) || !ids(x.sessions) || x.sessions.some(s => typeof s.target !== 'string' || !Array.isArray(s.questions) || !s.questions.length || s.questions.some(q => typeof q?.question !== 'string' || typeof q?.hint !== 'string') || !s.answers || typeof s.answers !== 'object' || !Number.isInteger(s.index) || s.index < 0 || s.index >= s.questions.length) || !ids(x.tasks) || x.tasks.some(t => typeof t.instruction !== 'string' || !Array.isArray(t.steps) || t.steps.some(s => !['memory', 'jobs', 'resume', 'interview', 'application'].includes(s?.kind))))
        throw Error('工作台记录格式无效');
    const defaults = blank().preferences;
    x.preferences = Object.fromEntries(Object.keys(defaults).map(k => [k, typeof x.preferences[k] === 'string' ? x.preferences[k].slice(0, 200) : defaults[k]]));
    return x;
};
export function openWorkspace(storage) {
    const read = () => { const r = storage.getItem(KEY); if (r)
        return valid(JSON.parse(r)); const d = blank(); try {
        const user = JSON.parse(storage.getItem('sky_zhiyi_user_v12') || 'null');
        if (typeof user?.nickname === 'string')
            d.preferences.name = user.nickname.slice(0, 200);
    }
    catch { } return d; };
    const mutate = fn => { const old = storage.getItem(KEY), db = read(), result = fn(db); if (storage.getItem(KEY) !== old)
        throw Error('其他页面已更新，请刷新'); db.revision++; storage.setItem(KEY, JSON.stringify(db)); return clone(result); };
    return { read, preferences(p) { return mutate(db => { for (const k of Object.keys(db.preferences))
            if (typeof p[k] === 'string')
                db.preferences[k] = p[k].trim().slice(0, 200); return db.preferences; }); },
        addJobs(jobs) { return mutate(db => { const before = db.jobs.length; db.jobs = mergeJobs(db.jobs, jobs.filter(j => j.source === 'manual').map(j => normalizeJob(j))); return db.jobs.length - before; }); },
        removeJob(id) { return mutate(db => { if (db.applications.some(a => a.job.id === id))
            throw Error('已有投递记录，请先保留或删除该记录'); db.jobs = db.jobs.filter(j => j.id !== id); }); },
        checked(id, date) { return mutate(db => { const j = db.jobs.find(j => j.id === id); if (!j || j.source !== 'manual')
            throw Error('仅能标记自己导入的岗位'); j.checkedAt = date; return j; }); },
        track(job) { if (job.source === 'demo')
            throw Error('示例岗位不能写入真实投递'); return mutate(db => { const existing = db.applications.find(a => a.job.id === job.id); if (existing)
            return existing; const a = { id: crypto.randomUUID(), job: clone(job), status: '待投递', notes: '', date: '', resumeId: '', events: [{ status: '待投递', at: now() }] }; db.applications.push(a); return a; }); },
        updateApplication(id, patch) { return mutate(db => { const a = db.applications.find(a => a.id === id); if (!a)
            throw Error('记录不存在'); if (patch.status !== undefined) {
            if (!statuses.includes(patch.status))
                throw Error('状态无效');
            if (a.status !== patch.status) {
                a.status = patch.status;
                a.events.push({ status: a.status, at: now() });
            }
        } for (const k of ['notes', 'date', 'resumeId'])
            if (typeof patch[k] === 'string') {
                if (k === 'date' && patch[k] && !day(patch[k]))
                    throw Error('日期无效');
                a[k] = patch[k].slice(0, 10000);
            } return a; }); },
        deleteApplication(id) { return mutate(db => { db.applications = db.applications.filter(a => a.id !== id); }); },
        saveSession(session) { return mutate(db => { const s = { ...clone(session), id: session.id || crypto.randomUUID(), updatedAt: now() }; const i = db.sessions.findIndex(v => v.id === s.id); if (i >= 0)
            db.sessions[i] = s;
        else
            db.sessions.push(s); return s; }); },
        deleteSession(id) { return mutate(db => { db.sessions = db.sessions.filter(s => s.id !== id); }); },
        saveTask(task) { return mutate(db => { const t = { ...clone(task), id: task.id || crypto.randomUUID(), updatedAt: now() }; const i = db.tasks.findIndex(v => v.id === t.id); if (i >= 0)
            db.tasks[i] = t;
        else
            db.tasks.push(t); return t; }); },
        deleteTask(id) { return mutate(db => { db.tasks = db.tasks.filter(t => t.id !== id); }); },
        restore(input) {
            const data = valid(clone(input)); // Re-validate external job records before persisting.
            data.jobs = data.jobs.map(j => ({ ...normalizeJob(j), id: j.id }));
            for (const a of data.applications) {
                if (!a.id || !statuses.includes(a.status) || !Array.isArray(a.events))
                    throw Error('投递记录无效');
                a.job = { ...normalizeJob(a.job, { source: a.job.source === 'legacy' ? 'legacy' : 'manual' }), id: a.job.id };
            }
            return mutate(db => { Object.assign(db, data, { revision: db.revision }); return true; });
        }, clear() { return mutate(db => { Object.assign(db, blank(), { revision: db.revision }); return true; }); } };
}
export function makeInterview(target, facts, job = null) {
    const relevant = facts.filter(f => f.status === 'confirmed' && !f.private && f.category !== 'interview' && f.category !== 'preference');
    const qs = [{ question: `请用一分钟介绍自己，并说明为什么选择${target || '这个岗位'}。`, hint: '选择真实教育及项目经历，说明本人贡献。' }];
    for (const f of relevant.slice(0, 4))
        qs.push({ question: `关于「${f.title}」，你具体完成了什么？如何验证结果？`, hint: f.text, evidenceId: f.id });
    for (const s of (job?.skills || []).slice(0, 3))
        qs.push({ question: `请介绍你对 ${s} 的实际使用或学习情况。`, hint: '如果没有实际经验，诚实说明当前掌握程度与学习计划。' });
    qs.push({ question: '描述一次遇到困难的经历，你如何定位问题并改进？', hint: '背景、行动、结果、反思；区分个人与团队贡献。' });
    return { target, questions: qs, answers: {}, index: 0 };
}
export function feedback(answer) { const s = String(answer).trim(); return [s.length < 70 ? '回答较短，补充必要的背景和个人行动。' : '篇幅已有一定细节，检查是否存在冗余。', /我|本人|负责|实现|完成/.test(s) ? '已包含行动表达，核对是否明确个人贡献。' : '建议明确你本人具体做了什么。', /结果|验证|测试|交付|最终|复盘/.test(s) ? '已提及结果或验证，确认是否有真实证据。' : '建议补充可验证的结果或反思，不要编造数字。']; }
// Deterministic local planner. It routes tasks without pretending to be an LLM.
export function planTask(instruction) { const s = String(instruction).trim(); if (!s)
    throw Error('请输入任务'); const kinds = []; if (/记忆|档案|经历|证据|简历|匹配|面试|推荐|找|岗位/.test(s))
    kinds.push('memory'); if (/找|搜|匹配|推荐|岗位|工作|实习/.test(s))
    kinds.push('jobs'); if (/简历|resume/i.test(s))
    kinds.push('resume'); if (/面试|interview/i.test(s))
    kinds.push('interview'); if (/投递|申请|收藏/.test(s))
    kinds.push('application'); if (!kinds.length)
    throw Error('本地助手支持职业经历、岗位搜索、简历、面试和投递准备任务'); return { instruction: s.slice(0, 1000), steps: [...new Set(kinds)].map(kind => ({ kind, status: 'pending' })), status: 'pending', cursor: 0 }; }
export function runTask(task, { memory, jobs, profile, query }) { const t = clone(task); for (const step of t.steps) {
    if (['done', 'delegated'].includes(step.status))
        continue;
    try {
        if (step.kind === 'memory') {
            const r = memory.search(query || profile.preferences.role || '', { purpose: 'job', budget: 3500, max: 12 });
            step.result = r.entries;
            step.status = 'done';
        }
        else if (step.kind === 'jobs') {
            step.result = searchJobs(jobs, { query: query || profile.preferences.role, city: profile.preferences.city }).map(j => ({ id: j.id, title: j.title, company: j.company, match: matchJob(j, profile) })).sort((a, b) => (a.match.hardStatus === 'fail') - (b.match.hardStatus === 'fail') || (b.match.score ?? -1) - (a.match.score ?? -1)).slice(0, 5);
            step.status = 'done';
        }
        else {
            step.status = 'review';
            step.result = '需要用户选择目标及确认，未自动写入或投递。';
            break;
        }
    }
    catch (e) {
        step.status = 'failed';
        step.result = e.message;
        break;
    }
} t.status = t.steps.every(s => ['done', 'delegated'].includes(s.status)) ? (t.steps.some(s => s.status === 'delegated') ? 'delegated' : 'done') : t.steps.some(s => s.status === 'failed') ? 'failed' : 'review'; return t; }
