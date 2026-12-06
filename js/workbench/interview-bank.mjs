// Original general interview practice prompts. No personal facts or network dependencies.
const groups=[
 ['自我介绍',[
 ['请用一分钟介绍自己，说明你希望从事什么工作。','突出真实教育背景、实践与目标。'],
 ['你为什么选择这个方向？','说明具体兴趣、已有尝试和未来计划。'],
 ['你有哪些与目标岗位相关的优势？','用具体经历支持每一项优势。'],
 ['你最希望在第一份工作中学到什么？','结合岗位实际任务和学习计划。']]],
 ['项目与实践',[
 ['介绍一个你最有代表性的项目，你承担了什么职责？','背景、职责、行动、结果；区分个人和团队贡献。'],
 ['讲一次你独立解决问题的经历。','说明问题、排查过程、验证与反思。'],
 ['你的项目成果如何验证？','列举真实测试、交付、反馈或测量结果。'],
 ['如果重新做一个项目，你会改变什么？','指出实际不足和可执行改进。']]],
 ['行为面试',[
 ['描述一次遇到困难但最终完成任务的经历。','按情境、任务、行动、结果组织。'],
 ['当团队成员意见不一致时，你如何处理？','说明沟通、取舍与最终结果。'],
 ['你如何安排多个紧急任务的优先级？','考虑截止日期、影响和依赖关系。'],
 ['讲一次你收到负面反馈后做出的改变。','说明反馈、行动和后续效果。']]],
 ['学习能力',[
 ['最近你学习了什么新知识，怎样应用它？','说明学习方法、实践和验证。'],
 ['面对完全不熟悉的任务，你会如何开始？','明确目标、拆解、查证和反馈。'],
 ['你如何判断一个信息来源是否可靠？','比较来源、证据和验证方式。'],
 ['你如何发现并弥补自己的能力短板？','用真实自评和可衡量的学习计划。']]],
 ['岗位理解',[
 ['你认为这个岗位最重要的能力是什么？','根据真实招聘描述回答，不确定时明确说明。'],
 ['你为什么对我们公司或团队感兴趣？','在正式面试前核实公司及团队资料。'],
 ['如果工作内容与预期不完全一致，你会怎么办？','说明沟通和适应策略。'],
 ['你希望入职前三个月达到什么目标？','提出合理目标，并说明如何衡量。']]],
 ['反问与复盘',[
 ['如果面试最后可以提问，你想了解哪些问题？','围绕岗位职责、团队合作、成长和反馈。'],
 ['请说出一个尚未掌握但愿意学习的技能。','诚实说明当前水平及学习方法。'],
 ['你如何衡量一项工作是否真正完成？','结合验收标准和实际证据。'],
 ['如何从一次失败的尝试中获得经验？','说明原因、验证与下一次改进。']]]
];
export function drawQuestions(previous=[],random=Math.random){
 const seen=new Set(previous.map(q=>q.question));
 return groups.map(([category,items])=>{
  const pool=items.filter(([q])=>!seen.has(q));
  const options=pool.length?pool:items;
  const [question,hint]=options[Math.min(options.length-1,Math.max(0,Math.floor(random()*options.length)))];
  return {category,question,hint};
 });
}

export function topicQuestions(category,random=Math.random){
 const items=groups.find(g=>g[0]===category)?.[1]||[];
 const rows=items.map(([question,hint])=>({category,question,hint}));
 for(let i=rows.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));[rows[i],rows[j]]=[rows[j],rows[i]];}
 return rows;
}
