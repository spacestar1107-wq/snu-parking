import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eligibleTypes,parkingCandidates,routeLink} from './trip-core.mjs';
const point={latitude:37.46,longitude:126.95,status:'user_placed'};
const zone=(id,changes={})=>({id,name:id,capacity:20,general:10,compact:4,accessible:2,charging:4,position:point,...changes});
test('겹치는 차량 조건과 충전 필요 여부를 따로 처리한다',()=>{
  assert.deepEqual(eligibleTypes(),['general']);
  assert.deepEqual(eligibleTypes({fuel:'electric',compact:true,accessible:true}),['general','compact','accessible']);
  assert.deepEqual(eligibleTypes({fuel:'hybrid'}),['general','compact']);
  assert.deepEqual(eligibleTypes({fuel:'electric',charging:true}),['charging']);
  assert.deepEqual(eligibleTypes({fuel:'ordinary',charging:true}),[]);
});
test('실제 보행거리로 위장하지 않고 좌표의 직선거리로 정렬한다',()=>{
  const rows=[zone('far',{position:{...point,latitude:37.465}}),zone('near')];
  const candidates=parkingCandidates(rows,point);
  assert.deepEqual(candidates.map(c=>c.id),['near','far']);assert.equal(candidates[0].distance,0);assert(candidates[1].distance>500);
  assert.deepEqual(parkingCandidates(rows,null),[]);
});
test('빈자리 미확인과 모의 만차를 구분하고 모든 관련 유형을 합친다',()=>{
  const rows=[zone('a'),zone('b'),zone('c')];
  const sim={a:{general:0},b:{general:2},c:{general:999}};
  assert.deepEqual(parkingCandidates(rows,point,{},sim).map(c=>c.id),['b','c']);
  assert.deepEqual(parkingCandidates(rows,point,{},sim,true).map(c=>c.id),['b']);
  const [partial]=parkingCandidates([zone('a')],point,{compact:true},sim);
  assert(partial.hasUnknown);assert.equal(partial.simulatedFree,0);
  assert.deepEqual(parkingCandidates([zone('a')],point,{compact:true},{a:{general:0,compact:0}}),[]);
});
test('유형이 없는 구역, 좌표 미확인, 잘못된 위치 상태를 제외한다',()=>{
  const rows=[zone('a',{charging:0}),zone('b',{position:null}),zone('c',{position:{...point,status:'unassigned'}})];
  assert.deepEqual(parkingCandidates(rows,point,{fuel:'electric',charging:true}),[]);
});
test('자동차와 도보 URL은 이름을 인코딩하고 출발지·도착지 순서를 유지한다',()=>{
  const a={...point,name:'출발 / 정문'},b={...point,latitude:37.461,name:'주차 #1'};
  const car=routeLink(a,b,'car'),walk=routeLink(b,a,'walk');
  assert(car.startsWith('https://map.kakao.com/link/by/car/'));
  assert(car.includes(encodeURIComponent(a.name)+',37.46,126.95/'+encodeURIComponent(b.name)+',37.461,126.95'));
  assert(walk.includes('/walk/'+encodeURIComponent(b.name)));
  assert.throws(()=>routeLink(a,b,'bus'));assert.throws(()=>routeLink(null,b,'car'));
});
