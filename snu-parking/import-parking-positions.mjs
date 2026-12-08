import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {validParkingPoint} from './parking-location-core.mjs';

export function mergeParkingPositionExport(zones,current,incoming) {
  if(incoming.schema!=='snu-parking-positions-v1'||!Array.isArray(incoming.items))throw new Error('위치 파일 형식이 올바르지 않습니다.');
  const zoneMap=new Map(zones.map(zone=>[zone.id,zone]));
  if(incoming.items.length!==zones.length)throw new Error('모든 주차 구역이 포함된 내보내기 파일이 필요합니다.');
  const ids=new Set();const placed=new Map();
  for(const point of incoming.items){
    const zone=zoneMap.get(point.zoneId);
    if(!zone||ids.has(point.zoneId))throw new Error('알 수 없거나 중복된 구역 ID가 있습니다.');
    ids.add(point.zoneId);
    if(point.zoneName!==zone.name)throw new Error('구역 이름이 현재 목록과 다릅니다: '+point.zoneId);
    if(!['user_placed','building_proxy','unassigned'].includes(point.status))throw new Error('알 수 없는 위치 상태입니다.');
    if(point.status!=='unassigned'&&!validParkingPoint(point))throw new Error('좌표 범위가 올바르지 않습니다: '+point.zoneId);
    if(point.status==='user_placed'){
      const {zoneName,...saved}=point;placed.set(point.zoneId,saved);
    }
  }
  const previous=new Map(current.items.map(point=>[point.zoneId,point]));
  const items=zones.map(zone=>placed.get(zone.id)??previous.get(zone.id));
  if(items.some(point=>!point))throw new Error('기존 위치 데이터에 구역이 누락되어 있습니다.');
  const counts=items.reduce((acc,point)=>(acc[point.status]=(acc[point.status]??0)+1,acc),{});
  return {...current,note:'건물 기준 임시 좌표와 사용자가 지도에 지정한 대표 지점을 함께 관리. 실제 주차 허용 여부와 현장 검증은 별도.',importedFromExportedAt:incoming.exportedAt??null,counts,items};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw new Error('사용법: node import-parking-positions.mjs <내보낸 JSON 경로>');
  const root=new URL('./data/',import.meta.url),file=new URL('parking-positions.json',root);
  const zones=JSON.parse(await fs.readFile(new URL('parking.json',root),'utf8'));
  const current=JSON.parse(await fs.readFile(file,'utf8'));
  const incoming=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
  const merged=mergeParkingPositionExport(zones,current,incoming);
  await fs.writeFile(file,JSON.stringify(merged,null,2));
  console.log(JSON.stringify(merged.counts));
}
