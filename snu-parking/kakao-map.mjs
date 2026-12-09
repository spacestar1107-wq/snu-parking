import {createWalkingRouteLayer} from './walking-layer.mjs?v=20261209-compact1';
import {destinationMapLinks} from './destination-core.mjs?v=20261209-compact1';
import {createParkingOverlayLayer} from './parking-overlays.mjs?v=20261209-compact1';

export function createKakaoSDKLoader({appKey,windowObject=globalThis.window,documentObject=globalThis.document,timeoutMs=20000}) {
  let cached;
  return function load() {
    if(cached) return cached;
    if(!/^[a-f\d]{32}$/i.test(appKey??'')) return Promise.reject(new Error('카카오 지도 키 설정을 확인해 주세요.'));
    cached=new Promise((resolve,reject)=>{
      let settled=false,script;
      const finish=(error,maps)=>{
        if(settled)return;settled=true;clearTimeout(timer);
        if(error){script?.remove();reject(error);}else resolve(maps);
      };
      const timer=setTimeout(()=>finish(new Error('카카오 지도 연결 시간이 초과됐어요. 네트워크와 허용 도메인을 확인해 주세요.')),timeoutMs);
      const initialize=()=>{
        const maps=windowObject.kakao?.maps;
        if(!maps?.load){finish(new Error('카카오 지도를 불러오지 못했어요. 키와 허용 도메인을 확인해 주세요.'));return;}
        try{maps.load(()=>{
          if(typeof maps.Map!=='function'||typeof maps.LatLng!=='function'||typeof maps.Marker!=='function'){
            finish(new Error('카카오 지도 초기화에 실패했어요.'));return;
          }
          finish(null,maps);
        });}catch{finish(new Error('카카오 지도 초기화에 실패했어요.'));}
      };
      if(windowObject.kakao?.maps?.load){initialize();return;}
      script=documentObject.createElement('script');script.async=true;
      const url=new URL('https://dapi.kakao.com/v2/maps/sdk.js');
      url.search=new URLSearchParams({appkey:appKey,autoload:'false',libraries:'services'}).toString();
      script.src=url.href;script.onload=initialize;
      script.onerror=()=>finish(new Error('카카오 지도를 불러오지 못했어요. 네트워크와 키 설정을 확인해 주세요.'));
      documentObject.head.append(script);
    }).catch(error=>{cached=undefined;throw error;});
    return cached;
  };
}

export function createKakaoMapView(container,{loadSDK,onSelectParkingGroup=()=>{},documentObject=globalThis.document}) {
  let map,marker,currentPoint,revision=0,parkingLayer,parkingGroups=[],routeLayer,walkingRoute=null;
  return {
    async show(item) {
      destinationMapLinks(item); // 좌표를 검사한 후 SDK를 요청합니다.
      const requestRevision=++revision;
      const maps=await loadSDK();
      if(requestRevision!==revision)return false;
      const point=new maps.LatLng(item.latitude,item.longitude);
      if(!map){
        map=new maps.Map(container,{center:point,level:4});
        if(maps.ZoomControl&&maps.ControlPosition)map.addControl(new maps.ZoomControl(),maps.ControlPosition.RIGHT);
      }
      if(!routeLayer)routeLayer=createWalkingRouteLayer(map,maps);
      if(!parkingLayer&&maps.CustomOverlay)parkingLayer=createParkingOverlayLayer(map,maps,{documentObject,onSelectGroup:onSelectParkingGroup});
      if(!marker)marker=new maps.Marker({position:point,title:item.name});
      marker.setPosition(point);marker.setTitle(item.name);marker.setMap(map);
      marker.setZIndex?.(10);
      currentPoint=point;map.relayout();map.setLevel(4);map.setCenter(point);
      parkingLayer?.render(parkingGroups);
      if(walkingRoute)routeLayer.show(walkingRoute);
      return true;
    },
    setWalkingRoute(route){walkingRoute=route;if(route)routeLayer?.show(route);else routeLayer?.clear();},
    setParkingGroups(groups){parkingGroups=groups;if(currentPoint)parkingLayer?.render(groups);},
    clear(){revision++;currentPoint=undefined;marker?.setMap(null);parkingLayer?.clear();walkingRoute=null;routeLayer?.clear();},
    resize(){if(map&&currentPoint){map.relayout();map.setCenter(currentPoint);}}
  };
}
