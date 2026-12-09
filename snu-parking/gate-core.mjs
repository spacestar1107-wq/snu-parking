import {validParkingPoint} from './parking-location-core.mjs?v=20261209-compact1';
export const gates={
  front:{id:'front',name:'정문',label:'정문 차단기',queries:['서울대학교 정문 주차정산소','서울대학교 정문']},
  back:{id:'back',name:'후문',label:'후문 차단기 (낙성대·관악사 방향)',queries:['서울대학교 후문 주차정산소','서울대학교 후문']}
};
// A gate's map representative is used until a surveyed barrier point is supplied.
export function gatePlace(gateId,places){
  const gate=gates[gateId];if(!gate)return null;
  const candidates=places.filter(p=>{
    const name=(p.place_name||'').replace(/\s/g,'');
    return name.includes('서울대학교')&&name.includes(gate.name)&&!/(정류장|버스|농구|카페|편의점|주차장|대여소)/.test(name)&&validParkingPoint({latitude:Number(p.y),longitude:Number(p.x)});
  });
  const score=p=>(/(정산|요금|차단)/.test(p.place_name)?100:0)+(/(출입|출입구)/.test(p.place_name)?20:0)-(p.place_name?.length||0);
  candidates.sort((a,b)=>score(b)-score(a)||String(a.id).localeCompare(String(b.id)));
  if(!candidates.length)return null;
  const p=candidates[0];return {gateId,name:gate.label,latitude:Number(p.y),longitude:Number(p.x),placeName:p.place_name,placeId:String(p.id),source:'kakao-gate-representative',barrierSurveyed:false};
}
