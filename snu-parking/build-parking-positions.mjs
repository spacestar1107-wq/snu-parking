import fs from 'node:fs/promises';
import {inferParkingPosition} from './parking-location-core.mjs';
const root=new URL('./data/',import.meta.url);
const zones=JSON.parse(await fs.readFile(new URL('parking.json',root),'utf8'));
const destinations=JSON.parse(await fs.readFile(new URL('destinations.json',root),'utf8')).items;
const items=zones.map(zone=>inferParkingPosition(zone,destinations));
const counts=items.reduce((a,p)=>(a[p.status]=(a[p.status]??0)+1,a),{});
await fs.writeFile(new URL('parking-positions.json',root),JSON.stringify({schema:'snu-parking-positions-v1',
  note:'건물 번호가 하나로 특정되는 구역만 건물 대표 좌표를 임시 사용. 도로 구간, 여러 건물, 중복 번호, 미확보 번호는 위치 미지정.',counts,items},null,2));
console.log(JSON.stringify(counts));
