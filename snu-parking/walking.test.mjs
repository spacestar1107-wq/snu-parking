import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWalkingGraph,createWalkingRouter,rankByWalking,meters} from './walking-core.mjs';
import {createWalkingRouteLayer} from './walking-layer.mjs';
const n=(id,x,y=0,tags={})=>({type:'node',id,lat:37.46+y*.001,lon:126.95+x*.001,tags});
const w=(id,nodes,tags={})=>({type:'way',id,nodes,tags:{highway:'footway',...tags}});
const point=node=>({latitude:node.lat,longitude:node.lon});
const square=[n(1,0),n(2,1),n(3,1,1),n(4,0,1)];
test('우회 보행로로 계산하면 직선거리 순과 다른 순위를 얻는다',()=>{
  const detour=[square[0],square[1],n(3,1,.5),n(4,0,.5)];
  const graph=buildWalkingGraph({elements:[...detour,w(10,[1,2,3,4])]});
  const router=createWalkingRouter(graph,point(detour[3]));
  const candidates=[{id:'close-straight',position:point(detour[0])},{id:'close-walking',position:point(detour[2])}];
  const result=rankByWalking(candidates,router);
  assert.deepEqual(result.routed.map(r=>r.id),['close-walking','close-straight']);
  assert(result.routed[1].walking.distance>200);
  assert.equal(result.routed[1].walking.connectorMeters,0);
  assert(result.routed[1].walking.networkPath.some(p=>meters(p,point(detour[1]))<.001));
  assert(meters(candidates[0].position,point(detour[3]))<meters(candidates[1].position,point(detour[3])));
});
test('같은 구간의 중간점은 양끝 노드로 돌아가지 않고 직접 연결한다',()=>{
  const graph=buildWalkingGraph({elements:[n(1,0),n(2,2),w(1,[1,2])]});
  const from={latitude:37.4601,longitude:126.9505},to={latitude:37.4601,longitude:126.9515};
  const route=createWalkingRouter(graph,to)(from);
  assert(Math.abs(route.networkMeters-meters({...from,latitude:37.46},{...to,latitude:37.46}))<.02);
  assert(route.connectorMeters>22&&route.connectorMeters<23);assert.equal(route.networkPath.length,2);
  assert.equal(createWalkingRouter(graph,{latitude:37.47,longitude:126.95})(from),null);
});
test('OSM 노드가 공유되지 않은 교차선이나 끊긴 길을 자동 연결하지 않는다',()=>{
  const graph=buildWalkingGraph({elements:[n(1,0),n(2,2),n(3,1,-1),n(4,1,1),w(1,[1,2]),w(2,[3,4])]});
  assert.equal(createWalkingRouter(graph,point(n(4,1,1)))(point(n(1,0))),null);
});
test('보행 일방통행을 반영하고 차량 일방통행을 도보에 적용하지 않는다',()=>{
  const elements=[n(1,0),n(2,1),w(10,[1,2],{'oneway:foot':'yes'})];
  const graph=buildWalkingGraph({elements});
  assert(createWalkingRouter(graph,point(n(2,1)))(point(n(1,0))));
  assert.equal(createWalkingRouter(graph,point(n(1,0)))(point(n(2,1))),null);
  elements[2]=w(10,[1,2],{oneway:'yes'});
  assert(createWalkingRouter(buildWalkingGraph({elements}),point(n(1,0)))(point(n(2,1))));
});
test('일방통행 구간 끝점에서도 다른 연결 도로로 이동할 수 있다',()=>{
  const graph=buildWalkingGraph({elements:[n(1,0),n(2,1),n(3,0,1),w(10,[1,2],{'oneway:foot':'yes'}),w(11,[1,3])]});
  assert(createWalkingRouter(graph,point(n(3,0,1)))(point(n(1,0))));
  assert(createWalkingRouter(graph,point(n(1,0)))(point(n(3,0,1))));
});
test('사유지·보행금지·공사·조건부 통행·닫힌 노드·면 영역을 경로에서 제외한다',()=>{
  for(const tags of [{access:'private'},{foot:'no'},{construction:'footway'},{'foot:conditional':'yes @ (08:00-18:00)'},{area:'yes'}])assert.throws(()=>buildWalkingGraph({elements:[n(1,0),n(2,1),w(1,[1,2],tags)]}));
  assert.throws(()=>buildWalkingGraph({elements:[n(1,0),n(2,1,0,{locked:'yes'}),w(1,[1,2])]}));
  assert(buildWalkingGraph({elements:[n(1,0),n(2,1),w(1,[1,2],{access:'private',foot:'yes'})]}));
  assert.throws(()=>buildWalkingGraph({elements:[]}));
});
test('계단 제외 옵션은 계단 경로를 우회하며 없는 연결을 만들지 않는다',()=>{
  const elements=[...square,w(10,[1,2,3,4]),w(11,[1,4],{highway:'steps'})];
  const start=point(square[0]),target=point(square[3]);
  const stairRoute=createWalkingRouter(buildWalkingGraph({elements}),target)(start);
  const noStairRoute=createWalkingRouter(buildWalkingGraph({elements},{avoidSteps:true}),target)(start);
  assert(stairRoute.hasSteps);assert(!noStairRoute.hasSteps);assert(noStairRoute.distance>stairRoute.distance*2);
});
test('경로 선과 접속 추정 점선이 다르고 새 경로와 초기화 시 이전 선을 해제한다',()=>{
  const lines=[];let fitted=0;
  const maps={LatLng:class{constructor(lat,lng){this.lat=lat;this.lng=lng;}},Polyline:class{constructor(options){this.options=options;lines.push(this);}setMap(map){this.map=map;}},LatLngBounds:class{extend(){}}};
  const layer=createWalkingRouteLayer({setBounds(){fitted++;}},maps);
  const route=createWalkingRouter(buildWalkingGraph({elements:[n(1,0),n(2,1),w(1,[1,2])]}),point(n(2,1)))(point(n(1,0)));
  layer.show(route);assert.equal(lines.length,3);assert.equal(lines[0].options.strokeStyle,'solid');assert.equal(lines[1].options.strokeStyle,'shortdash');assert.equal(fitted,1);
  layer.show(route);assert(lines.slice(0,3).every(l=>l.map===null));layer.clear();assert(lines.every(l=>l.map===null));
});
