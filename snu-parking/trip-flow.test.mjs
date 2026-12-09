import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Exercise the controller with DOM/GPS adapters; this is not a visual SDK test.
test('고정 진입문 → 최단 후보만 표시 → 자동차·도보 링크 → 조건 변경 흐름',async()=>{
  class Element extends EventTarget {
    constructor(tag='div'){super();this.tagName=tag;this.children=[];this.value='';this.checked=false;this.hidden=false;}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=[...children];}
    setAttribute(){}
    scrollIntoView(){}
    focus(){}
  }
  const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  globalThis.document={getElementById:get,createElement:tag=>new Element(tag)};
  globalThis.window=new EventTarget();
  const storedKeys=[];
  globalThis.localStorage={getItem:()=>null,setItem:key=>storedKeys.push(key)};
  let networkResponse=null;
  globalThis.fetch=async()=>({ok:true,json:async()=>networkResponse});
  const maps={load(callback){callback();},Map:class{},LatLng:class{},Marker:class{},services:{Status:{OK:'OK'},Places:class{
    keywordSearch(query,callback){const back=query.includes('후문');callback([{id:back?'back':'front',place_name:back?'서울대학교 후문':'서울대학교 정문',y:back?'37.465':'37.466',x:back?'126.96':'126.948'}],'OK');}
  }}};
  window.kakao={maps};get('entrance').value='front';
  get('vehicleFuel').value='ordinary';
  await import('./trip.js?v=20261209-min1');
  await new Promise(setImmediate);
  const {publishPlannerRows}=await import('./parking-map-state.mjs?v=20261209-min1');
  const rows=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8'));
  const data=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8'));
  const positions=new Map(data.items.map(p=>[p.zoneId,p]));
  let shown=[];window.addEventListener('parking-candidates',event=>shown=event.detail);
  publishPlannerRows(rows.map(r=>({...r,position:positions.get(r.id)})));
  const destination={name:'목적지 / A',latitude:37.46,longitude:126.953};
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:destination}));
  get('findParking').onclick();
  assert(get('tripCards').children.length>=1);assert.equal(get('tripCards').children.length,shown.length);
  const {parkingCandidates,shortestCandidates}=await import('./trip-core.mjs?v=20261209-min1');
  const expected=shortestCandidates(parkingCandidates(rows.map(r=>({...r,position:positions.get(r.id)})),destination));
  assert.deepEqual(shown.map(r=>r.id),expected.map(r=>r.id));
  const links=()=>get('tripCards').children[0].children.at(-1).children.filter(e=>e.tagName==='a');
  assert.equal(links().length,2);assert(links()[0].href.includes('/car/'));assert(links()[0].href.includes(',37.466,126.948/'));
  const frontCandidates=shown.map(r=>r.id);
  get('entrance').value='back';get('entrance').dispatchEvent(new Event('change'));await new Promise(setImmediate);
  assert(links()[0].href.includes(',37.465,126.96/'));assert.deepEqual(shown.map(r=>r.id),frontCandidates);
  get('vehicleFuel').value='electric';get('vehicleFuel').dispatchEvent(new Event('change'));
  assert.equal(get('vehicleCharging').disabled,false);
  get('vehicleCharging').checked=true;get('vehicleCharging').dispatchEvent(new Event('change'));
  assert(shown.length>0);assert(shown.every(z=>z.spaces.length===1&&z.spaces[0].type==='charging'));
  get('onlySimulatedFree').checked=true;get('onlySimulatedFree').dispatchEvent(new Event('change'));
  assert.equal(shown.length,0);assert.equal(get('tripCards').children.length,0);
  get('onlySimulatedFree').checked=false;get('onlySimulatedFree').dispatchEvent(new Event('change'));
  const start=shown[0].position;
  networkResponse={elements:[
    {type:'node',id:1,lat:start.latitude,lon:start.longitude},
    {type:'node',id:2,lat:destination.latitude,lon:destination.longitude},
    {type:'way',id:1,nodes:[1,2],tags:{highway:'footway'}}
  ]};
  await get('loadWalkingData').onclick();
  assert.equal(get('parkingSort').value,'walking');assert(shown.length>0);assert(shown.every(z=>z.walking));
  let selectedRoute=null;window.addEventListener('walking-route-selected',event=>selectedRoute=event.detail);
  const preview=get('tripCards').children[0].children.at(-1).children.find(e=>e.textContent==='앱 지도에서 보행 경로 보기');
  assert(preview);preview.onclick();assert(selectedRoute.route.networkPath.length>=2);
  assert.deepEqual(storedKeys,['snu-walking-data-v2']);
  get('avoidSteps').checked=true;
  const external={schema:'snu-moreadore-graph-v1',nodes:[[1,start.longitude,start.latitude],[2,destination.longitude,destination.latitude]],edges:[[1,1,2,100,515,1.2],[2,2,1,100,515,1.2]]};
  await get('walkingFile').onchange({target:{files:[{name:'decoded.json',size:400,text:async()=>JSON.stringify(external)}],value:'decoded.json'}});
  assert.equal(get('avoidSteps').disabled,true);assert.equal(get('avoidSteps').checked,false);
  assert.match(get('walkingMethodNote').textContent,/실험/);assert.match(get('walkingSourceCredit').textContent,/More Adore/);
  assert(shown.length>0);
  const externalPreview=get('tripCards').children[0].children.at(-1).children.find(e=>e.textContent==='앱 지도에서 연결 경로 보기');
  assert(externalPreview);externalPreview.onclick();assert.equal(selectedRoute.sourceKind,'moreadore');
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:null}));
  assert.match(get('tripStatus').textContent,/목적지 건물/);
});
