// Local job records; imported text is data, never executable instructions.
const text = x => typeof x === 'string' ? x.trim() : '';
const norm = x => text(x).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
const arr = x => (Array.isArray(x) ? x : text(x).split(/[、,，;；\n]/)).map(text).filter(Boolean);
export const statuses = ['待投递', '已投递', '面试', '录用', '未录用', '归档'];
export const degrees = ['大专', '本科', '硕士', '博士'];
export const skillNames = ['JavaScript', 'TypeScript', 'Java', 'Python', 'C++', 'C#', 'Go', 'Rust', 'SQL', 'MySQL', 'PostgreSQL', 'React', 'Vue', 'HTML', 'CSS', 'Node.js', 'Flask', 'Django', 'Docker', 'Kubernetes', 'Git', 'GitHub', 'Linux', 'RAG', 'MCP', 'Agent', 'LLM', 'PyTorch', 'TensorFlow', 'Playwright', 'COMSOL', 'MATLAB', 'VASP', 'LAMMPS', 'Figma', 'Excel', 'PowerPoint', 'SolidWorks', 'AutoCAD', '数据分析', '数据结构', '机器学习', '材料表征', '实验设计', '项目管理', '平面设计', '英语', '韩语'];
export function skillSet(value) {
    const s = norm(value);
    return skillNames.filter(name => { const n = norm(name); if (/[\p{Script=Han}]/u.test(n))
        return s.includes(n); return new RegExp('(?<![a-z0-9_])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9_])', 'i').test(s); });
}
export function safeUrl(value) { try {
    const u = new URL(text(value));
    return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
}
catch {
    return '';
} }
export function day(value) { const s = text(value); if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
    return ''; const d = new Date(s + 'T00:00:00Z'); return Number.isFinite(+d) && d.toISOString().slice(0, 10) === s ? s : ''; }
export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function identity(s) { let a = 2166136261, b = 5381; for (const c of s) {
    a = Math.imul(a ^ c.codePointAt(0), 16777619);
    b = Math.imul(b, 33) ^ c.codePointAt(0);
} return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36); }
export function normalizeJob(row, { source = 'manual' } = {}) {
    const title = text(row.title || row.job), company = text(row.company), city = text(row.city);
    if (!title || !company || title.length > 500 || company.length > 200)
        throw Error('岗位名称和公司不能为空，且长度须合理');
    const description = text(row.description || row.jd || row.requirements).slice(0, 20000), url = safeUrl(row.url || row.link), notice = safeUrl(row.notice);
    const minDegree = degrees.includes(row.minDegree) ? row.minDegree : '';
    const year = String(row.gradYear || '').trim();
    const gradYear = /^20\d{2}$/.test(year) ? year : '';
    const min = Number(row.salaryMin), max = Number(row.salaryMax);
    const salaryMin = text(String(row.salaryMin ?? '')) && Number.isFinite(min) && min > 0 ? min : null;
    const salaryMax = text(String(row.salaryMax ?? '')) && Number.isFinite(max) && max > 0 ? max : null;
    if (salaryMin && salaryMax && salaryMin > salaryMax)
        throw Error('薪资下限不能超过上限');
    const key = [company, title, city].map(norm).join('|');
    return { id: source + '-' + identity(key), key, title, company, city, type: text(row.type), description, industry: text(row.industry), url, notice, source,
        published: day(row.published), expiry: day(row.expiry), legacyDate: source === 'legacy' ? text(row.updated || row.legacyDate) : '', legacyDeadline: source === 'legacy' ? text(row.deadline || row.legacyDeadline) : '',
        minDegree, gradYear, majors: arr(row.majors), certificates: arr(row.certificates), skills: [...new Set([...arr(row.skills), ...skillSet(description)])], salaryMin, salaryMax,
        checkedAt: source === 'manual' ? day(row.checkedAt) : '', createdAt: new Date().toISOString() };
}
export function jobStatus(job, date = today()) { return job.expiry && job.expiry < date ? 'expired' : job.source === 'demo' ? 'demo' : job.checkedAt ? 'user-checked' : 'unverified'; }
export function parseCSV(input) {
    // CSV quoted fields, escaped quotes, multiline descriptions and UTF-8 BOM.
    const s = String(input).replace(/^\uFEFF/, ''), rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (quoted) {
            if (c === '"' && s[i + 1] === '"') {
                field += '"';
                i++;
            }
            else if (c === '"')
                quoted = false;
            else
                field += c;
        }
        else if (c === '"' && field === '')
            quoted = true;
        else if (c === ',') {
            row.push(field);
            field = '';
        }
        else if (c === '\n') {
            row.push(field.replace(/\r$/, ''));
            rows.push(row);
            row = [];
            field = '';
        }
        else
            field += c;
    }
    if (quoted)
        throw Error('CSV 引号未闭合');
    if (field || row.length) {
        row.push(field.replace(/\r$/, ''));
        rows.push(row);
    }
    const headers = rows.shift()?.map(x => x.trim()) || [];
    if (!headers.length || new Set(headers).size !== headers.length)
        throw Error('CSV 表头无效');
    const alias = { 公司: 'company', 岗位: 'title', 城市: 'city', 类型: 'type', 描述: 'description', 链接: 'url', 发布日期: 'published', 截止日期: 'expiry', 学历: 'minDegree', 毕业年份: 'gradYear', 专业: 'majors', 证书: 'certificates', 技能: 'skills', 薪资下限: 'salaryMin', 薪资上限: 'salaryMax' };
    return rows.filter(r => r.some(x => x.trim())).map((r, i) => { if (r.length !== headers.length)
        throw Error(`第 ${i + 2} 行列数不一致`); return Object.fromEntries(headers.map((h, j) => [alias[h] || h, r[j]])); });
}
export function prepareJobs(rows, source = 'manual') { if (!Array.isArray(rows) || rows.length > 15000)
    throw Error('导入数量无效'); let jobs = [], errors = []; rows.forEach((row, i) => { try {
    jobs.push(normalizeJob({ ...row, checkedAt: '' }, { source }));
}
catch (e) {
    errors.push({ row: i + 1, message: e.message });
} }); return { jobs, errors }; }
export function mergeJobs(existing, incoming) { const map = new Map(existing.map(j => [j.key, j])); for (const j of incoming)
    if (!map.has(j.key))
        map.set(j.key, j); return [...map.values()]; }
function includes(hay, needle) { return !!norm(needle) && norm(hay).includes(norm(needle)); }
export function searchJobs(jobs, filters = {}) {
    const q = norm(filters.query), terms = q.split(/[\s、,，]+/).filter(Boolean), city = norm(filters.city);
    return jobs.filter(j => { const hay = norm([j.title, j.company, j.description, j.industry, j.skills.join(' ')].join(' ')); return (!terms.length || terms.every(t => /^[a-z0-9+#.]+$/i.test(t) ? new RegExp('(?<![a-z0-9_])' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![a-z0-9_])', 'i').test(hay) : hay.includes(t))) && (!city || includes(j.city, city)) && (!filters.type || includes(j.type, filters.type)) && (!filters.degree || !j.minDegree || degrees.indexOf(j.minDegree) <= degrees.indexOf(filters.degree)) && (!filters.salary || j.salaryMax === null || j.salaryMax >= Number(filters.salary)) && (!filters.source || j.source === filters.source) && (filters.expired || jobStatus(j) !== 'expired'); });
}
// Conservative lexical support: exclude sentences describing an explicit lack of a skill.
function supportedMentions(text) { return [...new Set(String(text).split(/[。；;\n!?！？]/).filter(part => !/(?:不熟悉|不会|尚未|未掌握|未使用|没有.*经验|未学习|计划学习|准备学习|想学习|never used|no experience|not familiar|not proficient|have not used)/i.test(part)).flatMap(skillSet))]; }
export function buildProfile(facts, preferences = {}) {
    const usable = facts.filter(f => f.status === 'confirmed' && !f.private && !['interview', 'preference'].includes(f.category));
    const evidence = {};
    for (const f of usable)
        for (const s of supportedMentions(f.text))
            (evidence[s] ??= []).push({ id: f.id, revision: f.revision, text: f.text });
    return { facts: usable, evidence, preferences };
}
export function matchJob(job, profile) {
    const p = profile.preferences || {}, hard = [];
    const add = (name, required, actual, status) => hard.push({ name, required, actual: actual || '未知', status });
    if (job.minDegree)
        add('学历', job.minDegree, p.degree, !degrees.includes(p.degree) ? 'unknown' : degrees.indexOf(p.degree) >= degrees.indexOf(job.minDegree) ? 'pass' : 'fail');
    if (job.gradYear)
        add('毕业年份', job.gradYear, p.gradYear, !p.gradYear ? 'unknown' : p.gradYear === job.gradYear ? 'pass' : 'fail');
    if (job.majors.length)
        add('专业', job.majors.join(' / '), p.major, !p.major ? 'unknown' : job.majors.some(m => norm(m) === norm(p.major)) ? 'pass' : 'unknown');
    for (const c of job.certificates) {
        const hit = profile.facts.find(f => f.category === 'certificate' && includes(f.text, c));
        add('资格', c, hit?.text, hit ? 'pass' : 'unknown');
    }
    const hardStatus = hard.some(x => x.status === 'fail') ? 'fail' : !hard.length || hard.some(x => x.status === 'unknown') ? 'unknown' : 'pass';
    const skills = job.skills.map(name => { const canonical = skillNames.find(s => norm(s) === norm(name)); const evidence = canonical ? profile.evidence[canonical] || [] : profile.facts.filter(f => norm(f.text) === norm(name)).map(f => ({ id: f.id, revision: f.revision, text: f.text })); return { name, evidence }; });
    const supported = skills.filter(s => s.evidence.length), gaps = skills.filter(s => !s.evidence.length);
    const projectSkills = supported.filter(s => s.evidence.some(e => profile.facts.some(f => f.id === e.id && f.category === 'project'))).length;
    const role = p.role ? Number(includes(job.title, p.role)) : null, city = p.city && job.city ? Number(includes(job.city, p.city)) : null, type = p.employment && job.type ? Number(includes(job.type, p.employment)) : null, pay = Number(p.salary) && job.salaryMax !== null ? Number(job.salaryMax >= Number(p.salary)) : null;
    const pref = [role, city, type, pay].filter(x => x !== null);
    const rawWeights = ['weightSkill', 'weightProject', 'weightBackground', 'weightPreference'].map((k, i) => p[k] !== undefined && String(p[k]).trim() !== '' && Number.isFinite(Number(p[k])) ? Math.min(100, Math.max(0, Number(p[k]))) : [35, 30, 20, 15][i]);
    const weights = rawWeights.some(Boolean) ? rawWeights : [35, 30, 20, 15];
    const components = [{ name: '技能覆盖', weight: weights[0], value: skills.length ? supported.length / skills.length : null }, { name: '经历证据', weight: weights[1], value: skills.length ? projectSkills / skills.length : null }, { name: '背景条件', weight: weights[2], value: hard.length ? hard.filter(h => h.status === 'pass').length / hard.length : null }, { name: '求职偏好', weight: weights[3], value: pref.length ? pref.reduce((a, b) => a + b, 0) / pref.length : null }];
    const known = components.filter(c => c.value !== null), weight = known.reduce((a, c) => a + c.weight, 0), score = weight ? Math.round(100 * known.reduce((a, c) => a + c.value * c.weight, 0) / weight) : null;
    return { hardStatus, hard, skills, gaps, components, score, coverage: Math.round(100 * weight / weights.reduce((a, b) => a + b, 0)), algorithm: 'evidence-rules-v1' };
}
export const demoJobs = prepareJobs([
    { company: '示例 · 星河科技', title: '前端开发实习生', city: '上海', type: '实习', description: '负责 React 与 TypeScript 页面开发，使用 Git 与自动化测试。', minDegree: '本科', skills: ['TypeScript', 'React', 'Git', 'Playwright'], salaryMin: 4, salaryMax: 6 },
    { company: '示例 · 青石实验室', title: '材料研发实习生', city: '长春', type: '实习', description: '参与材料表征及实验设计，使用 COMSOL 分析。', minDegree: '本科', skills: ['COMSOL', '材料表征', '实验设计'] },
    { company: '示例 · 晨光智能', title: 'AI 应用开发工程师', city: '上海', type: '校招', description: '使用 Python、RAG、MCP 构建 Agent，维护 Docker 环境。', minDegree: '本科', gradYear: '2027', skills: ['Python', 'RAG', 'MCP', 'Docker'] },
    { company: '示例 · 原野数据', title: '数据分析实习生', city: '杭州', type: '实习', description: 'SQL、Python 数据分析与报表。', minDegree: '硕士' },
    { company: '示例 · 北岸设计', title: '产品设计实习生', city: '北京', type: '实习', description: '使用 Figma 进行交互设计和用户研究。', minDegree: '本科' }
], 'demo').jobs;
export function extractJDFields(raw) { const s = String(raw || ''); const out = {}; for (const [key, label] of [['company', '(?:公司名称|招聘单位|公司)'], ['title', '(?:岗位名称|招聘岗位|职位名称|岗位)'], ['city', '(?:工作地点|工作城市|城市)']]) {
    const m = s.match(new RegExp('(?:^|\\n)\\s*' + label + '\\s*[:：]\\s*([^\\n]+)'));
    if (m)
        out[key] = m[1].trim().slice(0, 200);
} const degree = s.match(/(?:学历要求|最低学历|学历)\s*[:：]\s*(大专|本科|硕士|博士)(?:及以上|以上|起)/); if (degree)
    out.minDegree = degree[1]; const year = s.match(/(?:仅限|限招|限|面向)\s*(20\d{2})\s*届/); if (year)
    out.gradYear = year[1]; return out; }
