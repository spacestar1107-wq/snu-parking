import {filterZones,simulatedVacancy,validVacancy} from './core.mjs?v=20261209-share1';
import {createParkingLocationEditor} from './parking-location.js?v=20261209-share1';
import {parkingPositionLabel} from './parking-location-core.mjs?v=20261209-share1';
import {publishParkingMapRows,publishPlannerRows} from './parking-map-state.mjs?v=20261209-share1';
const $ = id => document.getElementById(id);
$('appVersion').textContent='실행 버전: 20261209-share1';
const labels={general:'일반',accessible:'장애인',compact:'경차 / 하이브리드',charging:'전기차 충전'};
const storageKey='snu-parking-simulation-v1';
let rows=[],active=null,sim={};
try {const parsed=JSON.parse(localStorage.getItem(storageKey)||'{}');if(parsed && typeof parsed==='object' && !Array.isArray(parsed))sim=parsed;}catch{}
const positionEditor=createParkingLocationEditor({getZones:()=>rows,onChange:()=>{if(rows.length){render();positionEditor.updateSummary();}}});
$('detail').addEventListener('close',()=>positionEditor.close());
const number=n=>n.toLocaleString('ko-KR');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
function value(r,type){return simulatedVacancy(sim,r,type);}
function render(){
const q=$('search').value.trim().toLowerCase(),type=$('type').value;
const result=filterZones(rows,{query:q,type,category:$('category').value,group:$('group').value,hideZero:$('hideZero').checked}).filter(r=>!$('onlyMissingPositions').checked||positionEditor.get(r.id).status==='unassigned');
$('count').textContent=`${number(result.length)}개 구역 · 선택 유형 ${number(result.reduce((s,r)=>s+r[type],0))}면`;
$('cards').replaceChildren();$('empty').hidden=result.length>0;
publishParkingMapRows(result.map(zone=>({...zone,position:positionEditor.get(zone.id)})));
publishPlannerRows(rows.map(zone=>({...zone,position:positionEditor.get(zone.id)})));
for(const r of result){const card=el('article',undefined,'card'),top=el('div',undefined,'card-top');top.append(el('span',r.group),el('span',r.id));const bottom=el('div',undefined,'card-bottom'),n=el('span',number(r[type]),'card-number');n.append(el('small',type==='capacity'?'전체 주차면':labels[type]+' 주차면'));const button=el('button','자세히 보기');button.setAttribute('aria-label',r.name+' 자세히 보기');button.onclick=()=>openDetail(r);bottom.append(n,button);card.append(top,el('h3',r.name),bottom,el('p',parkingPositionLabel(positionEditor.get(r.id)),'location-line'));if(type!=='capacity'&&value(r,type)!==null)card.append(el('p',`모의 빈자리 ${value(r,type)}면 · 실제 정보 아님`,'sim-line'));$('cards').append(card);}
}
function updateSim(){const type=$('simType').value,free=value(active,type);$('free').max=active[type];$('free').value=free??'';$('simHint').textContent=`설정 가능 범위: 0~${active[type]}면. 미입력은 미설정입니다.`;$('saved').textContent='';}
function openDetail(r){active=r;$('detailTitle').textContent=r.name;$('detailGroup').textContent=`${r.group} · ${r.id} · ${r.source}`;$('breakdown').replaceChildren();for(const [key,label]of Object.entries(labels)){const d=el('div',label);d.append(el('strong',r[key]+'면'));$('breakdown').append(d);}updateSim();$('detail').showModal();positionEditor.open(r);}
window.addEventListener('parking-zone-open',event=>{const zone=rows.find(r=>r.id===event.detail?.id);if(zone&&!$('detail').open)openDetail(zone);});
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(sim));return true;}catch{$('saved').textContent='브라우저 저장 공간에 접근할 수 없어 저장하지 못했어요.';return false;}}
$('close').onclick=()=>$('detail').close();$('simType').onchange=updateSim;
$('save').onclick=()=>{const type=$('simType').value,raw=$('free').value,n=Number(raw);if(!validVacancy(raw,active[type])){$('saved').textContent=`0~${active[type]} 사이의 정수를 입력해 주세요.`;return;}if(!sim[active.id]||typeof sim[active.id]!=='object')sim[active.id]={};sim[active.id][type]=n;if(persist())$('saved').textContent='이 브라우저에 모의 설정을 저장했어요.';render();};
$('clearSim').onclick=()=>{delete sim[active.id];const ok=persist();updateSim();if(ok)$('saved').textContent='이 구역의 모의 설정을 삭제했어요.';render();};
for(const id of ['search','category','group','type','hideZero','onlyMissingPositions'])$(id).addEventListener(id==='search'?'input':'change',render);
$('reset').onclick=()=>{$('search').value='';$('category').value='';$('group').value='';$('type').value='capacity';$('hideZero').checked=true;$('onlyMissingPositions').checked=false;render();};
try{const response=await fetch('./data/parking.json',{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);rows=await response.json();$('zones').textContent=number(rows.length);$('capacity').textContent=number(rows.reduce((s,r)=>s+r.capacity,0));$('general').textContent=number(rows.reduce((s,r)=>s+r.general,0));positionEditor.updateSummary();for(const group of [...new Set(rows.map(r=>r.group))]){const o=el('option',group);o.value=group;$('group').append(o);}render();}catch{$('count').textContent='자료를 불러오지 못했어요.';$('error').hidden=false;$('error').textContent='데이터 파일을 확인하고 웹서버로 실행해 주세요. 실행 방법은 README에 있습니다.';}
