import test from 'node:test';
import assert from 'node:assert/strict';
import {sunday,shiftDate,assign,toggleLock,validateCalendar,serializeCalendar,choices,refKey} from '../v05/js/calendar-view.js';
const today='2026-12-06',a={source:'home',id:'a',title:'Soupe'},b={source:'cookidoo',kind:'official',id:'r1',title:'Poulet'},c={source:'cooklang',id:'hash',title:'Tacos'};
test('Sunday calendar, dates across month and horizon',()=>{assert.equal(sunday('2026-12-08'),today);assert.equal(shiftDate(today,29),'2027-01-04');assert.throws(()=>assign(new Map(),'2026-12-05',a,today));assert.throws(()=>assign(new Map(),'2027-01-05',a,today));assert.doesNotThrow(()=>assign(new Map(),'2027-01-05',a,today,90));});
test('three source identities, lock and persistent roundtrip',()=>{let m=assign(new Map(),today,a,today);m=assign(m,'2026-12-07',b,today);m=assign(m,'2026-12-08',c,today);m=toggleLock(m,today,today);assert.throws(()=>assign(m,today,b,today));assert.deepEqual(validateCalendar(serializeCalendar(m)),m);assert.notEqual(refKey(a),refKey(b));});
test('suggestions prioritize unused references',()=>{const m=assign(new Map(),today,a,today);assert.deepEqual(choices([a,b,c],m,'2026-12-07').map(refKey),[b,c,a].map(refKey));});
test('reject malformed saved data',()=>{assert.throws(()=>validateCalendar({version:1,days:[{date:'2026-02-30',recipe:a,locked:false}]}));assert.throws(()=>validateCalendar({version:1,days:[{date:today,recipe:null,locked:true}]}));});
