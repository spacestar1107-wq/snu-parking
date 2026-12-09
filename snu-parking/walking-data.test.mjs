import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWalkingData} from './walking-data.js';
const sample={elements:[{type:'node',id:1,lat:37.46,lon:126.95},{type:'node',id:2,lat:37.46,lon:126.951},{type:'way',id:10,nodes:[1,2],tags:{highway:'footway'}}]};
function controls(){const elements=new Map();return {getElementById(id){if(!elements.has(id))elements.set(id,{textContent:'',disabled:true});return elements.get(id);}};}
test('공개 보행로만 저장하고 실패한 갱신이나 건물 파일은 기존 자료를 대체하지 않는다',async()=>{
  const documentObject=controls(),stored=new Map();let changed=0,fail=false;
  const data=createWalkingData({autoLoad:false,documentObject,storage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},onChange:()=>changed++,fetcher:async()=>({ok:!fail,json:async()=>sample})});
  const $=id=>documentObject.getElementById(id);
  await $('loadWalkingData').onclick();assert.equal(changed,1);assert.equal(data.get(),sample);assert.equal($('exportWalkingData').disabled,false);assert.equal(stored.size,1);
  fail=true;await $('loadWalkingData').onclick();assert.equal(changed,1);assert.equal(data.get(),sample);assert.match($('walkingDataStatus').textContent,/기존 보행로/);
  await $('walkingFile').onchange({target:{files:[{size:200,text:async()=>JSON.stringify({elements:[{type:'way',id:42,tags:{building:'yes'},nodes:[1,2]}]})}],value:'a'}});
  assert.equal(data.get(),sample);assert.equal(changed,1);assert.match($('walkingDataStatus').textContent,/기존 자료/);
});
test('저장 공간이 부족해도 로드한 보행로를 이번 화면에서 사용할 수 있다',async()=>{
  let loaded;
  const doc=controls();createWalkingData({autoLoad:false,documentObject:doc,storage:{getItem:()=>null,setItem:()=>{throw Error('quota');}},onChange:data=>loaded=data,fetcher:async()=>({ok:true,json:async()=>sample})});
  await doc.getElementById('loadWalkingData').onclick();assert.equal(loaded,sample);assert.match(doc.getElementById('walkingDataStatus').textContent,/이번 화면/);
});

test('처음 방문한 브라우저에서도 포함된 지도 ZIP을 자동으로 읽는다',async()=>{
  const {readFile}=await import('node:fs/promises');
  const zip=await readFile(new URL('./data/campus-graph.zip',import.meta.url));
  let accepted;const doc=controls();const calls=[];
  const loader=createWalkingData({documentObject:doc,storage:{getItem:()=>null,setItem(){}},onChange:data=>accepted=data,fetcher:async url=>{calls.push(url);return {ok:true,arrayBuffer:async()=>zip};}});
  assert.equal(await loader.ready,true);assert.equal(accepted.nodes.length,9189);assert.equal(accepted.edges.length,19284);
  assert(calls[0].startsWith('./data/campus-graph.zip'));assert.match(doc.getElementById('walkingDataStatus').textContent,/자동 준비 완료/);
});
test('느린 기본 지도 요청이 사용자가 직접 불러온 자료를 덮어쓰지 않는다',async()=>{
  let respond;const response=new Promise(resolve=>respond=resolve),doc=controls();
  const loader=createWalkingData({documentObject:doc,storage:{getItem:()=>null,setItem(){}},onChange(){},fetcher:()=>response});
  await doc.getElementById('walkingFile').onchange({target:{files:[{name:'map.json',size:100,text:async()=>JSON.stringify(sample)}],value:'map.json'}});
  respond({ok:true,arrayBuffer:async()=>new Uint8Array()});
  assert.equal(await loader.ready,false);assert.deepEqual(loader.get(),sample);
});
test('기본 지도 요청이 실패해도 이전에 저장한 자료를 유지한다',async()=>{
  const doc=controls();const loader=createWalkingData({documentObject:doc,storage:{getItem:()=>JSON.stringify(sample),setItem(){}},onChange(){},fetcher:async()=>({ok:false})});
  assert.equal(await loader.ready,false);assert.deepEqual(loader.get(),sample);
});
