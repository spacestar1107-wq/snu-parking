import {readMoreadoreFile} from './moreadore-graph.mjs?v=20261209-compact1';
import {buildWalkingGraph} from './walking-core.mjs?v=20261209-compact1';
export function createWalkingData({onChange,onStatus=()=>{},storage=globalThis.localStorage,fetcher=globalThis.fetch,autoLoad=true,bundledUrl='./data/campus-graph.zip?v=20261209-compact1'}){
  const key='snu-walking-data-v2';let data,revision=0;
  function accept(next){if(next?.remark)throw new Error('Incomplete map');buildWalkingGraph(next);data=next;onChange(data);onStatus('ready');}
  function remember(next){try{storage.setItem(key,JSON.stringify(next));}catch{}}
  try{const cached=storage.getItem(key)||storage.getItem('snu-walking-osm-v1');if(cached)accept(JSON.parse(cached));}catch{}
  const ready=autoLoad?(async()=>{
    const token=revision;if(!data)onStatus('loading');
    try{const response=await fetcher(bundledUrl,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('Map unavailable');const bytes=await response.arrayBuffer();if(token!==revision)return false;const next=await readMoreadoreFile(bytes);if(token!==revision)return false;accept(next);remember(next);return true;}
    catch{if(token===revision)onStatus(data?'ready':'unavailable');return false;}
  })():Promise.resolve(false);
  return {get:()=>data,ready,async loadFile(file){revision++;if(file.size>20*1024*1024)throw new Error('Map too large');const next=/\.(zip|bin)$/i.test(file.name||'')?await readMoreadoreFile(await file.arrayBuffer()):JSON.parse(await file.text());accept(next);remember(next);return true;}};
}
