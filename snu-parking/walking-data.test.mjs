import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createWalkingData} from './walking-data.js';
const sample={elements:[{type:'node',id:1,lat:37.46,lon:126.95},{type:'node',id:2,lat:37.46,lon:126.951},{type:'way',id:10,nodes:[1,2],tags:{highway:'footway'}}]};
const file=value=>({name:'map.json',size:100,text:async()=>JSON.stringify(value)});
test('불완전한 지도 파일은 현재 지도 자료를 대체하지 않는다',async()=>{
  const stored=new Map();let changed=0;const loader=createWalkingData({autoLoad:false,storage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},onChange:()=>changed++});
  await loader.loadFile(file(sample));assert.equal(changed,1);assert.equal(stored.size,1);
  await assert.rejects(loader.loadFile(file({elements:[]})));assert.deepEqual(loader.get(),sample);assert.equal(changed,1);
});
test('저장 공간이 부족해도 지도 자료를 이번 화면에서 사용할 수 있다',async()=>{
  let accepted;const loader=createWalkingData({autoLoad:false,storage:{getItem:()=>null,setItem(){throw Error('quota');}},onChange:data=>accepted=data});await loader.loadFile(file(sample));assert.deepEqual(accepted,sample);
});
test('처음 방문한 브라우저에서도 포함된 지도 ZIP을 자동으로 읽는다',async()=>{
  const zip=await readFile(new URL('./data/campus-graph.zip',import.meta.url));let accepted;const statuses=[];
  const loader=createWalkingData({storage:{getItem:()=>null,setItem(){}},onChange:data=>accepted=data,onStatus:s=>statuses.push(s),fetcher:async()=>({ok:true,arrayBuffer:async()=>zip})});
  assert.equal(await loader.ready,true);assert.equal(accepted.nodes.length,9189);assert.equal(accepted.edges.length,19284);assert.equal(statuses.at(-1),'ready');
});
test('느린 기본 지도 요청이 사용자가 직접 불러온 자료를 덮어쓰지 않는다',async()=>{
  let respond;const pending=new Promise(r=>respond=r);const loader=createWalkingData({storage:{getItem:()=>null,setItem(){}},onChange(){},fetcher:()=>pending});await loader.loadFile(file(sample));respond({ok:true,arrayBuffer:async()=>new Uint8Array()});assert.equal(await loader.ready,false);assert.deepEqual(loader.get(),sample);
});
test('기본 지도 요청이 실패해도 저장한 자료를 유지한다',async()=>{
  const statuses=[];const loader=createWalkingData({storage:{getItem:()=>JSON.stringify(sample),setItem(){}},onChange(){},onStatus:s=>statuses.push(s),fetcher:async()=>({ok:false})});assert.equal(await loader.ready,false);assert.deepEqual(loader.get(),sample);assert.equal(statuses.at(-1),'ready');
});
