import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

// Exercise the controller with DOM/GPS adapters; this is not a visual SDK test.
test('입력 → 후보 표시 → GPS 출발지 → 자동차·도보 링크 → 차량 조건 변경 흐름',async()=>{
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
  globalThis.localStorage={getItem:()=>null,setItem:()=>{throw new Error('출발 위치를 저장하면 안 됩니다.');}};
  let gpsSuccess;
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:{getCurrentPosition:success=>gpsSuccess=success}}});
  get('vehicleFuel').value='ordinary';
  await import('./trip.js?v=20261209-trip1');
  const {publishPlannerRows}=await import('./parking-map-state.mjs?v=20261209-trip1');
  const rows=JSON.parse(await readFile(new URL('./data/parking.json',import.meta.url),'utf8'));
  const data=JSON.parse(await readFile(new URL('./data/parking-positions.json',import.meta.url),'utf8'));
  const positions=new Map(data.items.map(p=>[p.zoneId,p]));
  let shown=[];window.addEventListener('parking-candidates',event=>shown=event.detail);
  publishPlannerRows(rows.map(r=>({...r,position:positions.get(r.id)})));
  const destination={name:'목적지 / A',latitude:37.46,longitude:126.953};
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:destination}));
  get('findParking').onclick();
  assert.equal(get('tripCards').children.length,6);assert(shown.length>6);
  const links=()=>get('tripCards').children[0].children.at(-1).children.filter(e=>e.tagName==='a');
  assert.equal(links().length,1);assert(links()[0].href.includes('/walk/'));
  get('locateMe').onclick();gpsSuccess({coords:{latitude:37.46,longitude:126.95,accuracy:12}});
  assert.equal(links().length,2);assert(links()[0].href.includes('/car/'));
  assert(links()[0].href.includes(',37.46,126.95/'));
  get('vehicleFuel').value='electric';get('vehicleFuel').dispatchEvent(new Event('change'));
  assert.equal(get('vehicleCharging').disabled,false);
  get('vehicleCharging').checked=true;get('vehicleCharging').dispatchEvent(new Event('change'));
  assert(shown.length>0);assert(shown.every(z=>z.spaces.length===1&&z.spaces[0].type==='charging'));
  get('onlySimulatedFree').checked=true;get('onlySimulatedFree').dispatchEvent(new Event('change'));
  assert.equal(shown.length,0);assert.equal(get('tripCards').children.length,0);
  window.dispatchEvent(new CustomEvent('destination-selected',{detail:null}));
  assert.match(get('tripStatus').textContent,/목적지 건물/);
});
