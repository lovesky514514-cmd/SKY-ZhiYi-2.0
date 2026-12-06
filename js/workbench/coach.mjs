// Adapted from StudyPlanner's spotlight coach interaction (not its application state).
const key='sky_zhiyi_coach_v2';
const steps=[
 ['#careerGoal [data-action=profile]','确定你的求职目标','设置目标岗位和城市，后续匹配会使用这些条件。'],
 ['#careerEvidence [data-action=import-material]','建立职业档案','导入经历，逐条核对真实事实。确认后才会进入相关岗位简历。'],
 ['#careerJobs [data-action=job-import]','收集岗位','粘贴真实招聘信息，再查看能力匹配和岗位要求。'],
 ['#careerDeadlines','跟进求职进度','将岗位加入投递记录，设置下一次重要日期。到期事项会出现在这里。'],
 ['#resumeManager [data-action=new-doc]','管理你的简历','在工作台编辑、复制、重命名或删除简历。简历工坊在独立页面提供完整编辑功能。']
];
export function createCoach({navigate}) {
  const dialog=document.createElement('dialog');
  dialog.className='coach-dialog';
  dialog.setAttribute('aria-labelledby','coachTitle');
  dialog.innerHTML='<div class="coach-hole" aria-hidden="true"></div><div class="coach-tip"><div class="coach-head"><span id="coachCount"></span><button type="button" class="button tiny" id="coachSkip">跳过</button></div><h2 id="coachTitle"></h2><p id="coachDesc"></p><div class="coach-buttons"><button type="button" class="button" id="coachBack">上一步</button><button type="button" class="button primary" id="coachNext">下一步</button></div></div>';
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s), hole=q('.coach-hole'), tip=q('.coach-tip');
  let index=0, generation=0, restoreFocus=null;
  const finish=()=>{generation++;try{localStorage.setItem(key,'1')}catch{}if(dialog.open)dialog.close();restoreFocus?.focus?.({preventScroll:true});};
  function position(){
    if(!dialog.open)return;
    const target=document.querySelector(steps[index][0]);
    if(!target)return;
    const r=target.getBoundingClientRect(),pad=6,w=innerWidth,h=innerHeight;
    const l=Math.max(3,r.left-pad),t=Math.max(3,r.top-pad),right=Math.min(w-3,r.right+pad),bottom=Math.min(h-3,r.bottom+pad);
    Object.assign(hole.style,{left:l+'px',top:t+'px',width:Math.max(0,right-l)+'px',height:Math.max(0,bottom-t)+'px'});
    const tw=tip.offsetWidth,th=tip.offsetHeight,gap=14;
    const positions=[[right+gap,t],[l-tw-gap,t],[l,bottom+gap],[l,t-th-gap]];
    const fit=positions.find(([x,y])=>x>=12&&x+tw<=w-12&&y>=12&&y+th<=h-12);
    const [x,y]=fit||[Math.max(12,Math.min(l,w-tw-12)),Math.max(12,h-th-12)];
    Object.assign(tip.style,{left:x+'px',top:y+'px'});
  }
  function show(){
    const token=++generation,[selector,title,desc]=steps[index],target=document.querySelector(selector);
    if(!target){finish();return}
    q('#coachCount').textContent=(index+1)+' / '+steps.length;
    q('#coachTitle').textContent=title;q('#coachDesc').textContent=desc;
    q('#coachBack').disabled=index===0;q('#coachNext').textContent=index===steps.length-1?'完成':'下一步';
    target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    position();requestAnimationFrame(()=>{if(token===generation)position()});
  }
  function start(){
    if(dialog.open)return;restoreFocus=document.activeElement;navigate();document.getElementById('content')?.getAnimations().forEach(a=>a.cancel());document.getElementById('pageTitle')?.getAnimations().forEach(a=>a.cancel());index=0;dialog.showModal();show();q('#coachNext').focus({preventScroll:true});
  }
  q('#coachNext').onclick=()=>{if(index===steps.length-1)finish();else{index++;show()}};
  q('#coachBack').onclick=()=>{if(index){index--;show()}};
  q('#coachSkip').onclick=finish;
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
  window.addEventListener('resize',position);window.addEventListener('scroll',position,{passive:true});
  return {start,autoStart(){try{if(!localStorage.getItem(key))start()}catch{}}};
}
