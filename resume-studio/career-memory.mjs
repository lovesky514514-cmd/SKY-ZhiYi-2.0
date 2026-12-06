// Local career facts, not a transcript or a model-generated profile.
export const MEMORY_KEY = 'sky_zhiyi_career_memory_v1';
const LEGACY = ['sky_zhiyi_memories_v12', 'sky_zhiyi_memories_v7'];
const categories = ['project','skill','education','certificate','preference','interview','other'];
const states = ['pending','confirmed','conflict','rejected','archived','superseded'];
const purposes = ['resume','job','interview','browse'];
const clean = value => typeof value === 'string' ? value.trim() : '';
const canonical = text => clean(text).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const now = () => new Date().toISOString();
const id = () => globalThis.crypto.randomUUID?.() || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
const blank = () => ({schema:1, revision:0, sources:[], facts:[]});
const clone = value => structuredClone(value);
const byteSize = text => new TextEncoder().encode(text).length;
const skills = /(?<![\w])(?:typescript|javascript|python|java|c\+\+|c#|react|vue|flask|rust|sql|html|css|comsol|matlab|vasp|lammps|rag|mcp|agent|docker|git(?:hub)?|playwright|indexeddb|pytorch)(?![\w])/gi;
function terms(text) {
  const normalized = canonical(text);
  const result = new Set(normalized.match(/[a-z][a-z0-9+#.]*|\d+(?:\.\d+)?/g) || []);
  for (const run of normalized.match(/[\p{Script=Han}]+/gu) || []) {
    if (run.length === 1) result.add(run);
    for (let i=0;i<run.length-1;i++) result.add(run.slice(i,i+2));
  }
  return result;
}
function similarity(a,b) {
  if (!a.size || !b.size) return 0;
  let overlap=0; for (const word of a) if (b.has(word)) overlap++;
  return overlap / Math.sqrt(a.size*b.size);
}
function category(text, hint='') {
  const s=hint+' '+text;
  if (/面试|interview/i.test(s)) return 'interview';
  if (/求职偏好|期望薪资|目标城市|意向岗位/.test(s)) return 'preference';
  if (/教育|学历|本科|硕士|博士|大学|education/i.test(s)) return 'education';
  if (/证书|获奖|奖项|论文|certificate/i.test(s)) return 'certificate';
  if (/项目|实习|开发|科研|经历|project|experience/i.test(s)) return 'project';
  if (/技能|skill/i.test(s)) return 'skill';
  return 'other';
}
function allowed(fact,purpose) {
  if (purpose==='browse') return true;
  return fact.status==='confirmed' && (fact.category!=='interview' || purpose==='interview') &&
    (fact.category!=='preference' || purpose!=='resume') && !fact.private;
}
function checked(raw) {
  const db=JSON.parse(raw);
  if (db?.schema!==1 || !Number.isSafeInteger(db.revision) || !Array.isArray(db.sources) || !Array.isArray(db.facts)) throw Error('记忆库格式无效，请保留原数据并从备份恢复');
  const sourceIds=new Set(db.sources.map(s=>s.id));
  if (sourceIds.size!==db.sources.length || db.sources.some(s=>!clean(s.id)||typeof s.text!=='string'||typeof s.title!=='string'||typeof s.kind!=='string'||typeof s.createdAt!=='string')) throw Error('来源数据损坏');
  const factIds=new Set(db.facts.map(f=>f.id));
  if (factIds.size!==db.facts.length || db.facts.some(f=>!clean(f.id)||!clean(f.text)||typeof f.title!=='string'||typeof f.slot!=='string'||typeof f.private!=='boolean'||!Number.isSafeInteger(f.revision)||f.revision<1||typeof f.updatedAt!=='string'||!states.includes(f.status)||!categories.includes(f.category)||!Array.isArray(f.sources)||!f.sources.length||f.sources.some(s=>!sourceIds.has(s)))) throw Error('事实数据损坏');
  return db;
}
function legacyRows(storage) {
  for (const key of LEGACY) {
    const raw=storage.getItem(key); if (!raw) continue;
    try {const rows=JSON.parse(raw); if (Array.isArray(rows)) return rows;} catch { /* original data remains untouched */ }
  }
  return [];
}
function putSource(db, {text, title, kind}) {
  const match=db.sources.find(s=>s.text===text && s.kind===kind && s.title===title);
  if (match) return match;
  const source={id:id(),text,title,kind,createdAt:now()}; db.sources.push(source); return source;
}
function putFact(db, source, text, options={}) {
  const type=categories.includes(options.category)?options.category:category(text,source.title);
  const slot=clean(options.slot); const privateFact=options.private===true || /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:联系电话|手机号|身份证|住址|家庭地址|contact phone|email)\s*[:：]?|(?<!\d)1[3-9]\d{9}(?!\d)/i.test(text);
  const existing=db.facts.find(f=>canonical(f.text)===canonical(text)&&f.category===type&&f.slot===slot&&f.private===privateFact&&!['rejected','superseded'].includes(f.status));
  if (existing) { if (!existing.sources.includes(source.id)) {existing.sources.push(source.id);existing.revision++;existing.updatedAt=now();} return existing; }
  const conflicting=slot && db.facts.some(f=>canonical(f.slot)===canonical(slot)&&f.category===type&&canonical(f.text)!==canonical(text)&&['confirmed','pending','conflict'].includes(f.status));
  const fact={id:id(),revision:1,title:clean(options.title)||source.title,text,category:type,slot,private:privateFact,status:conflicting?'conflict':'pending',sources:[source.id],createdAt:now(),updatedAt:now(),supersedes:null,supersededBy:null};
  db.facts.push(fact); return fact;
}
export function extractMaterial(text) {
  // Keep exact source spans; headings and empty lines are not facts.
  const rows=[]; let hint='';
  for (const raw of String(text).split(/\r?\n/)) {
    const line=raw.trim(); if (!line) continue;
    if (/^(?:#{1,6}\s*)?(?:教育经历|教育背景|项目经历|实习经历|科研经历|专业技能|技能证书|获奖经历|求职偏好|面试反馈)[:：]?$/.test(line)) {hint=line;continue;}
    if (line.length<2) continue;
    rows.push({text:line,category:category(line,hint),title:hint.replace(/^#+\s*/,'').replace(/[:：]$/,'')||'导入材料'});
  }
  return rows;
}
export function openCareerMemory(storage) {
  const load=()=>{const raw=storage.getItem(MEMORY_KEY);return raw===null?null:checked(raw);};
  if (!load()) {
    const db=blank();
    for (const row of legacyRows(storage)) {
      const text=clean(row?.refined_summary); if (!text) continue;
      const title=clean(row.title)||'旧版记忆';
      const source=putSource(db,{text,title,kind:'legacy-summary'});
      putFact(db,source,text,{title,category:category(text,`${row.memory_type||''} ${title}`)});
    }
    storage.setItem(MEMORY_KEY,JSON.stringify(db));
  }
  const read=()=>load()||blank();
  function mutate(fn) {
    const raw=storage.getItem(MEMORY_KEY); const db=raw===null?blank():checked(raw);
    const result=fn(db);
    if (storage.getItem(MEMORY_KEY)!==raw) throw Error('记忆库已在其他页面更新，请刷新后重试');
    db.revision++; storage.setItem(MEMORY_KEY,JSON.stringify(db)); return clone(result);
  }
  return {
    snapshot:()=>clone(read()),
    list:()=>clone(read().facts).reverse(),
    ingest(text,{title='导入材料',kind='material',category:given,slot='',private:priv=false,split=true}={}) {
      text=clean(text); if (!text) throw Error('请填写原始材料');
      if (text.length>100000) throw Error('单次材料最多 100000 字符，请分批导入');
      const rows=split?extractMaterial(text):[{text,title,category:given}];
      if (!rows.length) throw Error('没有可保存的正文');
      return mutate(db=>{const source=putSource(db,{text,title:clean(title)||'导入材料',kind:clean(kind)||'material'});
        return [...new Map(rows.map(row=>{const f=putFact(db,source,row.text,{title:row.title,category:given||row.category,slot,private:priv});return [f.id,f];})).values()];});
    },
    review(factId,action,{revision,replace=false}={}) {
      return mutate(db=>{
        const fact=db.facts.find(f=>f.id===factId);if(!fact)throw Error('记忆已删除');
        if(revision!==fact.revision)throw Error('记忆已更新，请重新核对');
        if(fact.status==='superseded')throw Error('历史版本不可直接修改，请重新添加事实');
        if(action==='confirm') {
          const conflicts=fact.slot?db.facts.filter(f=>f.id!==fact.id&&f.category===fact.category&&canonical(f.slot)===canonical(fact.slot)&&canonical(f.text)!==canonical(fact.text)&&f.status==='confirmed'):[];
          if(conflicts.length&&!replace)throw Error('存在已确认的冲突事实，请明确选择替代');
          for(const old of conflicts){old.status='superseded';old.supersededBy=fact.id;old.revision++;old.updatedAt=now();fact.supersedes=old.id;}
          fact.status='confirmed';
        } else if(action==='reject') fact.status='rejected';
        else if(action==='archive') fact.status='archived';
        else if(action==='reopen') fact.status='pending';
        else throw Error('未知操作');
        fact.revision++;fact.updatedAt=now();return fact;
      });
    },
    remove(factId,revision) {return mutate(db=>{const f=db.facts.find(x=>x.id===factId);if(!f||f.revision!==revision)throw Error('记忆已更新，请重试');db.facts=db.facts.filter(x=>x.id!==factId); const used=new Set(db.facts.flatMap(x=>x.sources));db.sources=db.sources.filter(s=>used.has(s.id));return true;});},
    clear() {return mutate(db=>{db.sources=[];db.facts=[];return true;});},
    restore(raw) {const backup=checked(raw);return mutate(db=>{db.sources=backup.sources;db.facts=backup.facts;return true;});},
    search(query='',{purpose='browse',budget=3500,max=30}={}) {
      if(!purposes.includes(purpose)||!Number.isInteger(budget)||budget<2||!Number.isInteger(max)||max<0)throw Error('检索参数无效');
      const db=read(), q=terms(query), normalized=canonical(query);
      const eligible=db.facts.filter(f=>allowed(f,purpose));
      const ranked=eligible.map(f=>{const tags=terms(f.title+' '+f.text);const lexical=similarity(q,tags);const exact=normalized&&canonical(f.title+' '+f.text).includes(normalized)?1:0;return {f,lexical,exact,score:lexical+exact};});
      const seeds=ranked.filter(x=>x.score>0);const related=new Set(seeds.flatMap(x=>x.f.sources));
      for(const x of ranked) {x.link=seeds.length&&x.f.sources.some(s=>related.has(s))?0.1:0;x.score+=x.link;}
      ranked.sort((a,b)=>b.score-a.score||a.f.id.localeCompare(b.f.id));
      const entries=[]; const seen=new Set();
      for(const x of ranked) {
        if(entries.length>=max)break;
        if(q.size&&x.score===0)continue;
        const f=x.f,k=canonical(f.text);if(seen.has(k))continue;
        const entry={id:f.id,revision:f.revision,title:f.title,refined_summary:f.text,category:f.category,status:f.status,source_ids:[...f.sources]};
        if(byteSize(JSON.stringify([...entries,entry]))>budget)continue;
        entries.push(entry);seen.add(k);
      }
      const context=JSON.stringify(entries);
      return {entries,context,bytes:byteSize(context),budget};
    }
  };
}
export const memoryStatusLabel = status => ({pending:'待本人确认',confirmed:'本人已确认',conflict:'待解决冲突',rejected:'已拒绝',archived:'已归档',superseded:'历史版本'}[status]||status);
export function legacyView(fact) {
  const tags=[...new Set(fact.text.match(skills)||[])];
  return {...fact,memory_type:fact.category,refined_summary:fact.text,ability_tags:tags,job_relevance:[],suggested_layer:fact.status==='confirmed'?'long_term':'transition_memory',saved_at:fact.updatedAt,importance_score:null};
}
