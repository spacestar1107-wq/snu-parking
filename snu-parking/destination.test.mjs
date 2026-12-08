import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {filterDestinations,destinationLabel,destinationMapLinks} from './destination-core.mjs';
const data=JSON.parse(await readFile(new URL('./data/destinations.json',import.meta.url),'utf8'));
const items=data.items;
test('통합 데이터는 중복 ID 없이 출처와 좌표를 유지한다',()=>{
  assert.equal(data.count,items.length);assert.equal(items.length,223);
  assert.equal(new Set(items.map(r=>r.id)).size,items.length);
  for(const row of items){assert(Number.isFinite(row.latitude));assert(Number.isFinite(row.longitude));assert(row.name&&row.source);assert.equal(row.parkingLocationVerified,false);}
  assert.equal(data.officialMapNumbersWithCoordinates,194);assert.equal(data.completeCampusInventory,false);
});
test('조회된 27개 번호를 검색할 수 있고 부분 번호는 정확 일치보다 뒤에 온다',()=>{
  for(const n of ['8','15-1','32','42-1','69','71-1','72','73','126','127','153','312','314','901','902','903','904','905','906','918','920','921','922','923','924','925','926']){
    assert.equal(filterDestinations(items,n+'동')[0].buildingNumber,n);
  }
  assert.equal(filterDestinations(items,'101동')[0].name,'아시아연구소');
  assert.equal(filterDestinations(items,'없는 건물 zzz').length,0);
});
test('교수아파트 별칭과 919의 분동을 보존하고 미확인 번호를 만들지 않는다',()=>{
  const apt=filterDestinations(items,'122-A')[0];assert.equal(apt.buildingNumber,'A');assert.match(apt.name,/교수아파트/);
  const divided=filterDestinations(items,'919');assert.deepEqual(new Set(divided.map(r=>r.buildingNumber)),new Set(['919A','919B','919C','919D']));
  assert.equal(items.some(r=>r.buildingNumber==='919'),false);assert.equal(items.some(r=>r.buildingNumber==='500'),false);
  assert.equal(items.filter(r=>r.buildingNumber==='950').length,2);
});
test('지도 URL은 경도/위도 bbox와 위도/경도 marker를 구분한다',()=>{
  const r=items.find(r=>r.buildingNumber==='101');const links=destinationMapLinks(r);const embed=new URL(links.embed);
  assert.equal(embed.origin,'https://www.openstreetmap.org');assert.equal(embed.searchParams.get('marker'),`${r.latitude},${r.longitude}`);
  const bbox=embed.searchParams.get('bbox').split(',').map(Number);assert(bbox[0]<r.longitude&&r.longitude<bbox[2]);assert(bbox[1]<r.latitude&&r.latitude<bbox[3]);
  assert.equal(new URL(links.full).searchParams.get('mlat'),String(r.latitude));
  assert.throws(()=>destinationMapLinks({latitude:null,longitude:r.longitude}));
  assert.match(destinationLabel(r),/101동/);
});
