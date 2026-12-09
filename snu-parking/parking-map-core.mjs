import {validParkingPoint} from './parking-location-core.mjs?v=20261209-compact1';
function distance(a,b){
  const rad=Math.PI/180;
  const x=(a.longitude-b.longitude)*rad*Math.cos((a.latitude+b.latitude)*rad/2);
  const y=(a.latitude-b.latitude)*rad;
  return Math.hypot(x,y)*6371000;
}
export function parkingGroupsForMap(rows){
  const groups=[],seen=new Set();
  for(const zone of rows){
    if(seen.has(zone.id)||zone.capacity<=0||!['user_placed','building_proxy'].includes(zone.position?.status)||!validParkingPoint(zone.position))continue;
    seen.add(zone.id);
    const p=zone.position;
    let group=groups.find(g=>distance(g,p)<=12);
    if(!group){group={latitude:p.latitude,longitude:p.longitude,zones:[]};groups.push(group);}
    group.zones.push(zone);
  }
  return groups.map(group=>({...group,id:group.zones.map(z=>z.id).sort().join(':'),
    containsProxy:group.zones.some(z=>z.position.status==='building_proxy')}));
}
