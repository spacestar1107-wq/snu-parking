import {loadKakaoSDK} from './kakao-runtime.js?v=20261209-share1';
import {validParkingPoint} from './parking-location-core.mjs?v=20261209-share1';
export function createOriginPicker({onChange,documentObject=globalThis.document,navigatorObject=globalThis.navigator}) {
  const $=id=>documentObject.getElementById(id);
  let point,map,marker,maps,request=0;
  function setPoint(next,message){
    point={...next,name:'선택한 출발 위치'};
    if(map){const p=new maps.LatLng(point.latitude,point.longitude);if(!marker)marker=new maps.Marker({position:p,title:'출발 위치'});marker.setPosition(p);marker.setMap(map);map.setCenter(p);}
    $('originStatus').textContent=message;onChange(point);
  }
  $('locateMe').onclick=()=>{
    const token=++request;
    if(!navigatorObject?.geolocation){$('originStatus').textContent='현재 위치를 지원하지 않는 환경이에요. 지도에서 출발점을 선택해 주세요.';return;}
    $('originStatus').textContent='위치 권한을 허용하면 현재 위치를 가져와요…';
    navigatorObject.geolocation.getCurrentPosition(result=>{
      if(token!==request)return;
      const next={latitude:result.coords.latitude,longitude:result.coords.longitude};
      if(!validParkingPoint(next)){$('originStatus').textContent='현재 위치가 캠퍼스 주변이 아니에요. 지도에서 출발점을 선택해 주세요.';return;}
      setPoint(next,`현재 위치를 선택했어요 · 오차 약 ${Math.round(result.coords.accuracy)}m. 필요하면 지도에서 수정해 주세요.`);
    },()=>{if(token===request)$('originStatus').textContent='위치를 가져오지 못했어요. 위치 권한을 확인하거나 지도에서 선택해 주세요.';},{enableHighAccuracy:true,timeout:12000,maximumAge:0});
  };
  $('chooseOrigin').onclick=async()=>{
    $('originMapWrap').hidden=false;$('originStatus').textContent='지도를 불러오는 중…';
    try{
      maps=await loadKakaoSDK();
      if(!map){
        const center=point||{latitude:37.459035,longitude:126.954246};
        map=new maps.Map($('originMap'),{center:new maps.LatLng(center.latitude,center.longitude),level:5});
        map.addControl(new maps.ZoomControl(),maps.ControlPosition.RIGHT);
        maps.event.addListener(map,'click',event=>{
          const next={latitude:event.latLng.getLat(),longitude:event.latLng.getLng()};
          if(!validParkingPoint(next)){$('originStatus').textContent='캠퍼스 주변의 출발점을 선택해 주세요.';return;}
          request++;setPoint(next,'지도에서 출발 위치를 선택했어요. 다른 지점을 누르면 변경돼요.');
        });
      }
      map.relayout();if(point)setPoint(point,'선택한 출발 위치예요. 지도를 눌러 변경할 수 있어요.');
      else $('originStatus').textContent='정문·후문 주변 또는 현재 있는 지점을 지도에서 눌러 주세요.';
    }catch(error){$('originStatus').textContent=error.message;}
  };
  return {get:()=>point};
}
