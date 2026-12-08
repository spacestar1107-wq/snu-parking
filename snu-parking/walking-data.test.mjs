import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWalkingData} from './walking-data.js';
const sample={elements:[{type:'node',id:1,lat:37.46,lon:126.95},{type:'node',id:2,lat:37.46,lon:126.951},{type:'way',id:10,nodes:[1,2],tags:{highway:'footway'}}]};
function controls(){const elements=new Map();return {getElementById(id){if(!elements.has(id))elements.set(id,{textContent:'',disabled:true});return elements.get(id);}};}
test('공개 보행로만 저장하고 실패한 갱신이나 건물 파일은 기존 자료를 대체하지 않는다',async()=>{
  const documentObject=controls(),stored=new Map();let changed=0,fail=false;
  const data=createWalkingData({documentObject,storage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)},onChange:()=>changed++,fetcher:async()=>({ok:!fail,json:async()=>sample})});
  const $=id=>documentObject.getElementById(id);
  await $('loadWalkingData').onclick();assert.equal(changed,1);assert.equal(data.get(),sample);assert.equal($('exportWalkingData').disabled,false);assert.equal(stored.size,1);
  fail=true;await $('loadWalkingData').onclick();assert.equal(changed,1);assert.equal(data.get(),sample);assert.match($('walkingDataStatus').textContent,/기존 보행로/);
  await $('walkingFile').onchange({target:{files:[{size:200,text:async()=>JSON.stringify({elements:[{type:'way',id:42,tags:{building:'yes'},nodes:[1,2]}]})}],value:'a'}});
  assert.equal(data.get(),sample);assert.equal(changed,1);assert.match($('walkingDataStatus').textContent,/기존 자료/);
});
test('저장 공간이 부족해도 로드한 보행로를 이번 화면에서 사용할 수 있다',async()=>{
  let loaded;
  const doc=controls();createWalkingData({documentObject:doc,storage:{getItem:()=>null,setItem:()=>{throw Error('quota');}},onChange:data=>loaded=data,fetcher:async()=>({ok:true,json:async()=>sample})});
  await doc.getElementById('loadWalkingData').onclick();assert.equal(loaded,sample);assert.match(doc.getElementById('walkingDataStatus').textContent,/이번 화면/);
});
