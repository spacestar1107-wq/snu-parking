export function validParkingPoint(point) {
  return !!point && typeof point.latitude==='number' && typeof point.longitude==='number'
    && Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
    && point.latitude>=37.43 && point.latitude<=37.49 && point.longitude>=126.93 && point.longitude<=126.99;
}
export function inferParkingPosition(zone,destinations) {
  const numbers=[];
  for(const match of zone.name.matchAll(/(?<![0-9A-Za-z])(\d+(?:-\d+)?(?:\s*,\s*\d+(?:-\d+)?)*)\s*동/g)) {
    numbers.push(...match[1].split(/\s*,\s*/));
  }
  if(!numbers.length){const match=zone.name.match(/^(\d+(?:-\d+)?)\(/);if(match)numbers.push(match[1]);}
  const unique=[...new Set(numbers)];
  const isSegment=/→|사이|\s-\s|삼거리|연결도로/.test(zone.name);
  const building=unique.length===1&&!isSegment ? destinations.filter(r=>r.buildingNumber===unique[0]) : [];
  if(building.length===1 && validParkingPoint(building[0]))return {
    zoneId:zone.id,status:'building_proxy',latitude:building[0].latitude,longitude:building[0].longitude,
    sourceBuildingId:building[0].id,sourceBuildingNumber:unique[0],
    note:'건물 대표 좌표를 임시 사용. 실제 주차 구역 위치 미확인.'
  };
  return {zoneId:zone.id,status:'unassigned',latitude:null,longitude:null,
    sourceBuildingId:null,sourceBuildingNumber:null,note:'지도에서 대표 위치를 지정해야 합니다.'};
}
export function effectiveParkingPosition(zoneId,base,overrides) {
  const saved=overrides?.[zoneId];
  if(saved?.zoneId===zoneId && saved.status==='user_placed' && validParkingPoint(saved))return saved;
  return base[zoneId]??{zoneId,status:'unassigned',latitude:null,longitude:null};
}
export function parkingPositionLabel(point) {
  return point?.status==='user_placed'?'지도에서 지정한 위치':point?.status==='building_proxy'?'건물 기준 임시 위치':'위치 미지정';
}
export function createParkingExport(zones,base,overrides) {
  return {schema:'snu-parking-positions-v1',exportedAt:new Date().toISOString(),
    note:'주차 구역별 대표 지점입니다. building_proxy는 건물 좌표 대용이며 현장 확인된 주차 위치가 아닙니다.',
    items:zones.map(zone=>({...effectiveParkingPosition(zone.id,base,overrides),zoneName:zone.name}))};
}
