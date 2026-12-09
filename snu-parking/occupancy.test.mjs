import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOccupancyStore,occupancySnapshot} from './occupancy.mjs';
import {parkingCandidates,shortestCandidates} from './trip-core.mjs';
const a={id:'a',name:'a',capacity:3,general:2,accessible:1,compact:0,charging:0,position:{status:'user_placed',latitude:37.46,longitude:126.95}},b={...a,id:'b',name:'b',position:{...a.position,latitude:37.461}};
const payload=(general=0,date='2026-12-09T02:00:00Z')=>({updatedAt:date,zones:[{id:'a',occupied:{general,accessible:0,compact:0,charging:0}},{id:'b',occupied:{general:0,accessible:0,compact:0,charging:0}}]});
test('현재 초기 상태는 모든 면이 비어 있으며 브라우저 모의 설정을 읽지 않는다',()=>{
  const store=createOccupancyStore([a,b]);assert.equal(store.get('a').used,0);assert.equal(store.get('a').available,3);assert.equal(store.meta().status,'initial');
});
test('서버 점유 변경을 반영하면 만차인 최근접 구역을 추천에서 제외한다',async()=>{
  let current=payload(2);const store=createOccupancyStore([a,b],{endpoint:'https://example.test/occupancy',fetcher:async()=>({ok:true,json:async()=>current})});
  await store.refresh();const rows=[a,b].map(z=>({...z,occupancy:store.get(z.id)}));assert.equal(store.get('a').available,1);assert.deepEqual(shortestCandidates(parkingCandidates(rows,a.position)).map(r=>r.id),['b']);
  current=payload(0,'2026-12-09T02:01:00Z');await store.refresh();assert.equal(store.get('a').used,0);
});
test('불완전하거나 범위를 벗어난 현황과 오래된 응답이 기존 현황을 덮어쓰지 않는다',async()=>{
  assert.throws(()=>occupancySnapshot([a,b],{...payload(),zones:payload().zones.slice(0,1)}));assert.throws(()=>occupancySnapshot([a,b],payload(99)));
  let current=payload(1);const store=createOccupancyStore([a,b],{endpoint:'x',fetcher:async()=>({ok:true,json:async()=>current})});await store.refresh();
  current=payload(0,'2026-12-09T01:00:00Z');assert.equal(await store.refresh(),false);assert.equal(store.get('a').used,1);
  current=payload(99,'2026-12-09T03:00:00Z');assert.equal(await store.refresh(),false);assert.equal(store.get('a').used,1);assert.equal(store.meta().status,'unavailable');
});
test('동시에 현황을 요청해도 요청을 중복 실행하지 않는다',async()=>{
  let resolve,calls=0;const pending=new Promise(r=>resolve=r);const store=createOccupancyStore([a,b],{endpoint:'x',fetcher:()=>{calls++;return pending;}});
  const first=store.refresh(),second=store.refresh();await Promise.resolve();assert.equal(calls,1);resolve({ok:true,json:async()=>payload()});await Promise.all([first,second]);assert.equal(store.meta().status,'connected');
});
