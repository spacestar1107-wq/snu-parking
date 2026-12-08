import {filterDestinations,destinationLabel,destinationMapLinks} from './destination-core.mjs';
import {createKakaoSDKLoader,createKakaoMapView} from './kakao-map.mjs';
import {kakaoJavaScriptKey} from './map-config.js';
const $=id=>document.getElementById(id);
let items=[];
let selectionRevision=0;
const mapView=createKakaoMapView($('destinationMap'),{loadSDK:createKakaoSDKLoader({appKey:kakaoJavaScriptKey})});
window.addEventListener('resize',()=>mapView.resize());
function clearSelection(){
  selectionRevision++;mapView.clear();
  $('destinationSelect').value='';$('destinationDetail').hidden=true;
  $('destinationMapStatus').textContent='';$('destinationMapStatus').hidden=true;
  $('destinationMap').setAttribute('aria-label','선택한 목적지 지도');
  $('destinationMapLink').removeAttribute('href');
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
  const response=await fetch('./data/destinations.json');if(!response.ok)throw new Error('데이터 불러오기 실패');
  const data=await response.json();items=data.items;
  $('destinationCoverage').textContent=`등록 목적지 ${data.count}개 · 일부 건물 미확인`;
  $('destinationSearch').disabled=false;populate();
}catch{
  $('destinationCount').textContent='목적지 정보를 불러오지 못했어요. 새로고침하거나 데이터 파일을 확인해 주세요.';
  $('destinationSelect').disabled=true;$('destinationSearch').disabled=true;
}
