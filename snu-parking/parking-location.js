import {loadKakaoSDK} from './kakao-runtime.js?v=20261209-share1';
import {validParkingPoint,effectiveParkingPosition,parkingPositionLabel,createParkingExport} from './parking-location-core.mjs?v=20261209-share1';
const $=id=>document.getElementById(id);
const storageKey='snu-parking-positions-v1';
const campus={latitude:37.459035,longitude:126.954246};

export function createParkingLocationEditor({getZones,onChange,storage=globalThis.localStorage}) {
  let base={},overrides={},baseAvailable=false,active,draft,map,marker,maps,revision=0;
  try{const stored=JSON.parse(storage.getItem(storageKey)||'{}');if(stored&&typeof stored==='object'&&!Array.isArray(stored))overrides=stored;}catch{}
  const get=id=>effectiveParkingPosition(id,base,overrides);
  function updateStatus(){
    if(!active)return;
    const point=get(active.id);
    $('parkingPositionStatus').textContent=parkingPositionLabel(point)+(point.status==='building_proxy'?' · 실제 주차 위치와 다를 수 있어요.':'');
    $('parkingPositionSave').disabled=!validParkingPoint(draft);
    const all=getZones().map(z=>get(z.id));
    $('parkingLocationCount').textContent=`${all.filter(validParkingPoint).length}/${all.length} 구역`;
  }
  const ready=fetch('./data/parking-positions.json',{cache:'no-store'}).then(async response=>{
    if(!response.ok)throw new Error('위치 데이터 불러오기 실패');
    const data=await response.json();if(!Array.isArray(data.items))throw new Error('위치 데이터 형식 오류');
    base=Object.fromEntries(data.items.map(p=>[p.zoneId,p]));baseAvailable=true;onChange();return true;
  }).catch(()=>false);
  function place(point){
    if(!map||!maps)return;
    if(!validParkingPoint(point)){marker?.setMap(null);return;}
    const latlng=new maps.LatLng(point.latitude,point.longitude);
    if(!marker)marker=new maps.Marker({position:latlng,title:'주차 구역 대표 위치'});
    marker.setPosition(latlng);marker.setMap(map);
  }
  function showCurrentPosition(){
    const point=get(active.id),center=validParkingPoint(point)?point:campus;
    place(point);map.relayout();map.setLevel(validParkingPoint(point)?3:5);
    map.setCenter(new maps.LatLng(center.latitude,center.longitude));
  }
  function writeOverrides(next){
    try{storage.setItem(storageKey,JSON.stringify(next));overrides=next;return true;}
    catch{$('parkingPositionMessage').textContent='브라우저에 저장하지 못했어요. 저장 공간 사용을 허용한 뒤 다시 시도해 주세요.';return false;}
  }
  $('parkingPositionSave').onclick=()=>{
    if(!active||!validParkingPoint(draft))return;
    const point={zoneId:active.id,status:'user_placed',latitude:draft.latitude,longitude:draft.longitude,
      updatedAt:new Date().toISOString(),note:'사용자가 지도에서 지정한 구역 대표 지점. 현장 검증 여부 미확인.'};
    if(!writeOverrides({...overrides,[active.id]:point}))return;
    draft=undefined;updateStatus();onChange();
    $('parkingPositionMessage').textContent='이 브라우저에 저장했어요. 작업이 끝나면 위치 파일을 내보내 주세요.';
  };
  $('parkingPositionReset').onclick=()=>{
    if(!active)return;const next={...overrides};delete next[active.id];
    if(!writeOverrides(next))return;
    draft=undefined;updateStatus();if(map)showCurrentPosition();onChange();
    $('parkingPositionMessage').textContent='이 구역의 수정 내용을 지우고 원래 상태로 되돌렸어요.';
  };
  $('exportParkingPositions').onclick=async()=>{
    await ready;
    if(!baseAvailable){$('parkingExportStatus').textContent='기본 위치 자료를 불러오지 못했어요. 새로고침 후 다시 시도해 주세요.';return;}
    const output=createParkingExport(getZones(),base,overrides);
    const url=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:'application/json;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='snu_parking_positions.json';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('parkingExportStatus').textContent='위치 파일을 내보냈어요. 이 파일을 대화에 첨부해 주세요.';
  };
  return {
    get,
    async open(zone){
      active=zone;draft=undefined;const token=++revision;
      $('parkingPositionMessage').textContent='주차 위치 지도를 불러오는 중…';updateStatus();
      const available=await ready;if(token!==revision)return;
      try{
        const loaded=await loadKakaoSDK();if(token!==revision)return;
        maps=loaded;
        if(!map){
          map=new maps.Map($('parkingPositionMap'),{center:new maps.LatLng(campus.latitude,campus.longitude),level:5});
          map.addControl(new maps.ZoomControl(),maps.ControlPosition.RIGHT);
          maps.event.addListener(map,'click',event=>{
            if(!active)return;
            const point={latitude:event.latLng.getLat(),longitude:event.latLng.getLng()};
            if(!validParkingPoint(point)){$('parkingPositionMessage').textContent='관악캠퍼스 주변에서 대표 지점을 선택해 주세요.';return;}
            draft=point;place(point);updateStatus();
            $('parkingPositionMessage').textContent='아직 저장되지 않았어요. 위치 저장 버튼을 눌러 주세요.';
          });
        }
        updateStatus();showCurrentPosition();
        $('parkingPositionMessage').textContent=available?'지도에서 주차 구역의 대표 지점을 클릭해 수정할 수 있어요.':'기본 위치 자료를 불러오지 못했어요. 새로고침 후 다시 열어 주세요.';
      }catch(error){if(token===revision)$('parkingPositionMessage').textContent=error.message;}
    },
    close(){revision++;active=undefined;draft=undefined;marker?.setMap(null);},
    updateSummary(){const zones=getZones();$('parkingLocationCount').textContent=`${zones.filter(z=>validParkingPoint(get(z.id))).length}/${zones.length} 구역`;}
  };
}
