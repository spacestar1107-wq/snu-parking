import {buildMoreadoreGraph} from './moreadore-graph.mjs?v=20261209-compact1';
import {validParkingPoint} from './parking-location-core.mjs?v=20261209-compact1';

const allowed=new Set(['footway','path','steps','pedestrian','living_street','residential','service','unclassified','tertiary','tertiary_link','secondary','secondary_link','primary','primary_link','track','road','cycleway']);
const denied=new Set(['no','private','customers','delivery','agricultural','forestry']);
const yes=new Set(['yes','designated','permissive','official']);
const rad=Math.PI/180;
export function meters(a,b){const x=(a.longitude-b.longitude)*rad*Math.cos((a.latitude+b.latitude)*rad/2),y=(a.latitude-b.latitude)*rad;return Math.hypot(x,y)*6371000;}
function permitted(tags={}){if(tags['foot:conditional']||tags['access:conditional'])return false;if(tags.foot)return yes.has(tags.foot);return !denied.has(tags.access);}
export function buildWalkingGraph(osm,{avoidSteps=false}={}){
  if(osm?.schema==='snu-moreadore-graph-v1')return buildMoreadoreGraph(osm,{avoidSteps});
  if(!Array.isArray(osm?.elements))throw new Error('OSM JSON 원본 자료가 필요해요.');
  const nodes=new Map(),segments=[],reverse=new Map(),ids=new Set();
  for(const item of osm.elements)if(item.type==='node'&&Number.isSafeInteger(item.id)&&validParkingPoint({latitude:item.lat,longitude:item.lon}))nodes.set(item.id,{id:item.id,latitude:item.lat,longitude:item.lon,tags:item.tags||{}});
  const blocked=node=>!permitted(node.tags)||node.tags.locked==='yes'||['wall','fence','retaining_wall'].includes(node.tags.barrier);
  const add=(from,to,length,segment)=>{if(!reverse.has(to))reverse.set(to,[]);reverse.get(to).push({to:from,length,segment});};
  for(const way of osm.elements){
    const t=way.tags||{};
    if(way.type!=='way'||!Number.isSafeInteger(way.id)||ids.has(way.id)||!allowed.has(t.highway)||!permitted(t)||t.area==='yes'||t.indoor==='yes'||t.construction||!Array.isArray(way.nodes))continue;
    if(avoidSteps&&(t.highway==='steps'||t.wheelchair==='no'))continue;
    if(t.highway==='cycleway'&&!yes.has(t.foot))continue;
    ids.add(way.id);
    const forward=t['oneway:foot']!=='-1',backward=!['yes','1','true'].includes(t['oneway:foot']);
    for(let i=1;i<way.nodes.length;i++){
      const a=nodes.get(way.nodes[i-1]),b=nodes.get(way.nodes[i]);
      if(!a||!b||a.id===b.id||blocked(a)||blocked(b))continue;
      const length=meters(a,b);if(!Number.isFinite(length)||length<=0)continue;
      const segment={a,b,length,forward,backward,wayId:way.id,steps:t.highway==='steps'};
      segments.push(segment);if(forward)add(a.id,b.id,length,segment);if(backward)add(b.id,a.id,length,segment);
    }
  }
  if(!segments.length)throw new Error('사용할 수 있는 보행로가 없어요. 건물 목록이 아닌 도로·보행로 자료인지 확인해 주세요.');
  return {nodes,segments,reverse,wayCount:ids.size,avoidSteps};
}
export function snapToGraph(graph,point,maxOffset=60){
  if(!validParkingPoint(point))return null;
  let best=null;
  const scaleX=rad*6371000*Math.cos(point.latitude*rad),scaleY=rad*6371000;
  for(const segment of graph.segments){
    const {a,b}=segment,x=(b.longitude-a.longitude)*scaleX,y=(b.latitude-a.latitude)*scaleY;
    const px=(point.longitude-a.longitude)*scaleX,py=(point.latitude-a.latitude)*scaleY;
    const fraction=Math.max(0,Math.min(1,(px*x+py*y)/(x*x+y*y)));
    const projected={latitude:a.latitude+(b.latitude-a.latitude)*fraction,longitude:a.longitude+(b.longitude-a.longitude)*fraction};
    const offset=meters(point,projected);
    if(offset<=maxOffset&&(!best||offset<best.offset))best={segment,fraction,projected,offset};
  }
  return best;
}
class Heap{
  values=[];
  push(value){let i=this.values.push(value)-1;while(i){const p=(i-1)>>1;if(this.values[p].distance<=value.distance)break;this.values[i]=this.values[p];i=p;}this.values[i]=value;}
  pop(){const first=this.values[0],last=this.values.pop();if(this.values.length){let i=0;while(2*i+1<this.values.length){let c=2*i+1;if(c+1<this.values.length&&this.values[c+1].distance<this.values[c].distance)c++;if(this.values[c].distance>=last.distance)break;this.values[i]=this.values[c];i=c;}this.values[i]=last;}return first;}
}
// One reversed shortest-path tree answers all parking-to-destination queries.
export function createWalkingRouter(graph,destination,{maxOffset=60}={}){
  const target=snapToGraph(graph,destination,maxOffset),distance=new Map(),next=new Map();
  if(!target)return ()=>null;
  const heap=new Heap(),end=target.segment;
  const seed=(id,length)=>{if(length<(distance.get(id)??Infinity)){distance.set(id,length);next.set(id,null);heap.push({id,distance:length});}};
  if(end.forward||target.fraction===0)seed(end.a.id,target.fraction*end.length);
  if(end.backward||target.fraction===1)seed(end.b.id,(1-target.fraction)*end.length);
  while(heap.values.length){const current=heap.pop();if(current.distance!==distance.get(current.id))continue;
    for(const edge of graph.reverse.get(current.id)||[]){const d=current.distance+edge.length;if(d<(distance.get(edge.to)??Infinity)){distance.set(edge.to,d);next.set(edge.to,{id:current.id,segment:edge.segment});heap.push({id:edge.to,distance:d});}}
  }
  return start=>{
    const source=snapToGraph(graph,start,maxOffset);if(!source)return null;
    const segment=source.segment;let best=Infinity,entry=null,direct=false;
    const option=(id,length)=>{const total=length+(distance.get(id)??Infinity);if(total<best){best=total;entry=id;}};
    if(segment.backward||source.fraction===0)option(segment.a.id,source.fraction*segment.length);
    if(segment.forward||source.fraction===1)option(segment.b.id,(1-source.fraction)*segment.length);
    if(segment===end&&((target.fraction>=source.fraction&&segment.forward)||(target.fraction<=source.fraction&&segment.backward))){const d=Math.abs(target.fraction-source.fraction)*segment.length;if(d<=best){best=d;direct=true;}}
    if(!Number.isFinite(best))return null;
    const networkPath=[source.projected];let hasSteps=direct&&segment.steps;
    if(!direct){let id=entry;hasSteps=segment.steps;while(id!==null){networkPath.push(graph.nodes.get(id));const edge=next.get(id);if(!edge)break;hasSteps ||= edge.segment.steps;id=edge.id;}hasSteps ||= end.steps;}
    networkPath.push(target.projected);
    const connectorMeters=source.offset+target.offset;
    return {distance:best+connectorMeters,networkMeters:best,connectorMeters,hasSteps,
      networkPath:networkPath.map(p=>({latitude:p.latitude,longitude:p.longitude})),
      connectors:[[{latitude:start.latitude,longitude:start.longitude},source.projected],[target.projected,{latitude:destination.latitude,longitude:destination.longitude}]]};
  };
}
export function rankByWalking(candidates,router){
  const routed=[],unresolved=[];
  for(const candidate of candidates){const walking=router(candidate.position);if(walking)routed.push({...candidate,walking});else unresolved.push(candidate);}
  routed.sort((a,b)=>a.walking.distance-b.walking.distance||a.id.localeCompare(b.id));
  return {routed,unresolved};
}
