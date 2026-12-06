import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=process.cwd(),mime={'.html':'text/html','.css':'text/css','.mjs':'application/javascript','.js':'application/javascript','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),relative=decodeURIComponent(url.pathname).replace(/^\/sky-zhiyi2\.0\//,'');let p=resolve(root,relative||'index.html');if(p!==root&&!p.startsWith(root+sep))throw Error('path');if((await stat(p)).isDirectory())p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true}),url='http://127.0.0.1:'+server.address().port+'/sky-zhiyi2.0/';
await mkdir('visual-qa',{recursive:true});
const routes=['home','jobs','applications','memory','assistant','interview','settings'];
try{
 for(const width of [320,390,768,1024,1440,1920]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await context.addInitScript(()=>localStorage.setItem('sky_zhiyi_coach_v2','1'));
  const page=await context.newPage(),errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(url+'#home');await page.locator('#careerGoal').waitFor();
  for(const route of routes){
   await page.evaluate(route=>location.hash=route,route);
   const expected={home:'我的求职工作台',jobs:'找岗位',applications:'我的求职',memory:'职业档案',assistant:'求职助手',interview:'面试训练',settings:'设置与备份'}[route];
   await page.waitForFunction(expected=>document.getElementById('pageTitle').textContent===expected,expected);
   const layout=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}};return {width:document.documentElement.scrollWidth,viewport:innerWidth,h1:document.querySelectorAll('h1').length,header:rect('.topbar'),main:rect('main'),content:rect('#content'),failure:document.querySelector('#content').innerText.includes('读取失败')}});
   assert.ok(layout.width<=width+1,route+' overflow at '+width+': '+JSON.stringify(layout));assert.equal(layout.h1,1);assert.ok(!layout.failure);assert.ok(Math.abs(layout.header.left-layout.main.left)<=1);assert.ok(Math.abs(layout.header.right-layout.main.right)<=1);assert.ok(await page.locator('.topbar #guideToggle').isVisible());assert.ok(await page.locator('.topbar #themeToggle').isVisible());assert.equal(await page.locator('#avatar,#userName,.sidebar-utilities').count(),0);
   if(route==='home'){const home=await page.evaluate(()=>{const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom}};return{goal:rect('#careerGoal'),follow:rect('#careerDeadlines'),flow:rect('#careerProgress'),resources:rect('.resources-workspace'),resume:rect('#resumeManager'),headerBg:getComputedStyle(document.querySelector('.topbar')).backgroundColor}});assert.equal(home.headerBg,'rgba(0, 0, 0, 0)');if(width>=1440){assert.ok(Math.abs(home.goal.top-home.follow.top)<=1);assert.ok(Math.abs(home.goal.bottom-home.follow.bottom)<=1);assert.ok(Math.abs(home.flow.top-home.resources.top)<=1);assert.ok(Math.abs(home.flow.bottom-home.resources.bottom)<=1);assert.ok(home.resume.top<730,'resume section pushed too far down: '+home.resume.top);}const art=await page.evaluate(()=>{const art=document.querySelector('.goal-art');if(getComputedStyle(art).display==='none')return null;const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom}};return {card:rect(document.querySelector('#careerGoal')),art:rect(art),core:rect(art.querySelector('.cloud-core')),parts:[...art.querySelectorAll('.hero-orbit,.orbit,.orbit-label,.orbit-dot,.cloud-core')].map(rect)}});if(art){assert.ok(Math.abs((art.core.top+art.core.bottom)/2-(art.card.top+art.card.bottom)/2)<=2,'brand core is off-center');for(const part of art.parts){assert.ok(part.top>=art.card.top+8&&part.bottom<=art.card.bottom-8&&part.left>=art.card.left+8&&part.right<=art.card.right-8,'brand element clipped '+JSON.stringify(part));}}}
   if(route==='applications'){assert.equal(await page.locator('.application-counts').count(),1);assert.equal(await page.locator('.app-records').count(),1);assert.equal(await page.locator('.app-agenda').count(),1);assert.equal(await page.locator('.application-empty').count(),0);}
   if(route==='assistant'){assert.equal(await page.locator('#taskForm').count(),1);assert.equal(await page.locator('.assistant-result').count(),0);}
   if(route==='jobs'){assert.equal(await page.locator('.jobs-empty').count(),1);assert.equal(await page.locator('#jobDetail').count(),0);assert.equal(await page.locator('.jobs-workspace .pagination').count(),0);assert.equal(await page.locator('.job-filters').getAttribute('open'),null);}
   if(width===1440||width===390)await page.screenshot({path:'visual-qa/'+width+'-'+route+'.png',fullPage:true});
   console.log('PASS',width,route,JSON.stringify({header:layout.header,main:layout.main}));
  }
  await page.evaluate(()=>location.hash='assistant');await page.locator('#taskForm').waitFor();await page.locator('#taskForm textarea').fill('整理职业经历和证据');await page.locator('#taskForm button[type=submit]').click();await page.locator('.assistant-result').waitFor();assert.equal(await page.locator('#taskForm').count(),0);await page.locator('.topbar [data-action=task-new]').click();await page.locator('#taskForm').waitFor();assert.equal(await page.locator('.assistant-result').count(),0);await page.evaluate(()=>location.hash='home');await page.locator('#careerGoal').waitFor();await page.evaluate(()=>location.hash='assistant');await page.locator('#taskForm').waitFor();assert.equal(await page.locator('.assistant-result').count(),0);
  await page.evaluate(()=>location.hash='applications');await page.locator('.app-records').waitFor();await page.locator('.topbar [data-action=app-create]').click();await page.locator('#applicationCreateForm [name=company]').fill('QA Company');await page.locator('#applicationCreateForm [name=title]').fill('QA Engineer');await page.locator('#applicationCreateForm button[type=submit]').click();await page.locator('.application-row').waitFor();assert.equal(await page.locator('.application-row').count(),1);
  await page.evaluate(()=>location.hash='jobs');await page.locator('.jobs-empty').waitFor();await page.locator('[data-action="demo-start"]').click();await page.locator('.jobs-split .job-card').first().waitFor();
  assert.ok(await page.locator('#jobDetail').isVisible());
  const split=await page.evaluate(()=>{const l=document.querySelector('.jobs-split .job-list').getBoundingClientRect(),d=document.querySelector('#jobDetail').getBoundingClientRect();return {l:{right:l.right,top:l.top,bottom:l.bottom},d:{left:d.left,top:d.top}}});
  if(width>1100){assert.ok(Math.abs(split.l.right-split.d.left)<=1);assert.ok(Math.abs(split.l.top-split.d.top)<=1);}
  if(width===1440||width===390)await page.screenshot({path:'visual-qa/'+width+'-jobs-populated.png',fullPage:true});
  if(width<=780){await page.locator('#menu').click();assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'true');await page.locator('#navDismiss').click({position:{x:width-8,y:880}});assert.equal(await page.locator('#menu').getAttribute('aria-expanded'),'false');}
  assert.deepEqual(errors,[]);await context.close();
 }
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
 await page.goto(url);await page.locator('.coach-dialog[open]').waitFor();
 assert.equal(await page.locator('.coach-dialog').evaluate(el=>getComputedStyle(el,'::backdrop').backdropFilter),'none');
 await page.screenshot({path:'visual-qa/coach.png'});await page.locator('#coachSkip').click();await page.locator('.coach-dialog[open]').waitFor({state:'hidden'});await page.locator('#guideToggle').click();await page.locator('.coach-dialog[open]').waitFor();for(let n=0;n<5;n++)await page.locator('#coachNext').click();await page.locator('.coach-dialog[open]').waitFor({state:'hidden'});await page.close();
 console.log('PASS all 42 page/viewport checks, populated job list and coach');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
