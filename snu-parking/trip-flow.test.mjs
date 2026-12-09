import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('고정 진입문·최단 추천을 유지하며 점유가 바뀌면 빈자리가 있는 다음 구역으로 갱신한다',async()=>{
  class Element extends EventTarget{constructor(tag='div'){super();this.tagName=tag;this.children=[];this.value='';this.checked=false;this.hidden=false;}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}setAttribute(){}scrollIntoView(){}focus(){}}
  const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  globalThis.document={getElementById:get,createElement:tag=>new Element(tag)};globalThis.window=new EventTarget();globalThis.localStorage={getItem:()=>null,setItem(){}};
  let deliverMap;const pending=new Promise(r=>deliverMap=r);globalThis.fetch=()=>pending;
  window.kakao={maps:{load:callback=>callback(),Map:class{},LatLng:class{},Marker:class{},services:{Status:{OK:'OK'},Places:class{keywordSearch(query,callback){const back=query.includes('후문');callback([{id:back?'b':'f',place_name:'서울대학교 '+(back?'후문':'정문'),y:back?'37.465':'37.466',x:back?'126.96':'126.948'}],'OK');}}}}};
  get('entrance').value='front';get('vehicleFuel').value='ordinary';await import('./trip.js?v=20261209-space1');await new Promise(setImmediate);
  const {publishPlannerRows}=await import('./parking-map-state.mjs?v=20261209-space1');
  const {createOccupancyStore}=await import('./occupancy.mjs?v=20261209-space1');
  const zones=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8')),positions=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8')).items;
  const store=createOccupancyStore(zones),rows=zones.map(z=>({...z,position:positions.find(p=>p.zoneId===z.id),occupancy:store.get(z.id)}));let shown=[];
  window.addEventListener('parking-candidates',event=>shown=event.detail);publishPlannerRows(rows);
  const destination={name:'목적지',latitude:37.46,longitude:126.953};window.dispatchEvent(new CustomEvent('destination-selected',{detail:destination}));get('findParking').onclick();assert(shown.length>0);assert.equal(get('tripCards').children.length,shown.length);
  const ids=shown.map(z=>z.id),links=()=>get('tripCards').children[0].children.at(-1).children.filter(e=>e.tagName==='a');assert(links()[0].href.includes(',37.466,126.948/'));assert.match(links()[0].textContent,/카카오맵 자동차/);assert.match(links()[1].textContent,/카카오맵 도보/);
  get('entrance').value='back';get('entrance').dispatchEvent(new Event('change'));await new Promise(setImmediate);assert(links()[0].href.includes(',37.465,126.96/'));assert.deepEqual(shown.map(z=>z.id),ids);
  const occupied=rows.map(z=>ids.includes(z.id)?{...z,occupancy:{...z.occupancy,occupied:{...z.occupancy.occupied,general:z.general}}}:z);publishPlannerRows(occupied);assert(shown.every(z=>!ids.includes(z.id)));
  const zip=await readFile(new URL('./data/campus-graph.zip',import.meta.url));deliverMap({ok:true,arrayBuffer:async()=>zip});await new Promise(r=>setTimeout(r,80));assert(shown.every(z=>z.walking));
  if(shown.length){const preview=get('tripCards').children[0].children.at(-1).children.find(e=>e.textContent==='지도에서 도보 경로 보기');assert(preview);let selected=null;window.addEventListener('walking-route-selected',event=>selected=event.detail);preview.onclick();assert(selected.route.networkPath.length>0);}
});
