import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
test('사용자 화면은 초기 빈자리와 상세 현황을 표시하고 기존 모의 설정을 사용하지 않는다',async()=>{
  class Element extends EventTarget{constructor(){super();this.children=[];this.value='';this.open=false;this.hidden=false;}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}setAttribute(){}showModal(){this.open=true;}close(){this.open=false;}}
  const html=await readFile(new URL('./index.html',import.meta.url),'utf8');const elements=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  globalThis.document={getElementById:id=>elements.get(id),createElement:()=>new Element()};globalThis.window=new EventTarget();
  const reads=[];globalThis.localStorage={getItem:key=>{reads.push(key);return null;}};
  const zones=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8')),positions=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8'));
  globalThis.fetch=async url=>({ok:true,json:async()=>url.includes('parking-positions')?positions:zones});
  await import('./app.js?v=20261209-compact1');
  const {subscribePlannerRows}=await import('./parking-map-state.mjs?v=20261209-compact1');let rows;subscribePlannerRows(value=>rows=value);
  assert.equal(rows.length,158);assert(rows.every(row=>row.occupancy.used===0));assert(!reads.includes('snu-parking-simulation-v1'));assert.equal(elements.get('cards').children.length,143);
  window.dispatchEvent(new CustomEvent('parking-zone-open',{detail:{id:'PK001'}}));assert(elements.get('detail').open);assert.match(elements.get('detailAvailability').textContent,/사용 중 0면/);
  assert(!elements.has('simType'));assert(!elements.has('parkingPositionMap'));
  elements.get('close').onclick();assert(!elements.get('detail').open);
  elements.get('search').value='101동';elements.get('search').dispatchEvent(new Event('input'));assert.equal(elements.get('cards').children.length,2);assert.equal(rows.length,158);
});
