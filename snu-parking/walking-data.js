import {readMoreadoreFile} from './moreadore-graph.mjs?v=20261209-share1';
import {buildWalkingGraph} from './walking-core.mjs?v=20261209-share1';
export function createWalkingData({onChange,documentObject=globalThis.document,storage=globalThis.localStorage,fetcher=globalThis.fetch,autoLoad=true,bundledUrl='./data/campus-graph.zip?v=20261209-share1'}){
  const $=id=>documentObject.getElementById(id),key='snu-walking-data-v2';let data,revision=0;
  function accept(next){
    if(next?.remark)throw new Error('불완전한 OSM 응답이에요. 다시 받아 주세요.');
    const graph=buildWalkingGraph(next);data=next;
    const timestamp=next._snuWalking?.fetchedAt||next.osm3s?.timestamp_osm_base;
    $('walkingDataStatus').textContent=graph.sourceKind==='moreadore'?`제공 그래프 ${graph.nodes.size}개 위치 · 원본 연결 ${next.edges.length}개 · 유효 구간 ${graph.segments.length}개 · 통행·계단 속성 미확인`:`보행로 ${graph.wayCount}개 · 연결 구간 ${graph.segments.length}개${typeof timestamp==='string'?' · 자료 시점 '+timestamp.slice(0,10):' · 자료 시점 미확인'}`;
    $('exportWalkingData').disabled=false;onChange(data);
  }
  function remember(next){try{storage.setItem(key,JSON.stringify(next));}catch{$('walkingDataStatus').textContent+=' · 저장 공간이 부족해 이번 화면에서만 사용해요.';}}
  // Cached data is public map data only; user coordinates are never included.
  try{const cached=storage.getItem(key)||storage.getItem('snu-walking-osm-v1');if(cached)accept(JSON.parse(cached));}catch{$('walkingDataStatus').textContent='저장된 자료를 읽지 못했어요. 보행로 자료를 다시 가져와 주세요.';}
  $('loadWalkingData').onclick=async()=>{
    revision++;
    $('loadWalkingData').disabled=true;$('walkingDataStatus').textContent='캠퍼스 보행로 자료를 가져오는 중… 최대 약 70초 걸릴 수 있어요.';
    try{
      const response=await fetcher('./api/walking-network',{cache:'no-store',signal:AbortSignal.timeout(75000)});
      if(!response.ok){
        let message='자료를 가져오지 못했어요. serve.py로 실행했는지 확인하고 다시 시도해 주세요.';
        try{const error=await response.json();if(typeof error.error==='string')message=error.error;}catch{}
        throw new Error(message);
      }
      const next=await response.json();accept(next);remember(next);
    }catch(error){$('walkingDataStatus').textContent=(data?'기존 보행로 자료를 유지해요. ':'')+(['TimeoutError','AbortError'].includes(error.name)?'보행로 서버 응답이 늦어요. 잠시 후 다시 시도해 주세요.':error.message);}
    finally{$('loadWalkingData').disabled=false;}
  };
  $('walkingFile').onchange=async event=>{
    const file=event.target.files?.[0];if(!file)return;revision++;
    try{if(file.size>20*1024*1024)throw new Error('20MB 이하 지도 자료를 선택해 주세요.');const next=/\.(zip|bin)$/i.test(file.name||'')?await readMoreadoreFile(await file.arrayBuffer()):JSON.parse(await file.text());accept(next);remember(next);}
    catch(error){$('walkingDataStatus').textContent=(data?'기존 자료를 유지해요. ':'')+error.message;}
    finally{event.target.value='';}
  };
  $('exportWalkingData').onclick=()=>{
    if(!data)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    const a=documentObject.createElement('a');a.href=url;a.download=data.schema==='snu-moreadore-graph-v1'?'snu_moreadore_graph_decoded.json':'snu_walking_network.osm.json';documentObject.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const ready=autoLoad?(async()=>{
    const token=revision;
    if(!data)$('walkingDataStatus').textContent='기본 지도 자료를 자동으로 준비하고 있어요…';
    try{
      const response=await fetcher(bundledUrl,{signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw new Error('기본 자료 요청 실패');
      const bytes=await response.arrayBuffer();
      if(token!==revision)return false;
      const next=await readMoreadoreFile(bytes);
      if(token!==revision)return false;
      accept(next);remember(next);
      $('walkingDataStatus').textContent='기본 지도 자동 준비 완료 · '+$('walkingDataStatus').textContent;
      return true;
    }catch{
      if(token===revision&&!data)$('walkingDataStatus').textContent='기본 지도를 준비하지 못했어요. 새로고침하거나 지도 자료 설정에서 파일을 불러와 주세요. 현재는 직선거리로 비교해요.';
      return false;
    }
  })():Promise.resolve(false);
  return {get:()=>data,ready};
}
