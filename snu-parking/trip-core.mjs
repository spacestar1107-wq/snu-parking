import {validParkingPoint} from './parking-location-core.mjs?v=20261209-min1';
import {simulatedVacancy} from './core.mjs?v=20261209-min1';

export function eligibleTypes({fuel='ordinary',compact=false,accessible=false,charging=false}={}) {
  if(charging)return fuel==='electric'?['charging']:[];
  return ['general',...(compact||fuel==='hybrid'?['compact']:[]),...(accessible?['accessible']:[])];
}
export function straightDistance(a,b) {
  if(!validParkingPoint(a)||!validParkingPoint(b))throw new Error('관악캠퍼스 주변 위치를 선택해 주세요.');
  const rad=Math.PI/180,x=(a.longitude-b.longitude)*rad*Math.cos((a.latitude+b.latitude)*rad/2),y=(a.latitude-b.latitude)*rad;
  return Math.hypot(x,y)*6371000;
}
export function parkingCandidates(rows,destination,profile={},simulation={},onlySimulated=false) {
  if(!validParkingPoint(destination))return [];
  const types=eligibleTypes(profile);
  return rows.flatMap(zone=>{
    if(!validParkingPoint(zone.position)||!['user_placed','building_proxy'].includes(zone.position.status))return [];
    const spaces=types.filter(type=>zone[type]>0).map(type=>({type,capacity:zone[type],vacancy:simulatedVacancy(simulation,zone,type)}));
    if(!spaces.length)return [];
    const known=spaces.filter(s=>s.vacancy!==null),free=known.reduce((n,s)=>n+s.vacancy,0);
    if((known.length===spaces.length&&free===0)||(onlySimulated&&free===0))return [];
    return [{...zone,spaces,distance:straightDistance(zone.position,destination),simulatedFree:known.length?free:null,hasUnknown:known.length<spaces.length}];
  }).sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id));
}
export function routeLink(from,to,mode) {
  if(!['car','walk'].includes(mode))throw new Error('지원하지 않는 이동 수단');
  if(!validParkingPoint(from)||!validParkingPoint(to))throw new Error('출발지와 도착지를 확인해 주세요.');
  const part=point=>`${encodeURIComponent(point.name||'선택한 위치')},${point.latitude},${point.longitude}`;
  return `https://map.kakao.com/link/by/${mode}/${part(from)}/${part(to)}`;
}

// Micrometre tolerance handles floating-point noise, not rounded display distances.
export function shortestCandidates(candidates,{walking=false}={}){
  const value=row=>walking?row.walking?.distance:row.distance;
  const valid=candidates.filter(row=>Number.isFinite(value(row))&&value(row)>=0);
  if(!valid.length)return [];
  const minimum=Math.min(...valid.map(value));
  return valid.filter(row=>Math.abs(value(row)-minimum)<=1e-6);
}
