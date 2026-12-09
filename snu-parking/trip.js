import {buildWalkingGraph,createWalkingRouter,rankByWalking} from './walking-core.mjs?v=20261209-share1';
import {createWalkingData} from './walking-data.js?v=20261209-share1';
import {subscribePlannerRows} from './parking-map-state.mjs?v=20261209-share1';
import {parkingCandidates,routeLink} from './trip-core.mjs?v=20261209-share1';
import {parkingPositionLabel} from './parking-location-core.mjs?v=20261209-share1';
import {createOriginPicker} from './origin-picker.js?v=20261209-share1';
const $=id=>document.getElementById(id),labels={general:'일반',compact:'경차·하이브리드',accessible:'장애인 전용',charging:'전기차 충전'};
let rows=[],destination=null,submitted=false,shown=6,osm=null,walkingGraph=null,graphAvoidSteps=null;
const origin=createOriginPicker({onChange:()=>{if(submitted)render();}});
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function profile(){return {fuel:$('vehicleFuel').value,compact:$('vehicleCompact').checked,accessible:$('vehicleAccessible').checked,charging:$('vehicleCharging').checked};}
function simulation(){try{return JSON.parse(localStorage.getItem('snu-parking-simulation-v1')||'{}')||{};}catch{return {};}}
function render(){
  const host=$('tripCards');host.replaceChildren();$('tripResults').hidden=false;
  if(!destination){window.dispatchEvent(new CustomEvent('parking-candidates',{detail:[]}));$('tripStatus').textContent='목적지 건물을 먼저 선택해 주세요.';$('tripMore').hidden=true;return;}
  let candidates=parkingCandidates(rows,destination,profile(),simulation(),$('onlySimulatedFree').checked);
  const useWalking=$('parkingSort').value==='walking'&&osm;
  const isMoreadore=osm?.schema==='snu-moreadore-graph-v1';
  let unresolved=[];
  window.dispatchEvent(new CustomEvent('walking-route-selected',{detail:null}));
  if(useWalking){
    try{
      const avoidSteps=$('avoidSteps').checked;
      if(!walkingGraph||graphAvoidSteps!==avoidSteps){walkingGraph=buildWalkingGraph(osm,{avoidSteps});graphAvoidSteps=avoidSteps;}
      const ranked=rankByWalking(candidates,createWalkingRouter(walkingGraph,destination));candidates=ranked.routed;unresolved=ranked.unresolved;
    }catch{unresolved=candidates;candidates=[];}
  }
  $('walkingUnresolved').hidden=!unresolved.length;$('walkingUnresolvedList').replaceChildren();
  $('walkingUnresolvedCount').textContent=`경로 연결을 확인하지 못한 구역 ${unresolved.length}곳`;
  for(const zone of unresolved){const li=node('li'),link=node('a',zone.name+' · 카카오맵 도보 길찾기 ↗');link.href=routeLink({...zone.position,name:zone.name},destination,'walk');link.target='_blank';link.rel='noopener noreferrer';li.append(link);$('walkingUnresolvedList').append(li);}

  window.dispatchEvent(new CustomEvent('parking-candidates',{detail:candidates}));
  $('tripStatus').textContent=candidates.length?`${destination.name} 주변 후보 ${candidates.length}곳 · ${useWalking?(isMoreadore?'제공 그래프 연결거리 순 · 실험용':'보행로 기반 추정거리 순'):'직선거리 순'} · ${Math.min(shown,candidates.length)}곳 표시`:(unresolved.length?'보행로 경로를 계산할 수 있는 후보가 없어요. 아래 미연결 구역을 확인하거나 직선거리 순으로 바꿔 주세요.':'조건에 맞는 주차 구역이 없어요. 차량 조건이나 모의 빈자리 필터를 바꿔 주세요.');
  $('tripMore').hidden=candidates.length<=shown;
  for(const [index,zone] of candidates.slice(0,shown).entries()){
    const card=node('article',undefined,'trip-card'),top=node('div',undefined,'trip-card-heading');
    top.append(node('span',String(index+1).padStart(2,'0'),'trip-rank'),node('h3',zone.name));
    card.append(top,node('p',zone.walking?`${isMoreadore?'연결망 추정':'보행로 기반 추정'} 약 ${Math.round(zone.walking.distance)}m`:`목적지까지 직선 약 ${Math.round(zone.distance)}m`,'trip-distance'));
    if(zone.walking)card.append(node('p',`${isMoreadore?'연결망':'보행로'} ${Math.round(zone.walking.networkMeters)}m + 접속 구간 직선 추정 ${Math.round(zone.walking.connectorMeters)}m${isMoreadore?' · 통행·계단 속성 미확인':(zone.walking.hasSteps?' · 계단 포함':'')}`,'walking-breakdown'));
    const specs=node('div',undefined,'trip-specs');for(const space of zone.spaces)specs.append(node('span',`${labels[space.type]} ${space.capacity}면`));card.append(specs);
    card.append(node('p',zone.simulatedFree===null?'빈자리 미확인':`모의 빈자리 ${zone.simulatedFree}면${zone.hasUnknown?' · 일부 유형 미설정':''} · 실제 정보 아님`,'trip-vacancy'));
    card.append(node('p',parkingPositionLabel(zone.position),'location-line'));
    const actions=node('div',undefined,'trip-actions'),parking={...zone.position,name:zone.name};
    function route(text,from,to,mode){const a=node('a',text);a.href=routeLink(from,to,mode);a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label',zone.name+' '+text+' · 카카오맵 새 창');actions.append(a);}
    if(origin.get())route('① 출발지 → 주차 · 자동차 ↗',origin.get(),parking,'car');
    else {const button=node('button','출발 위치를 먼저 선택해 주세요');button.type='button';button.onclick=()=>{$('chooseOrigin').focus();$('originControls').scrollIntoView({behavior:'smooth',block:'center'});};actions.append(button);}
    route('② 주차 → 목적지 · 도보 ↗',parking,destination,'walk');
    if(zone.walking){const preview=node('button',isMoreadore?'앱 지도에서 연결 경로 보기':'앱 지도에서 보행 경로 보기');preview.type='button';preview.onclick=()=>{window.dispatchEvent(new CustomEvent('walking-route-selected',{detail:{route:zone.walking,name:zone.name,sourceKind:isMoreadore?'moreadore':'osm'}}));$('destinationMap').scrollIntoView({behavior:'smooth',block:'center'});};actions.append(preview);}
    const details=node('button','주차 구역 상세');details.type='button';details.onclick=()=>window.dispatchEvent(new CustomEvent('parking-zone-open',{detail:{id:zone.id}}));actions.append(details);card.append(actions);host.append(card);
  }
}
subscribePlannerRows(value=>{rows=value;if(submitted)render();});
window.addEventListener('destination-selected',event=>{destination=event.detail;if(submitted){shown=6;render();}});
window.addEventListener('parking-simulation-changed',()=>{if(submitted)render();});
$('findParking').onclick=()=>{submitted=true;shown=6;render();if(destination)$('tripResults').scrollIntoView({behavior:'smooth',block:'start'});else $('destinationSelect').focus();};
$('tripMore').onclick=()=>{shown+=6;render();};
for(const id of ['vehicleFuel','vehicleCompact','vehicleAccessible','vehicleCharging','onlySimulatedFree','parkingSort','avoidSteps'])$(id).addEventListener('change',()=>{
  if(id==='vehicleFuel'){$('vehicleCharging').disabled=$('vehicleFuel').value!=='electric';if($('vehicleCharging').disabled)$('vehicleCharging').checked=false;}
  shown=6;if(submitted)render();
});
$('entrance').addEventListener('change',()=>{$('entranceHint').textContent=$('entrance').value==='inside'?'캠퍼스 안의 현재 위치를 출발점으로 선택해 주세요.':'선택한 진입문 주변의 실제 출발점을 현재 위치 또는 지도에서 지정해 주세요.';});

createWalkingData({onChange:data=>{
  osm=data;walkingGraph=null;
  const isMoreadore=data.schema==='snu-moreadore-graph-v1';
  $('avoidSteps').disabled=isMoreadore;if(isMoreadore)$('avoidSteps').checked=false;
  $('walkingSortOption').textContent=isMoreadore?'제공 그래프 연결거리 순 · 실험용':'보행로 기반 추정거리 순';
  $('walkingSourceCredit').textContent=isMoreadore?'연결망 자료: More Adore Campus Map · 통행·계단 속성 코드는 미확인입니다.':'보행로 자료: © OpenStreetMap contributors · ODbL';
  $('walkingSourceCredit').href=isMoreadore?'https://map.moreadorecampus.com/':'https://www.openstreetmap.org/copyright';
  $('walkingSortOption').disabled=false;$('parkingSort').value='walking';
  $('walkingMethodNote').textContent=isMoreadore?'제공 그래프의 연결거리로만 비교하는 실험 기능이에요. 통행 제한·계단 코드가 미확인이므로 보행 가능·무장애 경로를 보장하지 않아요. 양 끝 접속 구간(각 최대 60m)은 직선 추정입니다.':'보행로 기반 추정거리로 비교해요. 주차점·건물 대표점과 보행로 사이의 접속 구간(각 최대 60m)은 직선 추정이며 통행 가능 여부가 미확인입니다. 실제 최단 보행거리나 빈자리를 보장하지 않아요.';
  if(submitted){shown=6;render();}
}});
