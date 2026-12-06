import { openCareerMemory, extractMaterial, memoryStatusLabel, MEMORY_KEY } from '../../resume-studio/career-memory.mjs';
import { parseImport, download } from '../../resume-studio/files.mjs';
import { plainText, readDocument } from '../../resume-studio/document.mjs';
import { openStudio } from '../../resume-studio/store.mjs';
import { careerFlow } from './career-flow.mjs';
import { createCoach } from './coach.mjs';
import { drawQuestions, topicQuestions } from './interview-bank.mjs';
import { KEY, openWorkspace, makeInterview, feedback, planTask, runTask } from './workspace.mjs';
import { prepareJobs, parseCSV, searchJobs, buildProfile, matchJob, jobStatus, statuses, degrees, safeUrl, today, extractJDFields } from './jobs.mjs';
const $ = id => document.getElementById(id), root = $('content'), dlg = $('dialog');
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = { help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4 M12 17h.01', home: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7', search: 'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0', file: 'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6', layers: 'M12 3 3 8l9 5 9-5z M3 12l9 5 9-5 M3 16l9 5 9-5', archive: 'M4 8h16v13H4z M3 3h18v5H3z M9 12h6', sparkles: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z', mic: 'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3', settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2', moon: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z', sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 1v3 M12 20v3 M1 12h3 M20 12h3 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2', plus: 'M12 5v14 M5 12h14', menu: 'M4 6h16 M4 12h16 M4 18h16', x: 'M6 6l12 12 M18 6 6 18', play: 'm8 4 13 8-13 8z', arrow: 'M5 12h14 M13 6l6 6-6 6', 'arrow-up-right': 'M6 18 18 6 M6 6h12v12', upload: 'M12 16V3 M7 8l5-5 5 5 M4 16v5h16v-5', check: 'm4 12 5 5L20 6', clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z M12 6v6l4 2', book: 'M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3z M12 6v15', shield: 'M12 2l9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6z M8 12l3 3 5-6', briefcase: 'M3 7h18v14H3z M8 7V3h8v4 M3 12h18', back: 'M19 12H5 M11 6l-6 6 6 6' };
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${svg[name] || svg.file}"/></svg>`;
function icons(node = document) { node.querySelectorAll('[data-icon]').forEach(n => n.innerHTML = icon(n.dataset.icon)); }
let memory, workspace, dbError = '';
try {
    memory = openCareerMemory(localStorage);
    workspace = openWorkspace(localStorage);
    workspace.read();
}
catch (err) {
    dbError = err.message;
}
const demoFacts = [];
const demoPreferences = {};
const state = { demo: false, page: 'home', legacy: [], legacyLoaded: false, legacyBusy: false, filters: { query: '', city: '', type: '', degree: '', salary: '', source: '', expired: false }, jobPage: 1, selectedJob: '', factQuery: '', factStatus: 'all', factPage: 1, sessionId: '', taskId: '', mobileDetail: false };
const names = { home: '工作台', jobs: '找岗位', applications: '我的求职', memory: '职业档案', assistant: '求职助手', interview: '面试训练', settings: '设置与备份' };
const categories = { project: '项目与经历', education: '教育背景', skill: '技能', certificate: '成果与证书', preference: '求职偏好', interview: '面试反馈', other: '其他' };
const baseDB = () => workspace.read();
const db = () => state.demo ? { preferences: demoPreferences, jobs: [], applications: [], sessions: [], tasks: [] } : baseDB();
const facts = () => state.demo ? demoFacts : memory.list();
const profile = () => buildProfile(facts(), db().preferences);
function allJobs() { return state.demo ? [] : [...db().jobs, ...state.legacy]; }
function documents() { try {
    return JSON.parse(localStorage.getItem('sky_zhiyi_studio_v1') || '{}').documents?.map(x => x.document).filter(d => d.kind === 'personal') || [];
}
catch {
    return [];
} }
function toast(message) { $('toast').textContent = message; $('toast').classList.add('show'); clearTimeout(toast.timer); toast.timer = setTimeout(() => $('toast').classList.remove('show'), 3600); }
function act(fn) { try {
    return fn();
}
catch (err) {
    toast(err.message || '操作失败');
} }
function personal() { if (state.demo)
    throw Error('当前为独立示例，请先退出示例模式再保存个人资料'); }
function refresh() { if (!dbError)
    render(); }
function go(page) { if (!names[page])
    page = 'home'; if (location.hash !== `#${page}`)
    location.hash = page;
else
    navigate(page); }
function navigate(page) {
    if(!names[page])page='home';
    const changed=page!==state.page||!root.firstElementChild;
    if(changed&&page==='assistant'){state.taskId='';demoTask=null;}state.page=page;closeNavigation();render();window.scrollTo({top:0,behavior:'instant'});
    if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('.coach-dialog[open]')){
        root.getAnimations().forEach(animation=>animation.cancel());
        root.animate([{opacity:.25,transform:'translateY(-12px)'},{opacity:1,transform:'translateY(0)'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
        $('pageTitle').animate([{opacity:0,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
    }
}
function studio(handoff) { if (handoff)
    sessionStorage.setItem('sky_zhiyi_studio_handoff', JSON.stringify(handoff)); window.location.assign('./resume-studio/'); }
let selectedHandoff = null;
function jobHandoff(j) {
    if (state.demo) {
        studio({ kind: 'sample' });
        return;
    }
    const recalled = memory.search([j.title, ...j.skills].join(' '), { purpose: 'resume', budget: 16000, max: 15 }).entries;
    selectedHandoff = { kind: 'job', title: j.title, city: j.city, description: [j.description, j.skills.length ? '岗位技能：' + j.skills.join('、') : ''].filter(Boolean).join('\n'), jobId: j.id };
    if (!recalled.length) {
        openDialog('制作岗位简历', `<p>暂无相关已确认职业事实。可以先完善职业档案，或打开岗位版本继续手动编辑。</p><div class="actions">${btn('完善档案', 'handoff-memory')}${btn('打开岗位版本', 'handoff-manual', '', 'primary')}</div>`);
        return;
    }
    openDialog('选择本次简历的真实经历', `<p class="quiet">仅复制你勾选并确认的原始事实，不生成新的成果。岗位：${e(j.title)}</p><form id="handoffForm" class="fields mt">${recalled.map(f => `<label class="fact"><span class="label-row"><input type="checkbox" name="ref" value="${e(f.id)}@${f.revision}" checked><strong>${e(f.title)}</strong></span><p class="body-text small">${e(f.refined_summary)}</p></label>`).join('')}<div class="actions">${btn('手动制作', 'handoff-manual')}<button class="button primary" type="submit">确认并生成岗位草稿</button></div></form>`);
}
function field(label, name, value = '', type = 'text', extra = '') { return `<label class="field"><span>${e(label)}</span><input name="${e(name)}" type="${e(type)}" value="${e(value)}" ${extra}></label>`; }
function select(label, name, options, value = '') { return `<label class="field"><span>${e(label)}</span><select name="${e(name)}">${options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${e(v)}" ${v === value ? 'selected' : ''}>${e(l)}</option>`; }).join('')}</select></label>`; }
function textarea(label, name, value = '', placeholder = '') { return `<label class="field"><span>${e(label)}</span><textarea name="${e(name)}" placeholder="${e(placeholder)}" rows="5">${e(value)}</textarea></label>`; }
function btn(label, action, attrs = '', kind = '', ic = '') { return `<button type="button" class="button ${kind}" data-action="${action}" ${attrs}>${ic ? icon(ic) : ''}${e(label)}</button>`; }
function empty(title, description, button = '') { return `<div class="empty">${icon('archive')}<h3>${e(title)}</h3><p>${e(description)}</p>${button}</div>`; }
function heading(title, subtitle, actions = '') { return `<div class="page-head" data-page-title="${e(title)}"><div class="actions">${actions}</div></div>`; }
function syncPageHeader(){
    const head=root.querySelector('.page-head');
    $('pageTitle').textContent=head?.dataset.pageTitle||names[state.page];
    $('pageActions').replaceChildren();
    if(head){const actions=head.querySelector('.actions');if(actions)$('pageActions').append(...actions.childNodes);head.remove();}
}
function sectionHead(title, right = '') { return `<div class="section-head"><h2>${e(title)}</h2>${right}</div>`; }
function badge(label, style = '') { return `<span class="badge ${style}">${e(label)}</span>`; }
const dateFmt = s => s ? String(s).slice(0, 10) : '未知';
function openDialog(title, body) { $('dialogTitle').textContent = title; $('dialogBody').innerHTML = body; icons(dlg); if (!dlg.open)
    dlg.showModal(); }
function closeDialog() { if (dlg.open)
    dlg.close(); }
function formData(form) { return Object.fromEntries(new FormData(form)); }
function formActions(label) { return `<div class="actions">${btn('取消', 'close')}<button type="submit" class="button primary">${e(label)}</button></div>`; }
function statusBadge(j) { const s = jobStatus(j); return badge({ expired: '已过截止日期', demo: '虚构示例', 'user-checked': '本人已核对', unverified: '待核验' }[s], s === 'expired' ? 'fail' : s === 'unverified' ? 'warn' : ''); }
function metric(label, n, ic, warm = false, extra = '') { return `<div class="metric"><div><small>${e(label)}</small><div class="num">${e(n)}</div>${extra ? `<small>${e(extra)}</small>` : ''}</div><span class="metric-symbol ${warm ? 'warm' : ''}">${icon(ic)}</span></div>`; }
function actionRow(title, desc, action, ic, attrs = '') { return `<button class="action-row" data-action="${action}" ${attrs}><span class="metric-symbol">${icon(ic)}</span><span><strong>${e(title)}</strong><p>${e(desc)}</p></span><span class="arrow">${icon('arrow')}</span></button>`; }
const heroArt = `<div class="hero-orbit" aria-hidden="true"><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="orbit orbit-three"></span><span class="orbit-dot dot-one"></span><span class="orbit-dot dot-two"></span><div class="cloud-core"><img src="./assets/sky-brand-mark.png" alt=""></div><div class="orbit-label orbit-memory">${icon('archive')}<span>职业记忆</span></div><div class="orbit-label orbit-resume">${icon('file')}<span>简历工坊</span></div><div class="orbit-label orbit-jobs">${icon('search')}<span>岗位匹配</span></div></div>`;
function resumeManager(docs) {
    return '<section class="panel career-resumes" id="resumeManager">'+sectionHead('我的简历','<div class="actions resume-head-actions">'+btn('新建简历','new-doc','','primary','plus')+btn('简历工坊','studio','','','arrow-up-right')+'</div>')+
      (state.demo ? '<p>示例模式不读取个人简历。</p>' : docs.length ? '<div class="resume-table">'+docs.slice().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).map(x=>'<article class="resume-record"><span class="metric-symbol">'+icon('file')+'</span><div class="resume-record-name"><strong>'+e(x.title)+'</strong><p>'+e(x.job?.title || '通用简历')+' · '+e(dateFmt(x.updatedAt))+'</p></div><div class="actions resume-actions">'+btn('编辑','open-doc','data-id="'+e(x.id)+'"','tiny')+btn('重命名','rename-doc','data-id="'+e(x.id)+'"','tiny')+btn('复制','copy-doc','data-id="'+e(x.id)+'"','tiny')+btn('删除','remove-doc','data-id="'+e(x.id)+'"','danger tiny')+'</div></article>').join('')+'</div>' : '<div class="resume-zero">暂无简历</div>')+'</section>';
}
function home() {
    const d=db(), p=d.preferences, docs=state.demo?[]:documents(), model=careerFlow(d,facts(),docs,allJobs());
    const primary=model.next, completed=model.steps.filter(s=>s.done).length;
    const steps=model.steps.map((s,i)=>{
        const action=i===3?'studio':s.action, page=i===3?'':s.page;
        return '<button class="flow-step" data-action="'+e(action)+'" '+(page?'data-page="'+e(page)+'"':'')+'><span class="flow-index '+(s.done?'done':'')+'">'+(s.done?icon('check'):String(i+1))+'</span><strong>'+e(s.title)+'</strong><span class="flow-detail">'+e(s.detail)+'</span><span class="flow-arrow">'+icon('arrow')+'</span></button>';
    }).join('');
    const dates=model.dates.length?model.dates.map(a=>'<article class="deadline-row"><div><strong>'+e(a.job.title)+'</strong><p>'+e(a.job.company)+'</p></div><div><time>'+e(a.date)+'</time><span class="deadline-state '+(a.overdue?'overdue':'')+'">'+(a.overdue?'已逾期':'待跟进')+'</span></div>'+btn('处理','app-edit','data-id="'+e(a.id)+'"','tiny')+'</article>').join(''):'<div class="follow-empty"><span>暂无待跟进事项</span>'+btn('查看投递','go','data-page="applications"','','arrow')+'</div>';
    const role=p.role||'设置求职目标', location=[p.city,p.degree,p.employment].filter(Boolean).join(' · ');
    const review=model.pending?btn('核对 '+model.pending+' 条','pending-facts','','primary','check'):btn('查看档案','go','data-page="memory"','','arrow');
    const next=p.role&&primary.action!=='profile'?'<div class="goal-next"><span>下一步</span>'+btn(primary.label,primary.action,primary.page?'data-page="'+e(primary.page)+'"':'','','arrow')+'</div>':'';
    return '<section class="career-dashboard">'+heading(p.name?'你好，'+p.name:'我的求职工作台','','')+
      '<div class="dashboard-v3"><section class="panel goal-workspace" id="careerGoal"><div class="goal-main"><h2>'+e(role)+'</h2>'+(location?'<p>'+e(location)+'</p>':'')+'<div class="actions">'+btn(p.role?'编辑目标':'填写求职目标','profile','','primary','settings')+(!p.role?btn('导入经历','import-material','','','upload'):'')+'</div>'+next+'</div><div class="goal-art">'+heroArt+'</div></section>'+
      '<section class="panel follow-workspace" id="careerDeadlines"><div class="section-head"><h2>待跟进</h2><span class="follow-count">'+model.dates.length+'</span></div>'+dates+'</section>'+
      '<section class="panel flow-workspace" id="careerProgress"><div class="section-head"><h2>求职流程</h2><strong class="flow-count">'+completed+' / '+model.steps.length+'</strong></div><progress class="flow-progress" value="'+completed+'" max="'+model.steps.length+'" aria-label="求职进度"></progress><div class="flow-track">'+steps+'</div></section>'+
      '<section class="panel resources-workspace"><div class="resource-section" id="careerEvidence"><div class="section-head"><h2>职业档案</h2>'+review+'</div><div class="resource-data"><div><strong>'+model.confirmed+'</strong><span>已确认经历</span></div><div><strong>'+model.pending+'</strong><span>待核对</span></div>'+btn('导入经历','import-material','','','upload')+'</div></div><div class="resource-section" id="careerJobs"><div class="section-head"><h2>岗位与投递</h2>'+btn('找岗位','go','data-page="jobs"','','arrow')+'</div><div class="resource-data"><div><strong>'+model.jobs+'</strong><span>已收集岗位</span></div><div><strong>'+model.active+'</strong><span>进行中</span></div>'+btn('导入岗位','job-import','','','plus')+'</div></div></section>'+
      resumeManager(docs)+'</div></section>';
}

function resumeStore() {
    personal();
    const store=openStudio(localStorage);
    if(store.initialIssue) throw Error(store.initialIssue);
    return store;
}
function resumeById(id) {
    const store=resumeStore(), doc=store.documents.find(x=>x.id===id&&x.kind==='personal');
    if(!doc) throw Error('简历已删除或不存在');
    return {store,doc};
}
function renameResume(id) {
    const {doc}=resumeById(id);
    openDialog('重命名简历','<form id="resumeRenameForm" class="fields"><input type="hidden" name="id" value="'+e(id)+'">'+field('简历名称','title',doc.title,'text','required maxlength="160"')+formActions('保存名称')+'</form>');
}
function deleteResume(id) {
    const {store,doc}=resumeById(id);
    const count=baseDB().applications.filter(x=>String(x.resumeId||'').split('@')[0]===id).length;
    if(!confirm('删除「'+doc.title+'」及其历史版本？'+(count?'已有 '+count+' 条投递关联将保留为历史引用。':'')+'此操作不可撤销。'))return;
    if(!store.deleteDocument(id))throw Error('删除失败，请刷新后重试');
    render();toast('简历已删除');
}
function profileDialog() { personal(); const p = db().preferences; openDialog('求职目标', `<form id="profileForm" class="fields"><div class="fields two">${field('姓名（选填）', 'name', p.name, 'text', 'placeholder="输入你的姓名或昵称" maxlength="80"')}${field('目标岗位', 'role', p.role, 'text', 'placeholder="例如 AI 应用工程师"')}${field('期望城市', 'city', p.city)}${select('学历', 'degree', [['', '尚未填写'], ...degrees], p.degree)}${field('专业', 'major', p.major)}${field('毕业年份', 'gradYear', p.gradYear, 'text', 'pattern="20[0-9]{2}" placeholder="例如 2027"')}${select('期望招聘类型', 'employment', [['', '不限'], '实习', '校招', '社招', '春招', '秋招'], p.employment)}${field('期望薪资下限（K/月）', 'salary', p.salary, 'number', 'min="0" step="0.1"')}</div><details><summary>自定义匹配权重</summary><div class="fields two mt">${[['技能覆盖', 'weightSkill'], ['经历证据', 'weightProject'], ['背景条件', 'weightBackground'], ['求职偏好', 'weightPreference']].map(([label, key]) => field(label, key, p[key], 'number', 'min="0" max="100"')).join('')}</div><p class="small mt">权重按总值归一化；全部为 0 时恢复默认比例。</p></details>${formActions('保存目标')}</form>`); }
function memoryPage() { const f = facts(), filtered = f.filter(x => (state.factStatus === 'all' || (state.factStatus === 'review' ? ['pending','conflict'].includes(x.status) : x.status === state.factStatus)) && `${x.title} ${x.text}`.toLowerCase().includes(state.factQuery.toLowerCase())); const max = Math.max(1, Math.ceil(filtered.length / 8)); state.factPage = Math.min(max, state.factPage); const cards = filtered.slice((state.factPage - 1) * 8, state.factPage * 8).map(x => `<article class="fact"><div class="row">${badge(categories[x.category] || '其他')}${badge(memoryStatusLabel(x.status), x.status === 'conflict' ? 'fail' : x.status === 'pending' ? 'warn' : '')}${x.private ? badge('仅本人可见') : ''}</div><h3>${e(x.title)}</h3><div class="body-text">${e(x.text)}</div><div class="actions">${btn('查看原文', 'fact-source', `data-id="${e(x.id)}"`, 'tiny')}${!state.demo && x.status !== 'superseded' ? `${x.status === 'confirmed' ? btn('撤回确认', 'fact-review', `data-id="${e(x.id)}" data-review="reopen"`, 'tiny') : btn('本人确认', 'fact-review', `data-id="${e(x.id)}" data-review="confirm"`, 'primary tiny')}${btn('归档', 'fact-review', `data-id="${e(x.id)}" data-review="archive"`, 'tiny')}${btn('拒绝', 'fact-review', `data-id="${e(x.id)}" data-review="reject"`, 'tiny')}` : ''}${!state.demo ? btn('删除', 'fact-delete', `data-id="${e(x.id)}"`, 'danger tiny') : ''}</div></article>`).join(''); return `<section class="memory-page">${heading('职业档案', '你的经历、能力和证据。仅本人确认的事实进入任务召回。', btn('导入材料', 'import-material', '', '', 'upload') + btn('添加事实', 'add-fact', '', 'primary', 'plus'))}<div class="metrics">${metric('全部事实', f.length, 'archive')}${metric('本人已确认', f.filter(x => x.status === 'confirmed').length, 'check')}${metric('待核对与冲突', f.filter(x => ['pending', 'conflict'].includes(x.status)).length, 'clock', true)}</div><div class="memory-layout"><div class="panel mb profile-panel">${sectionHead('个人求职条件', btn('编辑', 'profile', '', 'tiny'))}<dl class="profile-fields">${[['目标岗位','role'],['城市','city'],['学历','degree'],['专业','major'],['毕业年份','gradYear']].map(([label,k]) => `<div><dt>${label}</dt><dd>${e(db().preferences[k] || '未填写')}</dd></div>`).join('')}</dl></div><div class="panel"><form id="factSearch" class="search-row">${field('搜索职业事实', 'query', state.factQuery, 'search')}${select('状态', 'status', [['all', '全部状态'], ['review','待核对与冲突'], ...['pending', 'confirmed', 'conflict', 'archived', 'rejected', 'superseded'].map(s => [s, memoryStatusLabel(s)])], state.factStatus)}<button class="button primary" type="submit" style="align-self:end">搜索</button></form><div class="section-head mt"><h2>经历与证据</h2><small>${filtered.length} 条</small></div><div class="facts">${cards || empty('暂无相关经历', '导入一份材料，核对并确认其中的真实事实。', btn('导入材料', 'import-material', '', 'tiny'))}</div>${max>1?pagination('fact',state.factPage,max):''}</div></div></section>`; }
function pagination(kind, page, max) { return `<div class="pagination"><button class="button tiny" data-action="${kind}-page" data-delta="-1" ${page <= 1 ? 'disabled' : ''}>上一页</button><span>${page} / ${max} 页</span><button class="button tiny" data-action="${kind}-page" data-delta="1" ${page >= max ? 'disabled' : ''}>下一页</button></div>`; }
function addFactDialog() { personal(); openDialog('添加职业事实', `<form id="factForm" class="fields">${field('标题', 'title', '', 'text', 'required maxlength="200"')}${select('分类', 'category', Object.entries(categories), 'project')}${textarea('真实经历或原文', 'text', '', '填写具体完成的工作，不需要先润色')}${field('事实键（可选）', 'slot', '', 'text', 'placeholder="例如 毕业时间"')}<label class="label-row"><input name="private" type="checkbox">仅自己查看，不用于求职召回</label>${formActions('保存待确认事实')}</form>`); }
function importMaterial() { personal(); openDialog('导入经历材料', `<form id="materialForm" class="fields"><label class="field"><span>本地文件（可选）</span><input type="file" name="file" accept=".pdf,.docx,.txt,.md,.json"></label>${textarea('或直接粘贴原文', 'text', '', '教育经历、项目经历、实习、科研成果……')}<label class="label-row"><input name="private" type="checkbox">本次导入仅自己查看</label><div class="note">先在本地提取文字并预览，确认后保存为候选事实。不会自动确认或上传。</div><button type="submit" class="button primary">预览导入</button><p id="importStatus" class="status-line"></p></form>`); }
let materialPending = null, jobPending = null;
function jobImport() { personal(); openDialog('导入招聘信息', `<form id="jobForm" class="fields"><div class="fields two">${field('公司名称', 'company', '', 'text', 'required')}${field('岗位名称', 'title', '', 'text', 'required')}${field('工作城市', 'city')}${select('招聘类型', 'type', [['', '未知'], '实习', '校招', '社招', '春招', '秋招'])}</div>${textarea('招聘描述 / JD', 'description', '', '粘贴招聘原文')}${btn('从原文提取明确字段', 'extract-jd', '', 'tiny')}${field('招聘原站链接', 'url', '', 'url')}<details><summary>补充明确的硬性条件与薪资</summary><div class="fields two mt">${select('最低学历', 'minDegree', [['', '未知'], ...degrees])}${field('毕业年份', 'gradYear', '', 'text', 'pattern="20[0-9]{2}"')}${field('专业要求（逗号分隔）', 'majors')}${field('证书要求', 'certificates')}${field('技能（逗号分隔）', 'skills')}${field('发布日期', 'published', '', 'date')}${field('截止日期', 'expiry', '', 'date')}${field('薪资下限（千元/月）', 'salaryMin', '', 'number', 'min="0" step="0.1"')}${field('薪资上限（千元/月）', 'salaryMax', '', 'number', 'min="0" step="0.1"')}</div></details><div class="note">仅根据你提供的内容创建本地岗位，未核验来源和时效。没有明确的信息保留未知。</div>${formActions('保存岗位')}</form><hr class="divider"><form id="csvForm" class="fields"><label class="field"><span>批量导入 CSV / JSON</span><input name="file" required type="file" accept=".csv,.json"></label><small>必需字段 company、title（或 公司、岗位）。支持 city、description、url 等。</small><button class="button" type="submit">预览批量导入</button></form>`); }
function orderedJobs() { const p = profile(), rows = searchJobs(allJobs(), state.filters); return rows.map(j => ({ j, m: matchJob(j, p) })).sort((a, b) => (a.m.hardStatus === 'fail') - (b.m.hardStatus === 'fail') || (b.m.score ?? -1) - (a.m.score ?? -1) || Number(a.j.source === 'legacy') - Number(b.j.source === 'legacy') || a.j.title.localeCompare(b.j.title, 'zh-CN')); }
function jobDetail(j, m) { if (!j)
    return empty('选择一个岗位', '查看详细条件、来源及匹配依据。'); const hardLabel = { pass: '已知硬条件符合', fail: '存在硬条件不符', unknown: '硬条件待核对' }; return `<div class="row">${statusBadge(j)}${badge(j.type || '类型未知')}${badge(hardLabel[m.hardStatus], m.hardStatus === 'fail' ? 'fail' : m.hardStatus === 'pass' ? 'ok' : 'warn')}</div><h2>${e(j.title)}</h2><p class="quiet">${e(j.company)} · ${e(j.city || '城市未知')}</p><p class="mt"><strong>${j.salaryMin || j.salaryMax ? `${e(j.salaryMin ?? '?')}–${e(j.salaryMax ?? '?')} K/月` : '薪资未知'}</strong></p><div class="actions mt">${btn(state.demo ? '体验简历工坊' : '制作岗位简历', 'job-resume', `data-id="${e(j.id)}"`, 'primary', 'file')}${state.demo ? '' : btn('加入我的求职', 'track-job', `data-id="${e(j.id)}"`, '', 'plus')}${j.url ? `<a class="button" href="${e(j.url)}" target="_blank" rel="noopener noreferrer">招聘原站 ${icon('arrow-up-right')}</a>` : ''}</div><hr><div class="row"><div class="spacer"><h3>证据匹配分析</h3><small>参考匹配分，不是录取概率</small></div><strong style="font-size:27px">${m.score === null ? '—' : m.score + ' / 100'}</strong></div><p class="small">已知指标权重覆盖：${m.coverage}% · 未知项不计入得分</p>${m.components.map(c => `<div class="score-row"><span>${e(c.name)}</span><div class="scorebar"><span style="width:${c.value === null ? 0 : Math.round(c.value * 100)}%"></span></div><span>${c.value === null ? '未知' : Math.round(c.value * 100) + '%'}</span></div>`).join('')}<div class="section-head"><h3>硬性条件</h3></div>${m.hard.length ? m.hard.map(h => `<div class="list-row"><div><strong>${e(h.name)}：${e(h.required)}</strong><br><small>本人资料：${e(h.actual)}</small></div>${badge({ pass: '符合', fail: '不符', unknown: '待核对' }[h.status], h.status === 'fail' ? 'fail' : h.status === 'unknown' ? 'warn' : '')}</div>`).join('') : `<p class="quiet">招聘信息未提供结构化硬条件，请阅读原文核对。</p>`}<div class="section-head"><h3>技能与经历依据</h3></div>${m.skills.length ? m.skills.map(s => `<div class="list-row"><div class="spacer"><strong>${e(s.name)}</strong>${s.evidence.length ? `<details><summary class="small">${s.evidence.length} 条已确认经历提及</summary>${s.evidence.map(x => `<p class="body-text small">${e(x.text)}</p>`).join('')}</details>` : '<p class="small">尚无相关确认材料，不等于不会</p>'}</div>${badge(s.evidence.length ? '存在依据' : '待补充', s.evidence.length ? '' : 'warn')}</div>`).join('') : '<p class="quiet">未识别明确技能；请阅读招聘描述。</p>'}<div class="section-head"><h3>招聘描述</h3></div><p class="body-text">${e(j.description || '此记录没有完整 JD，请访问招聘原站。')}</p><hr><h3>来源与时效</h3><p class="source-summary">${e(j.source === 'demo' ? '合成演示数据' : j.source === 'legacy' ? '旧版历史招聘索引，授权与时效未核验' : '用户主动导入')}</p><p class="source-summary">发布日期：${e(j.published || '未知')} · 截止日期：${e(j.expiry || '未知')}<br>本人核对：${e(j.checkedAt || '未核对')}${j.legacyDate ? `<br>历史原始日期字段：${e(j.legacyDate)} / ${e(j.legacyDeadline || '未注明')}` : ''}</p>${j.source === 'manual' ? `<div class="actions mt">${btn('标记本人已核对', 'check-job', `data-id="${e(j.id)}"`, 'tiny')}${btn('删除岗位', 'delete-job', `data-id="${e(j.id)}"`, 'danger tiny')}</div>` : ''}<div class="actions mt">${btn('准备面试', 'job-interview', `data-id="${e(j.id)}"`, '', 'mic')}</div>`; }
function jobsPage() {
    const ordered=orderedJobs(), pages=Math.max(1,Math.ceil(ordered.length/8));
    state.jobPage=Math.max(1,Math.min(state.jobPage,pages));
    const rows=ordered.slice((state.jobPage-1)*8,state.jobPage*8);
    const selected=rows.find(x=>x.j.id===state.selectedJob)||rows[0];
    state.selectedJob=selected?.j.id||'';
    const hasFilters=Boolean(state.filters.type||state.filters.degree||state.filters.salary||state.filters.source||state.filters.expired);
    const hasSearch=Boolean(hasFilters||state.filters.query||state.filters.city);
    const hasLibrary=allJobs().length>0;
    return `<section class="jobs-page">${heading('找岗位','',btn('求职目标','profile','','','settings')+btn('导入岗位','job-import','','primary','plus'))}
      <div class="panel jobs-workspace">
        <form id="jobSearch" class="jobs-search">
          <div class="job-search-main">${field('岗位 / 技能','query',state.filters.query,'search','placeholder="输入岗位或技能"')}${field('城市','city',state.filters.city,'search','placeholder="不限城市"')}<button class="button primary" type="submit">${icon('search')} 搜索</button></div>
          <div class="job-search-meta"><details class="job-filters" ${hasFilters?'open':''}><summary>筛选条件${hasFilters?' · 已启用':''}</summary><div class="filter-grid">${select('招聘类型','type',[['','不限'],'实习','校招','春招','秋招','社招'],state.filters.type)}${select('学历','degree',[['','不限'],...degrees],state.filters.degree)}${field('最低薪资（K/月）','salary',state.filters.salary,'number','min="0" step="0.1"')}${select('来源','source',[['','不限'],['manual','本人导入']],state.filters.source)}</div><label class="label-row"><input type="checkbox" name="expired" ${state.filters.expired?'checked':''}> 包含已过期岗位</label><div class="actions"><button class="button primary" type="submit">应用筛选</button>${btn('清除筛选','job-reset')}</div></details><a class="text-link jobs-source" href="https://job.ncss.cn/" target="_blank" rel="noopener noreferrer">国家大学生就业服务平台 ${icon('arrow-up-right')}</a></div>
        </form>
        <div class="jobs-results-head"><h2>岗位列表 <span>${ordered.length}</span></h2><span class="inline-status">本地岗位库</span></div>
        ${rows.length?`<div class="job-layout jobs-split"><div class="job-list">${rows.map(({j,m})=>`<button class="job-card ${j.id===state.selectedJob?'selected':''}" data-action="select-job" data-id="${e(j.id)}" aria-pressed="${j.id===state.selectedJob}"><div class="job-row-top"><h3>${e(j.title)}</h3><strong>${m.score===null?'—':m.score+' 分'}</strong></div><p>${e(j.company)} · ${e(j.city||'城市未知')}</p><div class="row">${statusBadge(j)}${badge(m.hardStatus==='fail'?'硬条件不符':m.hardStatus==='pass'?'已知条件符合':'条件待核对',m.hardStatus==='fail'?'fail':m.hardStatus==='unknown'?'warn':'ok')}</div></button>`).join('')}${pages>1?pagination('job',state.jobPage,pages):''}</div><article class="job-detail" id="jobDetail">${jobDetail(selected.j,selected.m)}</article></div>`:`<div class="workspace-empty jobs-empty"><div class="empty-symbol">${icon('briefcase')}</div><h2>${hasLibrary?'没有匹配的岗位':'开始收集岗位'}</h2><p>${hasLibrary?'调整搜索条件后再试。':'导入招聘信息，即可对照职业档案查看匹配结果。'}</p><div class="actions">${hasSearch?btn('清除筛选','job-reset','','','x'):''}${btn('导入岗位','job-import','','primary','plus')}</div></div>`}
      </div></section>`;
}

function applications() {
    const records=db().applications, today=new Date().toLocaleDateString('sv-SE');
    const counts=statuses.map(status=>({status,n:records.filter(a=>a.status===status).length}));
    const upcoming=records.filter(a=>a.date&&['待投递','已投递','面试'].includes(a.status)).sort((a,b)=>a.date.localeCompare(b.date));
    const filtered=records.filter(a=>(!state.appFilter||a.status===state.appFilter)&&[a.job.title,a.job.company,a.job.city,a.notes].join(' ').toLowerCase().includes((state.appQuery||'').toLowerCase()));
    const rows=filtered.map(a=>`<article class="application-row"><div class="application-name"><h3>${e(a.job.title)}</h3><p>${e(a.job.company)}${a.job.city?' · '+e(a.job.city):''}</p></div><select aria-label="更新投递状态" data-app-status="${e(a.id)}">${statuses.map(v=>`<option ${v===a.status?'selected':''}>${e(v)}</option>`).join('')}</select><span class="application-date ${a.date&&a.date<today&&['待投递','已投递','面试'].includes(a.status)?'overdue':''}">${e(a.date||'未设置日期')}</span><div class="actions">${btn('详情','app-edit',`data-id="${e(a.id)}"`,'tiny')}${btn('简历','job-resume',`data-id="${e(a.job.id)}"`,'tiny')}</div></article>`).join('');
    const actions=btn('新建投递','app-create','','primary','plus')+btn('找岗位','go','data-page="jobs"','','search');
    return `<section class="applications-page app-manager">${heading('我的求职','',actions)}
      <div class="panel app-overview"><div class="application-counts">${counts.map(x=>`<button type="button" class="app-stat ${state.appFilter===x.status?'selected':''}" data-action="app-filter" data-value="${e(x.status)}"><span>${e(x.status)}</span><strong>${x.n}</strong></button>`).join('')}</div></div>
      <div class="application-workspace"><section class="panel app-records"><div class="section-head"><h2>投递记录</h2><span>${filtered.length} 条</span></div><form id="applicationSearch" class="application-search">${field('搜索','query',state.appQuery||'','search','placeholder="岗位、公司或备注"')}${select('状态','status',[['','全部'],...statuses],state.appFilter||'')}<button class="button" type="submit">搜索</button></form>
      <div class="application-list">${rows||`<div class="compact-empty"><h3>${records.length?'没有匹配的记录':'暂无投递记录'}</h3>${records.length?btn('重置筛选','app-reset'):btn('新建投递','app-create','','primary','plus')}</div>`}</div></section>
      <section class="panel app-agenda"><div class="section-head"><h2>跟进事项</h2><span>${upcoming.length}</span></div>${upcoming.length?upcoming.map(a=>`<article class="agenda-item"><div><strong>${e(a.job.title)}</strong><p>${e(a.job.company)}</p></div><time class="${a.date<today?'overdue':''}">${e(a.date)}</time>${btn('处理','app-edit',`data-id="${e(a.id)}"`,'tiny')}</article>`).join(''):'<p class="quiet compact-empty">暂无到期事项</p>'}
      <div class="agenda-links"><h3>求职工具</h3>${btn('管理职业档案','go','data-page="memory"','','archive')}${btn('准备面试','go','data-page="interview"','','mic')}${btn('打开简历工坊','studio','','','file')}</div></section></div></section>`;
}
function createApplicationDialog(){
    personal();
    openDialog('新建投递',`<form id="applicationCreateForm" class="fields"><div class="fields two">${field('公司','company','','text','required maxlength="160"')}${field('岗位','title','','text','required maxlength="160"')}${field('城市','city')}${select('投递状态','status',statuses,'待投递')}</div>${field('跟进日期','date','','date')}${field('招聘链接','url','','url')}${textarea('备注','notes')}${formActions('保存投递')}</form>`);
}
function appEdit(a) { openDialog('投递记录', `<form id="appForm" class="fields"><input type="hidden" name="id" value="${e(a.id)}"><h3>${e(a.job.company)} · ${e(a.job.title)}</h3>${select('当前状态', 'status', statuses, a.status)}${field('下一次重要日期', 'date', a.date, 'date')}${select('关联简历版本', 'resumeId', [['', '未关联'], ...documents().map(d => [`${d.id}@${d.revision}`, `${d.title} · r${d.revision}`]), ...(a.resumeId && !documents().some(d => `${d.id}@${d.revision}` === a.resumeId) ? [[a.resumeId, '历史关联版本']] : [])], a.resumeId)}${textarea('备注', 'notes', a.notes)}<details><summary>历史状态</summary>${a.events.map(x => `<p class="small">${e(x.status)} · ${e(x.at)}</p>`).join('')}</details>${formActions('保存记录')}</form><div class="actions">${btn('删除记录', 'delete-app', `data-id="${e(a.id)}"`, 'danger tiny')}${btn('准备面试', 'job-interview', `data-id="${e(a.job.id)}"`, 'tiny')}</div>`); }
function currentSession() { return db().sessions.find(s => s.id === state.sessionId) || null; }
let demoSession = null, demoTask = null, practiceQuestions = drawQuestions(), practiceTarget = '';
function session() { return state.demo ? demoSession : currentSession(); }
function saveSession(s) { if (state.demo) {
    demoSession = s;
    return s;
} const saved = workspace.saveSession(s); state.sessionId = saved.id; return saved; }
function startInterview(target, job = null) { const f = state.demo ? demoFacts : memory.search([target, ...(job?.skills || [])].join(' '), { purpose: 'interview', budget: 5500, max: 8 }).entries.map(x => ({ ...x, text: x.refined_summary, private: false })); saveSession(makeInterview(target, f, job)); go('interview'); }
function interviewReady(){
 const actions=btn('换一批','interview-roll','','','refresh')+(state.demo?'':btn('历史记录','session-list','','','clock'));
 const questions=practiceQuestions.map((q,i)=>`<article class="practice-row"><span class="practice-number">${i+1}</span><div><span class="practice-category">${e(q.category)}</span><h3>${e(q.question)}</h3></div>${btn('练习','interview-pick','data-index="'+i+'"','','arrow')}</article>`).join('');
 const all=db().sessions, history=all.slice().reverse().slice(0,2);
 const answered=all.reduce((n,s)=>n+Object.values(s.answers).filter(v=>String(v).trim()).length,0);
 const completed=all.filter(s=>s.questions.every((q,i)=>String(s.answers[i]||'').trim())).length;
 return `<section class="interview-page interview-ready">${heading('面试训练','',actions)}<div class="practice-workspace"><section class="panel practice-bank"><div class="section-head"><h2>今日练习</h2><span>6 题</span></div><div class="practice-list">${questions}</div><div class="practice-footer">${btn('换一批题目','interview-roll','','','refresh')}${btn('开始整组练习','interview-pick','data-index="0"','primary','mic')}</div></section><section class="panel practice-setup"><h2>针对岗位训练</h2><form id="interviewForm" class="fields">${field('目标岗位（选填）','target',practiceTarget||db().preferences.role,'text','placeholder="输入目标岗位"')}<button type="submit" class="button primary">${icon('mic')} 开始训练</button></form><div class="practice-categories"><h3>专项训练</h3><div class="practice-topics">${practiceQuestions.map(q=>btn(q.category,'interview-topic','data-topic="'+e(q.category)+'"','','arrow')).join('')}</div></div><div class="practice-history"><div class="section-head"><h3>训练进度</h3>${btn('历史记录','session-list','','tiny','clock')}</div><div class="practice-stats"><div><strong>${answered}</strong><span>已回答题目</span></div><div><strong>${completed}</strong><span>完成训练</span></div></div>${history.length?history.map(s=>`<button class="recent-task" data-action="session-open" data-id="${e(s.id)}"><span>${e(s.target||'通用面试')}</span><span>${Object.values(s.answers).filter(v=>String(v).trim()).length} / ${s.questions.length} 题</span></button>`).join(''):'<p class="quiet practice-history-empty">暂无训练记录</p>'}</div></section></div></section>`;
}
function beginGeneralInterview(index=0){
 const target=document.querySelector('#interviewForm [name=target]')?.value.trim()||practiceTarget||db().preferences.role||'通用面试';
 saveSession({target,questions:structuredClone(practiceQuestions),answers:{},index:Math.max(0,Math.min(practiceQuestions.length-1,index))});render();
}
function interview() { const s = session(); if(!s)return interviewReady(); const q = s.questions[s.index]; return `<section class="interview-page ${s?'has-session':'no-session'}">${heading('面试训练', '根据已确认经历准备问题，练习后记录自己的改进方向。', btn('新训练','interview-new','','primary','plus')+(state.demo ? '' : btn('历史记录', 'session-list', '', '', 'clock')))}<div class="two-col interview-layout"><div class="panel">${sectionHead('准备训练')}<form id="interviewForm" class="fields">${field('目标岗位', 'target', s?.target || db().preferences.role, 'text', 'required placeholder="例如 前端开发实习生"')}<button class="button primary" type="submit">${icon('mic')} 生成本地训练</button></form><p class="inline-status">本地规则训练</p>${s ? `<div class="section-head mt"><h3>题目清单</h3><small>${s.questions.length} 题</small></div>${s.questions.map((v, i) => `<div class="list-row"><button class="button tiny" data-action="question" data-index="${i}">${i + 1}</button><span class="spacer small">${e(v.question)}</span>${i === s.index ? badge('当前') : s.answers[i] ? badge('已练习') : ''}</div>`).join('')}` : ''}</div><div class="panel">${q ? `<div class="question-num">${s.index + 1} / ${s.questions.length}</div><h2 class="question-title">${e(q.question)}</h2><div class="answer-hint">${e(q.hint)}</div><label class="field"><span>我的回答</span><textarea id="interviewAnswer" rows="8" placeholder="写下你的回答">${e(s.answers[s.index] || '')}</textarea></label><div class="actions mt">${btn('保存回答', 'save-answer', '', 'primary', 'check')}${btn('本地反馈', 'answer-feedback')}${btn('存为待确认记忆', 'answer-memory')}</div><div id="feedbackResult" class="mt"></div><div class="row mt">${btn('上一题', 'question', `data-index="${s.index - 1}" ${s.index === 0 ? 'disabled' : ''}`, 'tiny')}<span class="spacer"></span>${btn('下一题', 'question', `data-index="${s.index + 1}" ${s.index === s.questions.length - 1 ? 'disabled' : ''}`, 'tiny')}</div>` : empty('准备好开始了吗？', '填写目标岗位，即可生成本地问题。')}</div></div>${s ? `<div class="panel mt"><h2>面试后复盘</h2><form id="reflectionForm" class="fields mt">${textarea('需要改进的地方', 'reflection', '', '记录面试追问、卡壳点和下一步行动')}<button class="button" type="submit">保存为待确认反馈</button></form></div>` : ''}</section>`; }
function taskCurrent() { if (state.demo)
    return demoTask; return state.taskId ? db().tasks.find(t => t.id === state.taskId) : null; }
const toolNames = { memory: '召回职业事实', jobs: '搜索并匹配岗位', resume: '制作岗位简历', interview: '准备面试', application: '创建投递记录' };
function assistant() {
 const t=taskCurrent();
 const actions=btn('新任务','task-new','','primary','plus')+(state.demo?'':btn('历史任务','task-list','','','clock'));
 const composer=`<section class="panel assistant-composer"><h2>新任务</h2><form id="taskForm" class="fields">${textarea('求职任务','instruction','','输入你想完成的任务')}${field('岗位关键词（选填）','query',db().preferences.role,'text','placeholder="例如 AI Agent"')}<div class="composer-bottom"><span class="local-engine"><span class="green-dot"></span>本地轻量模型</span><button type="submit" class="button primary">${icon('sparkles')} 执行任务</button></div></form></section>`;
 const recent=state.demo?[]:db().tasks.slice().reverse().slice(0,5);
 const side=`<section class="panel assistant-tools"><h2>快捷任务</h2><div class="assistant-shortcuts">${[['整理职业证据','整理职业经历和证据','archive'],['匹配岗位','寻找适合我的岗位','search'],['准备岗位简历','制作岗位简历','file'],['面试训练','根据职业经历准备面试','mic']].map(([title,value,ic])=>btn(title,'task-fill','data-value="'+e(value)+'"','',ic)).join('')}</div>${recent.length?`<div class="recent-task-list"><h2>最近任务</h2>${recent.map(t=>`<button class="recent-task" data-action="task-open" data-id="${e(t.id)}"><span>${e(t.instruction)}</span><span>${e(dateFmt(t.updatedAt))}</span></button>`).join('')}</div>`:''}</section>`;
 if(!t)return `<section class="assistant-page new-task-page">${heading('求职助手','',actions)}<div class="assistant-workspace">${composer}${side}</div></section>`;
 return `<section class="assistant-page task-detail-page">${heading('求职助手','',actions)}<div class="panel assistant-result"><div class="section-head"><h2>任务执行记录</h2>${btn('返回新任务','task-new','','','plus')}</div>${`<p class="body-text">${e(t.instruction)}</p><div class="row mt">${t.planner==='tiny-intent'?badge('轻量模型识别'):''}${badge({ done: '已完成只读任务', failed: '执行失败', review: '等待确认', pending: '待执行', delegated: '已完成工具交接' }[t.status] || t.status, t.status === 'failed' ? 'fail' : '')}${btn('重新读取并运行', 'rerun-task', '', 'tiny')}${t.steps.some(s => s.status === 'delegated') && t.steps.some(s => s.status === 'pending') ? btn('继续后续步骤', 'continue-task', '', 'tiny') : ''}</div>${t.steps.map((s, i) => `<div class="step"><div class="step-no">${i + 1}</div><div class="step-content"><div class="row"><strong>${e(toolNames[s.kind])}</strong>${badge({ done: '完成', failed: '失败', review: '待确认', pending: '待执行', delegated: '已交接' }[s.status] || s.status)}</div>${s.status === 'done' && Array.isArray(s.result) ? s.result.length ? s.kind === 'jobs' ? s.result.map(j => `<div class="list-row"><div><strong>${e(j.title)}</strong><p class="small">${e(j.company)} · ${j.match.score ?? '未知'} 分</p></div>${btn('查看', 'task-job', `data-id="${e(j.id)}"`, 'tiny')}</div>`).join('') : s.result.map(f => `<p class="small body-text">${e(f.refined_summary)}</p>`).join('') : (s.kind==='memory'?'<div class="task-no-result"><span>没有已确认的相关经历</span>'+btn('导入经历','import-material','','','upload')+'</div>':'<div class="task-no-result"><span>本地岗位库没有匹配结果</span>'+btn('导入岗位','job-import','','','plus')+'</div>') : s.status === 'review' ? `<p class="small">${e(s.result)}</p>${btn(s.kind === 'resume' ? '打开简历工坊' : s.kind === 'interview' ? '进入面试训练' : '选择岗位并记录', 'task-confirm', `data-kind="${s.kind}" data-index="${i}"`, 'primary tiny')}` : `<p class="small">${e(s.result || '等待前序步骤')}</p>`}</div></div>`).join('')}`}</div></section>`;
}
function settings(){
 const d=db(),p=d.preferences,dark=document.body.classList.contains('dark');
 const row=(title,value,control)=>`<div class="setting-row"><div class="setting-label"><h3>${e(title)}</h3>${value?`<p>${e(value)}</p>`:''}</div><div class="setting-control">${control}</div></div>`;
 const group=(title,rows)=>`<section class="setting-group"><h2>${e(title)}</h2><div class="setting-rows">${rows}</div></section>`;
 const theme=`<button type="button" class="setting-switch" role="switch" aria-label="深色模式" aria-checked="${dark}" data-action="theme"><span class="switch-label">${dark?'深色':'浅色'}</span><span class="switch-track" aria-hidden="true"><span></span></span></button>`;
 const profileValue=[p.role,p.city,p.degree].filter(Boolean).join(' · ')||'尚未填写';
 return `<section class="settings-page">${heading('设置与备份','')}<div class="panel settings-sheet">
 ${group('个人资料',row('姓名',p.name||'未填写',btn('编辑','profile'))+row('求职目标',profileValue,btn('编辑目标','profile')))}
 ${group('偏好设置',row('界面外观','',theme)+row('本地意图模型','轻量分类 · 无需额外下载','<span class="setting-status"><span class="green-dot"></span>已内置</span>')+row('使用引导','',btn('重新播放','guide','','','play')))}
 ${group('数据与备份',row('本地工作区',`${documents().length} 份简历 · ${d.jobs.length} 个岗位 · ${d.applications.length} 条投递`,'<span class="setting-status"><span class="green-dot"></span>本地存储</span>')+row('导出完整备份','包含职业档案、简历及求职记录',btn('导出备份','backup','','','upload'))+row('恢复备份','替换当前工作区数据',btn('选择文件','restore','','','archive')))}
 ${group('数据清理',row('清除个人数据','不可撤销，建议先导出备份',btn('清除数据','clear','','danger','x')))}
 </div></section>`;
}
const pages = { home, jobs: jobsPage, applications, memory: memoryPage, interview, assistant, settings };
function render() {
    root.classList.remove('route-enter');
    if (dbError) {
        root.innerHTML = `<section>${heading('工作区无法读取', '原有数据未被覆盖。')}<div class="panel"><p>${e(dbError)}</p>${btn('导出原始备份', 'raw-backup', '', 'primary')}</div></section>`;
        syncPageHeader();return;
    }
    try {
        $('pageTitle').textContent = names[state.page];
        document.querySelectorAll('.nav-link').forEach(a => { a.classList.toggle('active', a.dataset.page === state.page); if (a.dataset.page === state.page)
            a.setAttribute('aria-current', 'page');
        else
            a.removeAttribute('aria-current'); });
        root.innerHTML = (pages[state.page] || home)();
        syncPageHeader();
    }
    catch (err) {
        root.innerHTML = `<div class="panel"><h2>读取失败</h2><p class="body-text">${e(err.message)}</p>${btn('重新加载', 'refresh', '', 'primary')}</div>`;
    }
}
function setTheme(dark) { document.body.classList.toggle('dark', dark); localStorage.setItem('sky_zhiyi_theme_v25', dark ? 'dark' : 'light'); $('themeToggle').innerHTML = icon(dark ? 'sun' : 'moon'); const themeButton = root.querySelector('[data-action=theme]'); if (themeButton?.getAttribute('role')==='switch'){themeButton.setAttribute('aria-checked',String(dark));themeButton.querySelector('.switch-label').textContent=dark?'深色':'浅色';}else if(themeButton)themeButton.innerHTML=icon(dark?'sun':'moon')+(dark?'切换浅色':'切换深色'); }
function findJob(id) { const j = allJobs().find(x => x.id === id) || db().applications.find(a => a.job.id === id)?.job; if (!j)
    throw Error('岗位已不存在'); return j; }
function saveAnswer() { const s = session(); if (!s)
    throw Error('请先生成训练'); const value = $('interviewAnswer')?.value ?? s.answers[s.index] ?? ''; s.answers[s.index] = value; saveSession(s); return s; }
async function loadLegacy() { toast('公开版不包含未经核验的历史岗位数据，请导入真实招聘信息。'); }
function rawBackup() { const data = {}; for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith('sky_zhiyi_'))
        data[key] = localStorage.getItem(key);
} download(JSON.stringify({ schema: 1, storage: data }, null, 2), 'application/json', 'SKY-local-recovery.json'); }
function fullBackup() { personal(); const saved = localStorage.getItem('sky_zhiyi_studio_v1'); download(JSON.stringify({ schema: 1, workspace: baseDB(), memory: memory.snapshot(), studio: saved ? JSON.parse(saved) : null }, null, 2), 'application/json', 'SKY-workspace-backup.json'); }
function restoreDialog() { personal(); openDialog('恢复本地备份', `<form id="restoreForm" class="fields"><label class="field"><span>选择工作区备份 JSON</span><input name="file" required type="file" accept=".json"></label><div class="note warn">恢复会替换当前职业档案、工作区及简历。建议先导出当前备份。</div>${formActions('检查备份')}</form>`); }
let backupPending = null;
function restoreBackup() { personal(); const b = backupPending; if (!b)
    throw Error('请先读取备份'); const keys = [KEY, MEMORY_KEY, 'sky_zhiyi_studio_v1'], before = keys.map(k => localStorage.getItem(k)); try {
    workspace.restore(b.workspace);
    memory.restore(JSON.stringify(b.memory));
    if (b.studio)
        localStorage.setItem(keys[2], JSON.stringify(b.studio));
    else
        localStorage.removeItem(keys[2]);
}
catch (err) {
    for (let i = 0; i < keys.length; i++) {
        try {
            before[i] === null ? localStorage.removeItem(keys[i]) : localStorage.setItem(keys[i], before[i]);
        }
        catch { }
    }
    throw err;
} backupPending = null; closeDialog(); render(); toast('备份已恢复'); }
function clearData() { personal(); if (!confirm('清空此浏览器中的 SKY 职忆个人资料、简历和求职记录？此操作不可撤销，建议先备份。'))
    return; for (const storage of [localStorage, sessionStorage]) {
    for (let i = storage.length - 1; i >= 0; i--) {
        const k = storage.key(i);
        if (k?.startsWith('sky_zhiyi_'))
            storage.removeItem(k);
    }
} memory = openCareerMemory(localStorage); workspace = openWorkspace(localStorage); render(); toast('已清除本地个人工作区'); }
function runSavedTask(t) { const p = profile(); const source = state.demo ? { search: () => ({ entries: demoFacts.map(f => ({ ...f, refined_summary: f.text })) }) } : memory; const r = runTask(t, { memory: source, jobs: allJobs(), profile: p, query: t.query }); if (state.demo) {
    demoTask = r;
    render();
    return;
} const stored = workspace.saveTask(r); state.taskId = stored.id; render(); }
const actions = { 'interview-topic':b=>{const topic=b.dataset.topic, questions=topicQuestions(topic);if(!questions.length)throw Error('题目分类不存在');saveSession({target:topic+'专项训练',questions,answers:{},index:0});render();}, 'interview-new':()=>{state.sessionId='';demoSession=null;practiceQuestions=drawQuestions(practiceQuestions);render();}, 'interview-roll':()=>{practiceTarget=document.querySelector('#interviewForm [name=target]')?.value.trim()||'';practiceQuestions=drawQuestions(practiceQuestions);render();}, 'interview-pick':b=>beginGeneralInterview(Number(b.dataset.index)||0), 'app-create':createApplicationDialog, 'app-filter':b=>{state.appFilter=state.appFilter===b.dataset.value?'':b.dataset.value;render();}, 'app-reset':()=>{state.appFilter='';state.appQuery='';render();}, 'task-new':()=>{state.taskId='';demoTask=null;render();document.querySelector('#taskForm textarea')?.focus();}, 'job-reset':()=>{state.filters={query:'',city:'',type:'',degree:'',salary:'',source:'',expired:false};state.jobPage=1;state.selectedJob='';render();}, go: b => go(b.dataset.page), profile: profileDialog, studio: () => studio(state.demo ? { kind: 'sample' } : undefined), 'open-doc': b => { resumeById(b.dataset.id); studio({ kind: 'open', id: b.dataset.id }); }, 'new-doc': () => studio(state.demo ? {kind:'sample'} : {kind:'new'}), 'rename-doc': b => renameResume(b.dataset.id), 'copy-doc': b => { const {store}=resumeById(b.dataset.id); if(!store.duplicateDocument(b.dataset.id))throw Error('复制失败，请刷新后重试'); render(); toast('已复制简历'); }, 'remove-doc': b => deleteResume(b.dataset.id), 'pending-facts': () => {state.factStatus='review';state.factPage=1;state.factQuery='';go('memory');}, guide: () => coach.start(), close: closeDialog, 'add-fact': addFactDialog, 'import-material': importMaterial, 'job-import': jobImport, 'extract-jd': () => { const form = $('jobForm'), parsed = extractJDFields(form.elements.description.value); for (const [k, v] of Object.entries(parsed))
        if (form.elements[k] && !form.elements[k].value)
            form.elements[k].value = v; toast(Object.keys(parsed).length ? '已提取明确字段，请核对后保存' : '没有识别到明确字段，请手动补充'); }, 'legacy-load': loadLegacy, 'select-job': b => { state.selectedJob = b.dataset.id; render(); if (innerWidth < 781)
        $('jobDetail')?.scrollIntoView({ block: 'start' }); }, 'job-page': b => { state.jobPage += Number(b.dataset.delta); state.selectedJob = ''; render(); }, 'fact-page': b => { state.factPage += Number(b.dataset.delta); render(); }, 'fact-source': b => { const f = facts().find(x => x.id === b.dataset.id); const sources = state.demo ? [{ title: '虚构示例', text: f.text }] : memory.snapshot().sources.filter(s => f.sources.includes(s.id)); openDialog('原始材料', sources.map(s => `<h3>${e(s.title)}</h3><p class="body-text mt">${e(s.text)}</p><hr class="divider">`).join('')); }, 'fact-review': b => { personal(); const f = facts().find(x => x.id === b.dataset.id), action = b.dataset.review; let replace = false; if (action === 'confirm' && f.status === 'conflict') {
        if (!confirm('用这条事实替代已确认的冲突版本？'))
            return;
        replace = true;
    } if (action === 'confirm' && f.status !== 'conflict' && !confirm('确认这条内容为本人真实经历？'))
        return; memory.review(f.id, action, { revision: f.revision, replace }); render(); toast('事实状态已更新'); }, 'fact-delete': b => { personal(); const f = facts().find(x => x.id === b.dataset.id); if (confirm('删除这条事实？')) {
        memory.remove(f.id, f.revision);
        render();
    } }, 'material-save': () => { personal(); if (!materialPending)
        throw Error('材料预览已失效'); memory.ingest(materialPending.text, { title: materialPending.title, private: materialPending.private }); materialPending = null; closeDialog(); go('memory'); toast('已保存候选事实，请逐条核对'); }, 'jobs-save': () => { personal(); if (!jobPending)
        throw Error('导入预览已失效'); const n = workspace.addJobs(jobPending); jobPending = null; closeDialog(); go('jobs'); toast(`新增 ${n} 个岗位，重复记录未覆盖`); }, 'job-resume': b => jobHandoff(findJob(b.dataset.id)), 'handoff-manual': () => { if (!selectedHandoff)
        throw Error('岗位选择已失效'); studio(selectedHandoff); }, 'handoff-memory': () => { closeDialog(); go('memory'); }, 'track-job': b => { personal(); const a = workspace.track(findJob(b.dataset.id)); toast('已加入待投递'); go('applications'); appEdit(a); }, 'check-job': b => { personal(); if (confirm('确认你本人已经查看原站并核对岗位信息？这不是平台实时验证。')) {
        workspace.checked(b.dataset.id, today());
        render();
    } }, 'delete-job': b => { personal(); if (confirm('删除本地岗位？')) {
        workspace.removeJob(b.dataset.id);
        render();
    } }, 'app-edit': b => appEdit(db().applications.find(a => a.id === b.dataset.id)), 'delete-app': b => { personal(); if (confirm('删除投递记录及状态历史？')) {
        workspace.deleteApplication(b.dataset.id);
        closeDialog();
        render();
    } }, 'job-interview': b => { closeDialog(); const j = findJob(b.dataset.id); startInterview(j.title, j); }, 'question': b => { const s = saveAnswer(); s.index = Math.min(s.questions.length - 1, Math.max(0, Number(b.dataset.index))); saveSession(s); render(); }, 'save-answer': () => { saveAnswer(); toast('回答已保存'); }, 'answer-feedback': () => { const s = saveAnswer(); const answer = s.answers[s.index]; if (!answer?.trim())
        throw Error('请先填写回答'); $('feedbackResult').innerHTML = `<div class="answer-hint"><strong>本地反馈</strong>${feedback(answer).map(x => `<p>${e(x)}</p>`).join('')}</div>`; }, 'answer-memory': () => { personal(); const s = saveAnswer(), a = s.answers[s.index]; if (!a?.trim())
        throw Error('请先填写回答'); memory.ingest(`问题：${s.questions[s.index].question}\n回答：${a}`, { title: '面试回答练习', category: 'interview', kind: 'interview-answer', split: false }); toast('已保存为待确认面试记忆'); }, 'session-list': () => openDialog('历史面试训练', db().sessions.map(s => `<div class="list-row"><div><strong>${e(s.target)}</strong><p class="small">${e(dateFmt(s.updatedAt))} · ${Object.values(s.answers).filter(Boolean).length} 题</p></div>${btn('打开', 'session-open', `data-id="${e(s.id)}"`, 'tiny')}${btn('删除', 'session-delete', `data-id="${e(s.id)}"`, 'danger tiny')}</div>`).join('') || '<p>暂无训练。</p>'), 'session-open': b => { state.sessionId = b.dataset.id; closeDialog(); render(); }, 'session-delete': b => { if (confirm('删除训练记录？')) {
        workspace.deleteSession(b.dataset.id);
        if(state.sessionId===b.dataset.id)state.sessionId='';
        closeDialog();
        render();
    } }, 'task-fill': b => { state.taskId='';demoTask=null;render();const input=document.querySelector('#taskForm textarea');input.value=b.dataset.value;input.focus(); }, 'task-list': () => openDialog('历史任务', db().tasks.map(t => `<div class="list-row"><div class="body-text">${e(t.instruction)}</div>${btn('打开', 'task-open', `data-id="${e(t.id)}"`, 'tiny')}${btn('删除', 'task-delete', `data-id="${e(t.id)}"`, 'danger tiny')}</div>`).join('') || '<p>暂无任务。</p>'), 'task-open': b => { state.taskId = b.dataset.id; closeDialog(); render(); }, 'task-delete': b => { if (confirm('删除任务记录？')) {
        workspace.deleteTask(b.dataset.id);
        if(state.taskId===b.dataset.id)state.taskId='';
        closeDialog();
        render();
    } }, 'task-job': b => { state.filters = { query: '', city: '', type: '', degree: '', salary: '', source: '', expired: false }; state.selectedJob = b.dataset.id; go('jobs'); }, 'rerun-task': () => { const t = taskCurrent(); t.steps.forEach(s => { s.status = 'pending'; delete s.result; }); runSavedTask(t); }, 'continue-task': () => runSavedTask(taskCurrent()), 'task-confirm': b => { const t = taskCurrent(), step = t.steps[Number(b.dataset.index)]; if (step.status !== 'review')
        throw Error('任务状态已变化'); if (!confirm('确认打开对应工具？任务仅记录交接，不会自动投递或认定文档已完成。'))
        return; step.status = 'delegated'; step.result = '已确认工具交接，实际结果待用户完成。'; if (state.demo)
        demoTask = t;
    else
        workspace.saveTask(t); render(); const kind = b.dataset.kind; const first = t.steps.find(s => s.kind === 'jobs')?.result?.[0]; if (kind === 'resume') {
        if (first)
            jobHandoff(findJob(first.id));
        else
            studio(state.demo ? { kind: 'sample' } : undefined);
    }
    else if (kind === 'interview')
        startInterview(t.query || db().preferences.role, first ? findJob(first.id) : null);
    else if (first) {
        state.selectedJob = first.id;
        go('jobs');
    }
    else
        go('jobs'); }, theme: () => { setTheme(!document.body.classList.contains('dark')); }, health: () => { $('healthResult').textContent = '静态版 · 本地功能可用，云端模型未启用。'; }, backup: fullBackup, restore: restoreDialog, 'restore-save': restoreBackup, clear: clearData, 'raw-backup': rawBackup, refresh: () => location.reload() };
async function submit(form) {
    const d = formData(form);
    switch (form.getAttribute('id')) {
        case 'resumeRenameForm': {
            const {store}=resumeById(d.id);
            if(!store.renameDocument(d.id,d.title))throw Error('保存失败，请刷新后重试');
            closeDialog();render();toast('简历名称已更新');break;
        }
        case 'profileForm':
            personal();
            workspace.preferences(d);
            closeDialog();
            render();
            break;
        case 'factSearch':
            state.factQuery = d.query;
            state.factStatus = d.status;
            state.factPage = 1;
            render();
            break;
        case 'factForm':
            personal();
            memory.ingest(d.text, { title: d.title, category: d.category, slot: d.slot, private: d.private === 'on', split: false });
            closeDialog();
            go('memory');
            toast('候选事实已保存');
            break;
        case 'materialForm': {
            personal();
            const file = form.elements.file.files[0];
            let text = d.text.trim(), title = '粘贴材料';
            if (file) {
                title = file.name;
                if (file.size > 12 * 1024 ** 2)
                    throw Error('文件超过 12MB');
                if (/\.(txt|md|markdown)$/i.test(file.name))
                    text = await file.text();
                else {
                    const parsed = await parseImport(file, '');
                    text = parsed.evidence?.find(x => x.title === '导入原文')?.quote || plainText(parsed);
                }
            }
            const rows = extractMaterial(text);
            if (!rows.length)
                throw Error('未找到可导入的文字');
            if (text.length > 100000)
                throw Error('单次最多 100000 字符');
            materialPending = { text, title, private: d.private === 'on' };
            openDialog('核对导入内容', `<p>提取到 ${rows.length} 条候选记录，保存后需要逐条确认。</p><div class="stack mt">${rows.slice(0, 30).map(r => `<p class="body-text small">${badge(categories[r.category] || '其他')} ${e(r.text)}</p>`).join('')}</div>${rows.length > 30 ? '<p class="small">仅预览前 30 条，其余保留在原文。</p>' : ''}<div class="actions">${btn('取消', 'close')}${btn('保存全部候选', 'material-save', '', 'primary')}</div>`);
            break;
        }
        case 'handoffForm': {
            personal();
            if (!selectedHandoff)
                throw Error('岗位选择已失效');
            const references = new FormData(form).getAll('ref').map(v => { const [id, revision] = v.split('@'); return { id, revision: Number(revision) }; });
            if (!references.length)
                throw Error('请至少选择一条真实经历');
            studio({ ...selectedHandoff, kind: 'career-job', references });
            break;
        }
        case 'jobSearch':
            state.filters = { ...d, expired: d.expired === 'on' };
            state.jobPage = 1;
            state.selectedJob = '';
            render();
            break;
        case 'jobForm': {
            personal();
            const r = prepareJobs([d]);
            if (r.errors.length)
                throw Error(r.errors[0].message);
            const count = workspace.addJobs(r.jobs);
            state.filters = { query: '', city: '', type: '', degree: '', salary: '', source: '', expired: false };
            state.selectedJob = r.jobs[0].id;
            closeDialog();
            go('jobs');
            toast(count ? '已导入岗位' : '岗位已存在，未覆盖');
            break;
        }
        case 'csvForm': {
            personal();
            const f = form.elements.file.files[0];
            if (!f || f.size > 12 * 1024 ** 2)
                throw Error('请选择 12MB 以内文件');
            const content = await f.text(), rows = f.name.endsWith('.json') ? JSON.parse(content) : parseCSV(content), r = prepareJobs(rows);
            if (!r.jobs.length)
                throw Error('未解析到有效岗位：' + (r.errors[0]?.message || ''));
            jobPending = r.jobs;
            openDialog('核对岗位导入', `<p>有效 ${r.jobs.length} 条，失败 ${r.errors.length} 条；重复岗位不覆盖。</p>${r.errors.slice(0, 10).map(x => `<p class="small">第 ${x.row} 条：${e(x.message)}</p>`).join('')}${r.jobs.slice(0, 12).map(j => `<div class="list-row"><strong>${e(j.title)}</strong><small>${e(j.company)}</small></div>`).join('')}<div class="actions">${btn('取消', 'close')}${btn('保存有效岗位', 'jobs-save', '', 'primary')}</div>`);
            break;
        }
        case 'applicationSearch':
            state.appQuery=d.query;state.appFilter=d.status;render();break;
        case 'applicationCreateForm': {
            personal();const result=prepareJobs([d]);if(result.errors.length)throw Error(result.errors[0].message);
            const record=workspace.track(result.jobs[0]);workspace.updateApplication(record.id,{status:d.status,date:d.date,notes:d.notes});
            state.appFilter='';state.appQuery='';closeDialog();render();toast('已保存投递');break;
        }
        case 'appForm':
            personal();
            workspace.updateApplication(d.id, d);
            closeDialog();
            render();
            toast('投递记录已保存');
            break;
        case 'interviewForm':
            if(!d.target.trim()&&!session()){beginGeneralInterview();break;}
            startInterview(d.target);
            render();
            break;
        case 'reflectionForm':
            personal();
            memory.ingest(d.reflection, { title: '面试复盘', category: 'interview', kind: 'interview-feedback', split: false });
            form.reset();
            toast('反馈已保存为待确认事实');
            break;
        case 'taskForm': {
            const t = planTask(d.instruction);
            t.query = d.query;
            runSavedTask(t);
            break;
        }
        case 'restoreForm': {
            personal();
            const file = form.elements.file.files[0];
            if (!file || file.size > 24 * 1024 ** 2)
                throw Error('请选择 24MB 以内工作区备份');
            const b = JSON.parse(await file.text());
            if (b.schema !== 1 || !b.workspace || !b.memory)
                throw Error('不是有效的工作区备份');
            if (b.studio) {
                if (b.studio.version !== 1 || !Array.isArray(b.studio.documents))
                    throw Error('简历备份无效');
                for (const entry of b.studio.documents) {
                    readDocument(entry.document);
                    for (const v of entry.versions || [])
                        readDocument(v.document);
                }
            }
            backupPending = b;
            openDialog('确认恢复', `<p>职业事实 ${e(b.memory.facts?.length)} 条，岗位 ${e(b.workspace.jobs?.length)} 条，简历 ${e(b.studio?.documents?.length || 0)} 份。恢复将替换当前资料。</p><div class="actions">${btn('取消', 'close')}${btn('确认恢复', 'restore-save', '', 'primary')}</div>`);
            break;
        }
    }
}
document.addEventListener('click', async (event) => { const b = event.target.closest('[data-action]'); if (b) {
    event.preventDefault();
    try {
        await actions[b.dataset.action]?.(b);
    }
    catch (err) {
        toast(err.message || '操作失败');
    }
}
else if (event.target.closest('[data-studio]'))
    studio(state.demo ? { kind: 'sample' } : { kind: 'new' });
else if (state.demo && event.target.closest('[data-page=builder]')) {
    event.preventDefault();
    studio({ kind: 'sample' });
} });
document.addEventListener('submit', async (event) => { event.preventDefault(); const button = event.target.querySelector('[type=submit],button:not([type])'); if (button)
    button.disabled = true; try {
    await submit(event.target);
}
catch (err) {
    toast(err.message || '操作失败');
}
finally {
    if (button?.isConnected)
        button.disabled = false;
} });
document.addEventListener('change', event => { const s = event.target; if (s.dataset.appStatus)
    act(() => { personal(); workspace.updateApplication(s.dataset.appStatus, { status: s.value }); render(); }); });
document.addEventListener('dragstart', event => { const a = event.target.closest('[data-application]'); if (a)
    event.dataTransfer.setData('text/plain', a.dataset.application); });
document.addEventListener('dragover', event => { if (event.target.closest('[data-lane]'))
    event.preventDefault(); });
document.addEventListener('drop', event => { const lane = event.target.closest('[data-lane]'); if (lane) {
    event.preventDefault();
    act(() => { personal(); workspace.updateApplication(event.dataTransfer.getData('text/plain'), { status: lane.dataset.lane }); render(); });
} });
function closeNavigation(){ $('sidebar').classList.remove('open');$('menu').setAttribute('aria-expanded','false');$('navDismiss').hidden=true; }
$('menu').onclick=()=>{const open=$('sidebar').classList.toggle('open');$('menu').setAttribute('aria-expanded',String(open));$('navDismiss').hidden=!open;};
$('navDismiss').onclick=closeNavigation;
window.addEventListener('keydown',event=>{if(event.key==='Escape')closeNavigation();});
window.addEventListener('resize',()=>{if(innerWidth>780)closeNavigation();});
$('closeDialog').onclick = closeDialog;
$('themeToggle').onclick = () => act(() => setTheme(!document.body.classList.contains('dark')));
window.addEventListener('hashchange', () => navigate(location.hash.slice(1)));
window.addEventListener('storage', () => { if (!dlg.open && document.activeElement?.tagName !== 'TEXTAREA') refresh(); });
window.addEventListener('pageshow', event => {if(event.persisted&&!dlg.open)refresh();});
// Restore the original SKY particle field with reduced-motion and hidden-tab guards.
function initParticles() {
    const canvas = $('particleCanvas'), ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let points = [], frame = 0, w = 0, h = 0;
    function resize() {
        w = innerWidth; h = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr); ctx.setTransform(dpr,0,0,dpr,0,0);
        points = Array.from({length:Math.min(46,Math.floor(w/30))},()=>({x:Math.random()*w,y:Math.random()*h,r:.8+Math.random()*2.2,vx:(Math.random()-.5)*.25,vy:(Math.random()-.5)*.25,a:.12+Math.random()*.35}));
    }
    function tick() { frame=0;ctx.clearRect(0,0,w,h);if(motion.matches||document.hidden)return;
        for(const p of points){p.x=(p.x+p.vx+w)%w;p.y=(p.y+p.vy+h)%h;ctx.beginPath();ctx.fillStyle=`rgba(37,99,235,${p.a})`;ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();}frame=requestAnimationFrame(tick);
    }
    function sync(){if(frame)cancelAnimationFrame(frame);frame=0;tick();}
    window.addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);resize();sync();
}
initParticles();
icons();
act(() => setTheme(localStorage.getItem('sky_zhiyi_theme_v25') === 'dark'));
navigate(location.hash.slice(1) || 'home');
const coach=createCoach({navigate:()=>{ if(location.hash!=='#home')history.replaceState(null,'','#home');navigate('home'); }});
$('guideToggle').onclick=()=>coach.start();
if(!dbError)coach.autoStart();
if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
    navigator.serviceWorker.register('./workbench-worker.js', { scope: './', updateViaCache: 'none' }).catch(() => { });
