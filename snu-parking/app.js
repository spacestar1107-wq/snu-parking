import {publishParkingMapRows,publishPlannerRows} from './parking-map-state.mjs?v=20261209-space1';
import {effectiveParkingPosition} from './parking-location-core.mjs?v=20261209-space1';
import {createOccupancyStore,parkingTypes} from './occupancy.mjs?v=20261209-space1';
import {occupancyEndpoint,occupancyPollIntervalMs} from './parking-config.js?v=20261209-space1';
const $=id=>document.getElementById(id),labels={general:'일반',accessible:'장애인 전용',compact:'경차·하이브리드',charging:'전기차 충전'};
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
let zones=[],positions={},overrides={},occupancy,activeId;
try{overrides=JSON.parse(localStorage.getItem('snu-parking-positions-v1')||'{}');}catch{}
function allRows(){return zones.map(zone=>({...zone,position:effectiveParkingPosition(zone.id,positions,overrides),occupancy:occupancy.get(zone.id)}));}
function counts(zone){return `빈자리 ${zone.occupancy.available}면 · 사용 중 ${zone.occupancy.used}면 · 전체 ${zone.capacity}면`;}
function updateDetail(){
  const zone=allRows().find(z=>z.id===activeId);if(!zone)return;
  $('detailTitle').textContent=zone.name;$('detailAvailability').textContent=counts(zone);
  $('breakdown').replaceChildren();
  for(const type of parkingTypes){if(!zone[type])continue;const used=zone.occupancy.occupied[type],item=node('div',labels[type]);item.append(node('strong',`빈자리 ${zone[type]-used} / ${zone[type]}면`));$('breakdown').append(item);}
}
function openDetail(id){activeId=id;updateDetail();if(!$('detail').open)$('detail').showModal();}
function render(){
  const rows=allRows(),query=$('search').value.trim().toLowerCase();
  publishParkingMapRows(rows);publishPlannerRows(rows);
  const visible=rows.filter(z=>z.capacity>0&&(!query||z.name.toLowerCase().includes(query)));
  $('count').textContent=`${visible.length}개 주차 구역`;$('cards').replaceChildren();$('empty').hidden=visible.length>0;
  for(const zone of visible){
    const card=node('article',undefined,'card'),button=node('button','자세히 보기');button.type='button';button.onclick=()=>openDetail(zone.id);
    card.append(node('h3',zone.name),node('p',counts(zone),'parking-availability'),button);$('cards').append(card);
  }
  const state=occupancy.meta();$('occupancyStatus').textContent=state.status==='connected'?'주차 현황 갱신: '+new Date(state.updatedAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}):state.status==='unavailable'?(state.updatedAt?'최근 확인한 주차 현황을 표시하고 있어요.':'현황을 불러오지 못해 초기값을 표시하고 있어요.'):'현재는 모든 주차면이 비어 있다고 가정한 예시 현황이에요.';
  if($('detail').open)updateDetail();
}
$('close').onclick=()=>$('detail').close();$('search').addEventListener('input',render);
window.addEventListener('parking-zone-open',event=>{if(zones.some(z=>z.id===event.detail?.id))openDetail(event.detail.id);});
try{
  const [zoneResponse,positionResponse]=await Promise.all([fetch('./data/parking.json',{cache:'no-store'}),fetch('./data/parking-positions.json',{cache:'no-store'})]);
  if(!zoneResponse.ok||!positionResponse.ok)throw new Error('Parking unavailable');
  zones=await zoneResponse.json();const data=await positionResponse.json();positions=Object.fromEntries(data.items.map(p=>[p.zoneId,p]));
  occupancy=createOccupancyStore(zones,{endpoint:occupancyEndpoint,pollIntervalMs:occupancyPollIntervalMs});occupancy.subscribe(render);occupancy.start();
  window.addEventListener('pagehide',()=>occupancy.stop());window.addEventListener('pageshow',()=>occupancy.start());
}catch{$('error').hidden=false;$('error').textContent='주차 정보를 불러오지 못했어요. 잠시 후 새로고침해 주세요.';}
