import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parkingGroupsForMap} from './parking-map-core.mjs';
import {publishParkingMapRows,subscribeParkingMapRows} from './parking-map-state.mjs';
import {createParkingOverlayLayer} from './parking-overlays.mjs';
import {createKakaoMapView} from './kakao-map.mjs';
const zones=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8'));
const points=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8')).items;
const positions=new Map(points.map(p=>[p.zoneId,p]));
const rows=zones.map(z=>({...z,position:positions.get(z.id)}));
const documentObject={createElement(){return {attrs:{},setAttribute(k,v){this.attrs[k]=v;}};}};
function fakeSDK(){
  const overlays=[],markers=[],maps=[];
  const sdk={
    LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng;}},
    CustomOverlay:class{constructor(options){this.options=options;this.history=[];overlays.push(this);}setMap(map){this.history.push(map);}},
    Map:class{constructor(){maps.push(this);}relayout(){}setLevel(){}setCenter(){}},
    Marker:class{constructor(){this.history=[];markers.push(this);}setPosition(){}setTitle(){}setMap(map){this.history.push(map);}},
    event:{preventMap(){}}
  };
  return {sdk,overlays,markers,maps};
}
test('주차면이 있는 143개 구역을 누락과 중복 없이 지도 표시용으로 묶는다',()=>{
  const grouped=parkingGroupsForMap(rows),represented=grouped.flatMap(g=>g.zones);
  assert.equal(represented.length,143);assert.equal(new Set(represented.map(z=>z.id)).size,143);
  assert(represented.every(z=>z.capacity>0));assert(grouped.length<143);
  for(const group of grouped)assert.equal(group.containsProxy,group.zones.some(z=>z.position.status==='building_proxy'));
});
test('같거나 가까운 좌표의 구역은 표시만 묶고 이름, 좌표, 주차면 수는 유지한다',()=>{
  const first=rows.find(z=>z.id==='PK002'),second=rows.find(z=>z.id==='PK003');
  const before=JSON.stringify([first,second]);const [group]=parkingGroupsForMap([first,second]);
  assert.equal(group.zones.length,2);assert.equal(group.containsProxy,true);
  assert.deepEqual(group.zones.map(z=>z.id),['PK002','PK003']);assert.equal(JSON.stringify([first,second]),before);
  assert.equal(parkingGroupsForMap([first,first]).flatMap(g=>g.zones).length,1);
});
test('목록 필터가 바뀌면 해당 구역만 표시하고 잘못된 상태와 좌표는 제외한다',()=>{
  const subset=rows.filter(r=>r.group==='나들문1');const groups=parkingGroupsForMap(subset);
  assert(groups.flatMap(g=>g.zones).every(r=>r.group==='나들문1'));
  const one=rows.find(r=>r.id==='PK002');
  assert.equal(parkingGroupsForMap([{...one,position:{...one.position,status:'unknown'}}]).length,0);
  assert.equal(parkingGroupsForMap([{...one,position:{...one.position,latitude:NaN}}]).length,0);
});
test('목록 상태는 구독 시작 시 전달되고 수정 내용을 지도 구독자에게 알린다',()=>{
  publishParkingMapRows([]);const seen=[];const stop=subscribeParkingMapRows(data=>seen.push(data));
  const filtered=rows.slice(0,3);publishParkingMapRows(filtered);assert.equal(seen.at(-1),filtered);
  stop();publishParkingMapRows([]);assert.equal(seen.length,2);
});
test('P 표시를 클릭하면 정확한 구역 묶음을 전달하고 새 표시 전에 이전 오버레이를 해제한다',()=>{
  const fake=fakeSDK(),map={},selected=[];const layer=createParkingOverlayLayer(map,fake.sdk,{documentObject,onSelectGroup:g=>selected.push(g)});
  const groups=parkingGroupsForMap(rows.filter(r=>['PK002','PK003'].includes(r.id)));
  layer.render(groups);assert.equal(fake.overlays.length,1);const original=fake.overlays[0];
  assert.equal(original.options.content.textContent,'P');assert.equal(original.options.content.className,'parking-map-pin');assert(!original.options.content.title.includes('임시'));
  original.options.content.onclick({stopPropagation(){}});assert.equal(selected[0],groups[0]);
  layer.render([]);assert.equal(original.history.at(-1),null);
});
test('SDK 로드 전 주차 목록을 받아도 목적지 선택 후 표시하며 초기화 시 모두 숨긴다',async()=>{
  const fake=fakeSDK();const view=createKakaoMapView({}, {loadSDK:async()=>fake.sdk,documentObject});
  const groups=parkingGroupsForMap(rows.slice(0,3));view.setParkingGroups(groups);
  assert.equal(fake.overlays.length,0);await view.show({name:'목적지',latitude:37.463,longitude:126.95});
  assert.equal(fake.overlays.length,groups.length);assert.equal(fake.markers.length,1);
  const original=[...fake.overlays];view.setParkingGroups([]);assert(original.every(o=>o.history.at(-1)===null));
  view.setParkingGroups(groups);view.clear();assert(fake.overlays.every(o=>o.history.at(-1)===null));
  assert.equal(fake.markers[0].history.at(-1),null);assert.equal(fake.maps.length,1);
});
