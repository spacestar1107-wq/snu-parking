import {filterDestinations,destinationLabel,destinationMapLinks} from './destination-core.mjs?v=20261209-share1';
import {createKakaoMapView} from './kakao-map.mjs?v=20261209-share1';
import {loadKakaoSDK} from './kakao-runtime.js?v=20261209-share1';
import {subscribeParkingMapRows} from './parking-map-state.mjs?v=20261209-share1';
import {parkingGroupsForMap} from './parking-map-core.mjs?v=20261209-share1';
import {parkingPositionLabel} from './parking-location-core.mjs?v=20261209-share1';
const $=id=>document.getElementById(id);
let items=[];
let selectionRevision=0;
let plannerRows=null;
function openParkingZone(id){window.dispatchEvent(new CustomEvent('parking-zone-open',{detail:{id}}));}
function showParkingGroup(group){
  if(group.zones.length===1){openParkingZone(group.zones[0].id);return;}
  const host=$('mapParkingChoices');host.replaceChildren();
  const heading=document.createElement('p');heading.textContent='가까이 모인 주차 구역 중 선택해 주세요.';host.append(heading);
  for(const zone of group.zones){
    const button=document.createElement('button');button.type='button';
    button.textContent=`${zone.name} · 전체 ${zone.capacity}면 · ${parkingPositionLabel(zone.position)}`;
    button.onclick=()=>openParkingZone(zone.id);host.append(button);
  }
  host.hidden=false;host.querySelector('button')?.focus();
}
const mapView=createKakaoMapView($('destinationMap'),{loadSDK:loadKakaoSDK,onSelectParkingGroup:showParkingGroup});
subscribeParkingMapRows(rows=>{
  const groups=parkingGroupsForMap(plannerRows??rows),count=groups.reduce((sum,g)=>sum+g.zones.length,0);
  mapView.setParkingGroups(groups);
  $('mapParkingCount').textContent=`현재 목록에서 주차 ${count}개 구역 표시 · 가까운 지점은 묶어서 표시`;
  $('mapParkingChoices').hidden=true;$('mapParkingChoices').replaceChildren();
});
window.addEventListener('parking-candidates',event=>{
  plannerRows=event.detail;
  const groups=parkingGroupsForMap(plannerRows);mapView.setParkingGroups(groups);
  $('mapParkingCount').textContent=`조건에 맞는 주차 후보 ${plannerRows.length}개 구역 표시 · 가까운 지점은 묶어서 표시`;
});
window.addEventListener('walking-route-selected',event=>{
  mapView.setWalkingRoute(event.detail?.route??null);
  $('walkingRouteLegend').hidden=!event.detail;
  const isMoreadore=event.detail?.sourceKind==='moreadore';
  $('routeSourceCredit').textContent=isMoreadore?'연결망 자료: More Adore Campus Map · 속성 미확인':'경로 자료 © OpenStreetMap contributors · ODbL';
  $('routeSourceCredit').href=isMoreadore?'https://map.moreadorecampus.com/':'https://www.openstreetmap.org/copyright';
  $('routeNetworkLabel').textContent=isMoreadore?'제공 그래프 연결 경로 · 통행·계단 속성 미확인':'보행로 자료에 따른 경로';
  $('walkingRouteTitle').textContent=event.detail?event.detail.name+' → '+$('destinationName').textContent:'';
});
window.addEventListener('resize',()=>mapView.resize());
function clearSelection(){
  selectionRevision++;mapView.clear();
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:null}));
  $('destinationSelect').value='';$('destinationDetail').hidden=true;
  $('destinationMapStatus').textContent='';$('destinationMapStatus').hidden=true;
  $('destinationMap').setAttribute('aria-label','선택한 목적지 지도');
  $('destinationMapLink').removeAttribute('href');
  $('mapParkingChoices').hidden=true;$('mapParkingChoices').replaceChildren();
}
function populate(){
  const result=filterDestinations(items,$('destinationSearch').value);
  const blank=document.createElement('option');blank.value='';blank.textContent=result.length?'목적지를 선택하세요':'검색 결과가 없어요';
  $('destinationSelect').replaceChildren(blank);
  for(const item of result){const option=document.createElement('option');option.value=item.id;option.textContent=destinationLabel(item);$('destinationSelect').append(option);}
  $('destinationSelect').disabled=result.length===0;
  $('destinationCount').textContent=`${result.length}개 목적지 · 건물 번호 또는 이름으로 선택`;
  clearSelection();
}
$('destinationSearch').addEventListener('input',populate);
$('destinationSelect').addEventListener('change',async()=>{
  const item=items.find(r=>r.id===$('destinationSelect').value);
  if(!item){clearSelection();return;}
  const revision=++selectionRevision;
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:item}));
  $('mapParkingChoices').hidden=true;$('mapParkingChoices').replaceChildren();
  const links=destinationMapLinks(item);
  $('destinationName').textContent=`${item.buildingNumber?item.buildingNumber+'동 · ':''}${item.name}`;
  $('destinationCoordinate').textContent=`위도 ${item.latitude.toFixed(6)} / 경도 ${item.longitude.toFixed(6)}`;
  $('destinationMap').setAttribute('aria-label',item.name+' 대표 위치 카카오맵');
  $('destinationMapLink').href=links.full;$('destinationDetail').hidden=false;
  $('destinationMapStatus').hidden=false;$('destinationMapStatus').textContent='카카오 지도를 불러오는 중…';
  try{
    const shown=await mapView.show(item);
    if(revision!==selectionRevision||!shown)return;
    $('destinationMapStatus').textContent='';$('destinationMapStatus').hidden=true;
  }catch(error){
    if(revision!==selectionRevision)return;
    $('destinationMapStatus').textContent=error.message+' 아래 링크로 위치를 확인할 수 있어요.';
  }
});
try{
  const response=await fetch('./data/destinations.json',{cache:'no-store'});if(!response.ok)throw new Error('데이터 불러오기 실패');
  const data=await response.json();items=data.items;
  $('destinationCoverage').textContent=`등록 목적지 ${data.count}개 · 일부 건물 미확인`;
  $('destinationSearch').disabled=false;populate();
}catch{
  $('destinationCount').textContent='목적지 정보를 불러오지 못했어요. 새로고침하거나 데이터 파일을 확인해 주세요.';
  $('destinationSelect').disabled=true;$('destinationSearch').disabled=true;
}
