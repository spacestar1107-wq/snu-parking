import {buildWalkingGraph,createWalkingRouter,rankByWalking} from './walking-core.mjs?v=20261209-space1';
import {createWalkingData} from './walking-data.js?v=20261209-space1';
import {subscribePlannerRows} from './parking-map-state.mjs?v=20261209-space1';
import {parkingCandidates,routeLink,shortestCandidates} from './trip-core.mjs?v=20261209-space1';
import {createOriginPicker} from './origin-picker.js?v=20261209-space1';
const $=id=>document.getElementById(id),labels={general:'일반',compact:'경차·하이브리드',accessible:'장애인 전용',charging:'전기차 충전'};
let rows=[],destination=null,submitted=false,mapData=null,graph=null;
const origin=createOriginPicker({onChange:()=>{if(submitted)render();}});
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function profile(){return {fuel:$('vehicleFuel').value,compact:$('vehicleCompact').checked,accessible:$('vehicleAccessible').checked,charging:$('vehicleCharging').checked};}
function render(){
  const host=$('tripCards');host.replaceChildren();$('tripResults').hidden=false;
  window.dispatchEvent(new CustomEvent('walking-route-selected',{detail:null}));
  if(!destination){window.dispatchEvent(new CustomEvent('parking-candidates',{detail:[]}));$('tripStatus').textContent='목적지 건물을 먼저 선택해 주세요.';return;}
  let candidates=parkingCandidates(rows,destination,profile());
  if(mapData){try{if(!graph)graph=buildWalkingGraph(mapData);candidates=rankByWalking(candidates,createWalkingRouter(graph,destination)).routed;}catch{candidates=[];}}
  candidates=shortestCandidates(candidates,{walking:Boolean(mapData)});
  window.dispatchEvent(new CustomEvent('parking-candidates',{detail:candidates}));
  $('tripStatus').textContent=candidates.length?`${destination.name}에서 가장 가까운 주차 구역 ${candidates.length}곳${candidates.length>1?' · 같은 거리':''}`:'안내할 수 있는 주차 구역이 없어요. 목적지나 차량 조건을 바꿔 주세요.';
  for(const zone of candidates){
    const card=node('article',undefined,'trip-card'),top=node('div',undefined,'trip-card-heading');top.append(node('span','최단','trip-rank'),node('h3',zone.name));
    card.append(top,node('p',`목적지까지 ${mapData?'':'직선 '}약 ${Math.round(zone.walking?.distance??zone.distance)}m`,'trip-distance'));
    const availability=node('p',undefined,'parking-availability');availability.append(node('span','빈자리'),node('strong',zone.available+'면'),node('span','사용 중 '+zone.used+'면','used-count'));card.append(availability);
    const specs=node('div',undefined,'trip-specs');for(const space of zone.spaces)specs.append(node('span',`${labels[space.type]} 빈자리 ${space.available}면`));card.append(specs);
    const actions=node('div',undefined,'trip-actions'),parking={...zone.position,name:zone.name};
    function route(text,from,to,mode){const a=node('a',text);a.href=routeLink(from,to,mode);a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',zone.name+' '+text+' · 카카오맵 새 창');actions.append(a);}
    if(origin.get())route('카카오맵 자동차 경로 · '+origin.gate().name+' → 주차',origin.get(),parking,'car');
    else {const pending=node('span',origin.status()==='error'?'카카오맵 자동차 경로를 불러오지 못했어요. 진입문을 다시 선택해 주세요.':'카카오맵 자동차 경로를 준비하고 있어요.','route-pending');actions.append(pending);}
    route('카카오맵 도보 경로 · 주차 → 목적지',parking,destination,'walk');
    if(zone.walking){const button=node('button','지도에서 도보 경로 보기');button.type='button';button.onclick=()=>{window.dispatchEvent(new CustomEvent('walking-route-selected',{detail:{route:zone.walking,name:zone.name,sourceKind:mapData?.schema==='snu-moreadore-graph-v1'?'moreadore':'osm'}}));$('destinationMap').scrollIntoView({behavior:'smooth',block:'center'});};actions.append(button);}
    const details=node('button','주차 구역 상세');details.type='button';details.onclick=()=>window.dispatchEvent(new CustomEvent('parking-zone-open',{detail:{id:zone.id}}));actions.append(details);card.append(actions);host.append(card);
  }
}
subscribePlannerRows(value=>{rows=value;if(submitted)render();});
window.addEventListener('destination-selected',event=>{destination=event.detail;if(submitted)render();});
$('findParking').onclick=()=>{submitted=true;render();if(destination)$('tripResults').scrollIntoView({behavior:'smooth',block:'start'});else $('destinationSelect').focus();};
for(const id of ['vehicleFuel','vehicleCompact','vehicleAccessible','vehicleCharging'])$(id).addEventListener('change',()=>{if(id==='vehicleFuel'){$('vehicleCharging').disabled=$('vehicleFuel').value!=='electric';if($('vehicleCharging').disabled)$('vehicleCharging').checked=false;}if(submitted)render();});
createWalkingData({onChange:data=>{mapData=data;graph=null;if(submitted)render();},onStatus:status=>{$('routeStatus').textContent=status==='loading'?'경로를 준비하고 있어요.':status==='unavailable'?'현재는 직선거리로 안내하고 있어요.':'';}});
