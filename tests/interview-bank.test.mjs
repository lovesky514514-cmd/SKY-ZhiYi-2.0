import test from 'node:test';
import assert from 'node:assert/strict';
import {drawQuestions} from '../js/workbench/interview-bank.mjs';
test('six general questions without any personal data, one per topic',()=>{const rows=drawQuestions([],()=>0);assert.equal(rows.length,6);assert.equal(new Set(rows.map(q=>q.category)).size,6);assert.equal(new Set(rows.map(q=>q.question)).size,6);assert.ok(rows.every(q=>q.hint&&q.question));});
test('reroll excludes every current question',()=>{const first=drawQuestions([],()=>0);const next=drawQuestions(first,()=>0);assert.ok(next.every(q=>!first.some(p=>p.question===q.question)));});
