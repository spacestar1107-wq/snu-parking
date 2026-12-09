import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gatePlace} from './gate-core.mjs';
import {createOriginPicker} from './origin-picker.js';
function controls(){const entries=new Map();return {getElementById(id){if(!entries.has(id)){const e=new EventTarget();e.value=id==='entrance'?'front':'';entries.set(id,e);}return entries.get(id);}};}
const place=(name,id='1')=>({id,place_name:name,y:'37.466',x:'126.95'});
test('정문·후문의 출입구만 선택하며 주변 시설과 다른 문을 제외한다',()=>{
  assert.equal(gatePlace('front',[place('서울대학교 정문 버스정류장'),place('서울대학교 후문')]),null);
  const selected=gatePlace('front',[place('서울대학교 정문'),place('서울대학교 정문 요금정산소','2')]);assert.equal(selected.placeId,'2');assert.equal(selected.barrierSurveyed,false);
  assert.equal(gatePlace('inside',[place('서울대학교')]),null);
});
test('정문에서 후문으로 바꾸면 차량 경로 출발점만 바뀌며 늦은 정문 응답을 무시한다',async()=>{
  const doc=controls(),pending=[];
  const maps={services:{Status:{OK:'OK'},Places:class{keywordSearch(query,callback){pending.push({query,callback});}}}};
  const events=[];const origin=createOriginPicker({documentObject:doc,onChange:p=>events.push(p),loadSDK:async()=>maps,timeoutMs:1000});
  await new Promise(setImmediate);
  doc.getElementById('entrance').value='back';doc.getElementById('entrance').dispatchEvent(new Event('change'));await new Promise(setImmediate);
  pending[1].callback([place('서울대학교 후문')],'OK');await new Promise(setImmediate);
  pending[0].callback([place('서울대학교 정문')],'OK');await origin.ready;
  assert.equal(origin.get().gateId,'back');assert.equal(events.at(-1).gateId,'back');
});
