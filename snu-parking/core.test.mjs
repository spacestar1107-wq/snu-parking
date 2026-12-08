import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {filterZones,simulatedVacancy,validVacancy} from './core.mjs';
const rows=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8'));
test('전체 158개 구역의 식별자와 수정 합계가 유효하다',()=>{assert.equal(rows.length,158);assert.equal(new Set(rows.map(r=>r.id)).size,158);assert.equal(rows.reduce((s,r)=>s+r.capacity,0),4539);for(const r of rows){assert.equal(r.capacity,r.general+r.accessible+r.compact+r.charging);assert.equal(r.lat,null);assert.equal(r.lng,null);}});
test('건물 검색, 빈 결과, 구역과 유형 필터를 조합한다',()=>{assert.equal(filterZones(rows,{query:'101동'}).length,2);assert.equal(filterZones(rows,{query:'없는건물xyz'}).length,0);const rs=filterZones(rows,{category:'순환도로',type:'accessible'});assert(rs.length>0);assert(rs.every(r=>r.category==='순환도로'&&r.accessible>0));assert(filterZones(rows,{group:'나들문1'}).every(r=>r.group==='나들문1'));});
test('0개 구역은 숨기거나 원문 전체 목록에 포함한다',()=>{assert.equal(filterZones(rows,{hideZero:false}).length,158);assert(filterZones(rows).length<158);assert(filterZones(rows).every(r=>r.capacity>0));});
test('미설정과 빈자리 0을 구분하고 범위를 검사한다',()=>{const r=rows.find(r=>r.id==='PK002');assert.equal(simulatedVacancy({},r,'general'),null);assert.equal(simulatedVacancy({PK002:{general:0}},r,'general'),0);assert.equal(simulatedVacancy({PK002:{general:51}},r,'general'),null);for(const s of ['', ' ', '-1','1.5','51','abc'])assert.equal(validVacancy(s,50),false);for(const s of ['0','1','50'])assert.equal(validVacancy(s,50),true);assert.equal(validVacancy('0',0),true);});
