import test from 'node:test';
import assert from 'node:assert/strict';
import {inferIntent,classifyTask} from '../js/workbench/tiny-intent.mjs';
import {planTask} from '../js/workbench/workspace.mjs';
test('recognizes paraphrased resume intent without a literal resume keyword',()=>{assert.equal(inferIntent('帮我修改个人履历').kind,'resume');assert.equal(planTask('帮我修改个人履历').planner,'tiny-intent');assert.deepEqual(planTask('帮我修改个人履历').steps.map(s=>s.kind),['memory','resume'])});
test('recognizes technical Q&A as interview preparation',()=>{assert.equal(inferIntent('模拟技术问答').kind,'interview')});
test('rejects unrelated and insufficient input',()=>{assert.equal(inferIntent('天气怎么样'),null);assert.equal(inferIntent('好'),null);assert.throws(()=>planTask('天气怎么样'))});
test('keeps explicit compound task routing and confirmation',()=>{assert.deepEqual(classifyTask('找岗位并制作简历，然后准备面试').kinds,['memory','jobs','resume','interview']);assert.equal(planTask('找岗位并制作简历').steps.every(x=>x.status==='pending'),true)});
