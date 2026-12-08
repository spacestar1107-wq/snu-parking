import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {inferParkingPosition,validParkingPoint,effectiveParkingPosition,parkingPositionLabel,createParkingExport} from './parking-location-core.mjs';
const zones=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8'));
const destinations=JSON.parse(await readFile(new URL('./data/destinations.json',import.meta.url),'utf8')).items;
const data=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8'));
const base=Object.fromEntries(data.items.map(p=>[p.zoneId,p]));

test('158개 구역을 빠짐없이 임시 위치 111개와 미지정 47개로 구분한다',()=>{
  assert.equal(data.items.length,158);assert.equal(new Set(data.items.map(p=>p.zoneId)).size,158);
  assert.deepEqual(data.counts,{unassigned:47,building_proxy:111});
  for(const zone of zones)assert.deepEqual(base[zone.id],inferParkingPosition(zone,destinations));
  for(const p of data.items)if(p.status==='building_proxy')assert(validParkingPoint(p));
  assert(zones.every(z=>z.lat===null&&z.lng===null));
});
test('지하 층은 같은 건물의 대표 위치를 쓰되 실제 주차 좌표로 표시하지 않는다',()=>{
  const a=inferParkingPosition({id:'A',name:'101동 지하1층'},destinations);
  const b=inferParkingPosition({id:'B',name:'101동 지하2층'},destinations);
  assert.equal(a.latitude,b.latitude);assert.equal(a.longitude,b.longitude);
  assert.equal(a.status,'building_proxy');assert.equal(parkingPositionLabel(a),'건물 기준 임시 위치');
});
test('복수 건물과 도로 구간을 임의 중간점 또는 단일 건물로 연결하지 않는다',()=>{
  for(const name of ['미대(50,51,52동) 노상','16동 - 83동 입구','131동 → 문서고 도로','73동+규장각 사이','G6 - 314동 연결도로','순환도로 양측 노상']){
    const p=inferParkingPosition({id:'x',name},destinations);assert.equal(p.status,'unassigned',name);assert.equal(p.latitude,null);
  }
});
test('하이픈 번호를 보존하고 59-1을 59로, 500을 501로 대체하지 않는다',()=>{
  assert.equal(inferParkingPosition({id:'x',name:'16-1동 노상'},destinations).sourceBuildingNumber,'16-1');
  assert.equal(inferParkingPosition({id:'x',name:'59-1(경영전문대학원) 지하1층'},destinations).status,'unassigned');
  assert.equal(inferParkingPosition({id:'x',name:'500동 지하1층'},destinations).status,'unassigned');
  assert.equal(inferParkingPosition({id:'x',name:'950동 앞'},destinations).status,'unassigned');
});
test('수동 저장점만 우선 사용하며 손상된 저장값은 기본 위치로 되돌린다',()=>{
  const id='PK002',point={zoneId:id,status:'user_placed',latitude:37.463,longitude:126.95};
  assert.equal(effectiveParkingPosition(id,base,{[id]:point}),point);
  for(const damaged of [{...point,zoneId:'PK003'},{...point,latitude:NaN},{...point,latitude:0},{...point,status:'building_proxy'}])
    assert.equal(effectiveParkingPosition(id,base,{[id]:damaged}),base[id]);
  assert.equal(parkingPositionLabel(point),'지도에서 지정한 위치');
});
test('내보내기에는 모든 구역과 위치의 출처 상태가 포함된다',()=>{
  const id='PK002',point={zoneId:id,status:'user_placed',latitude:37.463,longitude:126.95};
  const exported=createParkingExport(zones,base,{[id]:point});
  assert.equal(exported.items.length,158);assert.equal(exported.items.find(p=>p.zoneId===id).status,'user_placed');
  assert.equal(exported.items.find(p=>p.zoneId==='PK001').status,'unassigned');
  assert.equal(base[id].status,'building_proxy');assert(exported.items.every(p=>p.zoneName));
});
