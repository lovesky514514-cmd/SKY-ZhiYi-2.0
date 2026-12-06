// Derive real next actions; no fabricated progress or automated applications.
export function careerFlow(db,facts,docs,jobs,now=new Date()) {
  const prefs=db.preferences||{}, apps=db.applications||[], sessions=db.sessions||[];
  const confirmed=facts.filter(f=>f.status==='confirmed'&&!f.private).length;
  const pending=facts.filter(f=>['pending','conflict'].includes(f.status)).length;
  const active=apps.filter(a=>['待投递','已投递','面试'].includes(a.status)).length;
  const steps=[
    {title:'确定求职方向',detail:prefs.role||'设置目标岗位和城市',done:Boolean(prefs.role),action:'profile',label:'设置求职目标'},
    {title:'整理真实经历',detail:pending?pending+' 条事实待核对':confirmed+' 条已确认事实',done:confirmed>0&&!pending,action:pending?'pending-facts':'go',page:pending?'':'memory',label:pending?'核对职业事实':'完善职业档案'},
    {title:'收集并匹配岗位',detail:jobs.length+' 个岗位',done:jobs.length>0,action:jobs.length?'go':'job-import',page:jobs.length?'jobs':'',label:jobs.length?'查看岗位匹配':'导入招聘信息'},
    {title:'制作岗位简历',detail:docs.length+' 份个人简历',done:docs.length>0,action:'go',page:'jobs',label:'选择岗位并制作简历'},
    {title:'管理投递与面试',detail:apps.length+' 条投递记录 · '+sessions.length+' 次训练',done:apps.length>0&&sessions.length>0,action:'go',page:apps.length?'interview':'jobs',label:apps.length?'开始面试训练':'选择岗位并跟踪'}
  ];
  const day=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const dates=apps.filter(a=>a.date&&['待投递','已投递','面试'].includes(a.status)).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5).map(a=>({...a,overdue:a.date<day}));
  const next=dates.some(a=>a.overdue||a.date===day)?{title:'跟进今日求职事项',detail:'有到期或逾期的投递事项，及时更新下一次日期。',action:'go',page:'applications',label:'查看求职记录'}:steps.find(s=>!s.done)||{title:'继续推进求职',detail:'更新投递状态，准备面试并整理反馈。',action:'go',page:'applications',label:'查看求职进度'};
  return {confirmed,pending,active,jobs:jobs.length,steps,dates,next};
}
