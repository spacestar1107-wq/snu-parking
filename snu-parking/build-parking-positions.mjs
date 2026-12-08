import fs from 'node:fs/promises';
import {inferParkingPosition,validParkingPoint} from './parking-location-core.mjs';
const root=new URL('./data/',import.meta.url);
const zones=JSON.parse(await fs.readFile(new URL('parking.json',root),'utf8'));
const destinations=JSON.parse(await fs.readFile(new URL('destinations.json',root),'utf8')).items;
let saved={};
try{
  const existing=JSON.parse(await fs.readFile(new URL('parking-positions.json',root),'utf8'));
  saved=Object.fromEntries(existing.items.filter(p=>p.status==='user_placed'&&validParkingPoint(p)).map(p=>[p.zoneId,p]));
}catch(error){if(error.code!=='ENOENT')throw error;}
const items=zones.map(zone=>saved[zone.id]??inferParkingPosition(zone,destinations));
const counts=items.reduce((a,p)=>(a[p.status]=(a[p.status]??0)+1,a),{});
await fs.writeFile(new URL('parking-positions.json',root),JSON.stringify({schema:'snu-parking-positions-v1',
  note:'사용자가 지도에 지정한 위치는 유지. 나머지 중 건물 번호가 단일하고 명확한 구역만 건물 대표 좌표를 임시 사용하며, 그 외는 위치 미지정.',counts,items},null,2));
console.log(JSON.stringify(counts));
