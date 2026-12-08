import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createKakaoSDKLoader,createKakaoMapView} from './kakao-map.mjs';

function mockMaps(){
  const calls=[];
  const maps={
    load(callback){callback();},
    LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng;}},
    Map:class{
      constructor(container,options){calls.push(['map',container,options]);}
      addControl(){calls.push(['control']);}
      relayout(){calls.push(['relayout']);}
      setLevel(level){calls.push(['level',level]);}
      setCenter(point){calls.push(['center',point]);}
    },
    Marker:class{
      constructor(options){calls.push(['marker',options]);}
      setPosition(point){calls.push(['position',point]);}
      setTitle(title){calls.push(['title',title]);}
      setMap(map){calls.push(['markerMap',map]);}
    },
    ZoomControl:class{},ControlPosition:{RIGHT:'right'}
  };
  return {maps,calls};
}
function mockDocument(){
  const scripts=[];
  return {scripts,createElement(){return {remove(){this.removed=true;}};},head:{append(script){scripts.push(script);}}};
}
const key='0'.repeat(32);
const first={name:'아시아연구소',latitude:37.46330195,longitude:126.9500518950764};
const second={name:'문화관',latitude:37.4614577,longitude:126.95105351553572};

test('SDK는 한 번만 요청하며 autoload=false 이후 초기화한다',async()=>{
  const doc=mockDocument(),win={},fake=mockMaps();
  const load=createKakaoSDKLoader({appKey:key,windowObject:win,documentObject:doc,timeoutMs:200});
  const a=load(),b=load();assert.equal(a,b);assert.equal(doc.scripts.length,1);
  const url=new URL(doc.scripts[0].src);assert.equal(url.origin,'https://dapi.kakao.com');
  assert.equal(url.searchParams.get('autoload'),'false');assert.equal(url.searchParams.get('appkey'),key);
  win.kakao={maps:fake.maps};doc.scripts[0].onload();assert.equal(await a,fake.maps);assert.equal(await load(),fake.maps);
});
test('SDK 요청 실패 후 재시도할 수 있고 로딩 시간 초과도 종료된다',async()=>{
  const doc=mockDocument(),win={},fake=mockMaps();
  const load=createKakaoSDKLoader({appKey:key,windowObject:win,documentObject:doc,timeoutMs:200});
  const failed=load();doc.scripts[0].onerror();await assert.rejects(failed,/불러오지/);assert.equal(doc.scripts[0].removed,true);
  const retry=load();assert.equal(doc.scripts.length,2);win.kakao={maps:fake.maps};doc.scripts[1].onload();await retry;
  const timeoutDoc=mockDocument();
  const timeoutLoad=createKakaoSDKLoader({appKey:key,windowObject:{},documentObject:timeoutDoc,timeoutMs:5});
  await assert.rejects(timeoutLoad(),/초과/);assert.equal(timeoutDoc.scripts[0].removed,true);
});
test('키 형식이 잘못되면 요청하지 않는다',async()=>{
  const doc=mockDocument();const load=createKakaoSDKLoader({appKey:'',windowObject:{},documentObject:doc});
  await assert.rejects(load(),/키 설정/);assert.equal(doc.scripts.length,0);
});
test('목적지를 바꾸면 기존 지도와 마커를 재사용하고 위도/경도 순서를 지킨다',async()=>{
  const fake=mockMaps(),view=createKakaoMapView({}, {loadSDK:async()=>fake.maps});
  assert.equal(await view.show(first),true);assert.equal(await view.show(second),true);
  assert.equal(fake.calls.filter(c=>c[0]==='map').length,1);
  assert.equal(fake.calls.filter(c=>c[0]==='marker').length,1);
  const point=fake.calls.filter(c=>c[0]==='center').at(-1)[1];
  assert.equal(point.lat,second.latitude);assert.equal(point.lng,second.longitude);
  view.clear();assert.equal(fake.calls.filter(c=>c[0]==='markerMap').at(-1)[1],null);
});
test('SDK를 기다리는 중 목적지를 바꾸거나 검색을 지우면 이전 위치를 표시하지 않는다',async()=>{
  let ready;const promise=new Promise(resolve=>{ready=resolve;});const fake=mockMaps();
  const view=createKakaoMapView({}, {loadSDK:()=>promise});
  const a=view.show(first),b=view.show(second);ready(fake.maps);
  assert.equal(await a,false);assert.equal(await b,true);
  assert.equal(fake.calls.filter(c=>c[0]==='marker').length,1);
  assert.equal(fake.calls.find(c=>c[0]==='marker')[1].title,second.name);
  let finish;const wait=new Promise(resolve=>{finish=resolve;});const cleared=mockMaps();
  const other=createKakaoMapView({}, {loadSDK:()=>wait});const pending=other.show(first);other.clear();finish(cleared.maps);
  assert.equal(await pending,false);assert.equal(cleared.calls.length,0);
});
