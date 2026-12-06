// SKY lightweight intent model: character n-gram TF-IDF nearest prototypes.
// Training samples are synthetic and shipped with the module. No LLM, network or GPU.
const examples={
 memory:['梳理个人成长记录','整理项目成果','查看我的技能证书','总结学习实践','汇总能力证明','盘点校园活动','找出做过的项目','回顾我的工作经验','归纳获奖情况','整理职业档案','经历素材归类','核对能力证据','梳理学习背景','把实践成果分类'],
 jobs:['寻找合适的就业机会','推荐合适的职位','筛选招聘信息','查找校招机会','看看有什么实习','搜索开发工程师','寻找适合我的公司','比较职位要求','匹配职业方向','有没有适合我的工作','寻找就业方向','想找一份实习','筛选招聘职位','搜寻职业机会'],
 resume:['修改我的履历','制作个人履历','更新个人履历表','优化个人介绍','完善个人求职材料','润色个人履历','整理履历内容','制作求职文书','更新个人CV','编辑个人CV','修改我的resume','润色求职简历','生成岗位简历','优化履历表述'],
 interview:['模拟一轮技术问答','准备技术问答','练习自我介绍','模拟招聘问答','准备行为问题','练习技术提问','模拟一场招聘交流','训练口头表达','练习回答问题','准备自我介绍','复盘招聘交流','模拟面试','准备面试问题','练习技术交流'],
 application:['记录申请进度','跟踪招聘进度','记录已申请职位','登记求职进展','安排申请事项','更新申请进度','登记投递记录','保存申请记录','记录录用状态','跟踪招聘申请','跟进申请情况','登记求职状态','记录面试通知','维护申请记录']
};
const order=['memory','jobs','resume','interview','application'];
const normalized=s=>String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}+#]/gu,'').slice(0,180);
function features(text){
 const s=normalized(text),m=new Map();
 for(let i=0;i<s.length;i++)for(const n of [2,3])if(i+n<=s.length){const k=s.slice(i,i+n);m.set(k,(m.get(k)||0)+1);}
 return m;
}
function train(){
 const rows=Object.entries(examples).flatMap(([label,items])=>items.map(text=>({label,terms:features(text)})));
 const df=new Map();
 for(const row of rows)for(const k of row.terms.keys())df.set(k,(df.get(k)||0)+1);
 const weights=new Map([...df].map(([k,n])=>[k,1+Math.log((rows.length+1)/(n+1))]));
 function vector(terms){
  const v=new Map();let norm=0;
  for(const [k,n] of terms){const w=weights.get(k);if(w){const x=(1+Math.log(n))*w;v.set(k,x);norm+=x*x}}
  return {v,norm:Math.sqrt(norm)};
 }
 const prototypes=rows.map(row=>({label:row.label,...vector(row.terms)}));
 return {vector,prototypes};
}
let model;
export function inferIntent(input){
 model ||= train();
 const terms=features(input), q=model.vector(terms);
 if(!q.norm||q.v.size<2)return null;
 const scores=new Map();
 for(const p of model.prototypes){let dot=0;for(const [k,v] of q.v)dot+=v*(p.v.get(k)||0);const s=dot/(q.norm*p.norm||1);scores.set(p.label,Math.max(scores.get(p.label)||0,s));}
 const ranked=[...scores].sort((a,b)=>b[1]-a[1]);
 const [kind,score]=ranked[0], runner=ranked[1]?.[1]||0;
 // Reject weak or ambiguous matches instead of guessing.
 if(score<.48||score-runner<.10||q.v.size/Math.max(1,terms.size)<.16)return null;
 return {kind,similarity:score};
}
export function classifyTask(text){
 const parts=String(text).slice(0,1000).split(/[，,。；;！？\n]|然后|并且|以及|同时/).filter(Boolean);
 const kinds=new Set();let learned=false;
 for(const part of parts){
   const direct=[];
   if(/记忆|档案|经历|证据/.test(part))direct.push('memory');
   if(/找|搜|匹配|推荐|岗位|工作|实习/.test(part))direct.push('jobs');
   if(/简历|resume/i.test(part))direct.push('resume');
   if(/面试|interview/i.test(part))direct.push('interview');
   if(/投递|申请|收藏/.test(part))direct.push('application');
   if(direct.length){direct.forEach(k=>kinds.add(k));continue}
   const inferred=inferIntent(part);
   if(inferred){kinds.add(inferred.kind);learned=true;}
 }
 if(kinds.has('jobs')||kinds.has('resume')||kinds.has('interview'))kinds.add('memory');
 return {kinds:order.filter(k=>kinds.has(k)),planner:learned?'tiny-intent':'rules'};
}
