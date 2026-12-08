import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deflateRawSync,crc32} from 'node:zlib';
import {parseMoreadoreBinary,readMoreadoreFile,buildMoreadoreGraph} from './moreadore-graph.mjs';
import {createWalkingRouter} from './walking-core.mjs';
function binary(){
  const nodes=[[1,126.95,37.46],[2,126.951,37.46],[3,126.952,37.46]],edges=[[1,1,2,88,515,1.2],[2,2,1,88,515,1.2],[3,2,3,88,1024,1],[4,3,2,88,1024,1],[5,3,3,0,512,1]];
  const b=Buffer.alloc(16+nodes.length*20+edges.length*24);b.write('RGRF');b.writeUInt32LE(1,4);b.writeUInt32LE(nodes.length,8);b.writeUInt32LE(edges.length,12);
  let at=16;for(const [id,x,y]of nodes){b.writeUInt32LE(id,at);b.writeDoubleLE(x,at+4);b.writeDoubleLE(y,at+12);at+=20;}
  for(const [id,a,c,length,flags,scalar]of edges){b.writeUInt32LE(id,at);b.writeUInt32LE(a,at+4);b.writeUInt32LE(c,at+8);b.writeFloatLE(length,at+12);b.writeUInt32LE(flags,at+16);b.writeFloatLE(scalar,at+20);at+=24;}
  return b;
}
function zip(raw,{stored=false}={}){
  const name=Buffer.from('roads_graph.bin'),compressed=stored?raw:deflateRawSync(raw),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22),crc=crc32(raw);
  local.writeUInt32LE(0x04034b50);local.writeUInt16LE(stored?0:8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50);central.writeUInt16LE(stored?0:8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(central.length+name.length,12);end.writeUInt32LE(local.length+name.length+compressed.length,16);
  return Buffer.concat([local,name,compressed,central,name,end]);
}
test('RGRF의 좌표·연결·원본 속성을 보존하며 계단 코드를 추측하지 않는다',()=>{
  const parsed=parseMoreadoreBinary(binary());assert.equal(parsed.nodes.length,3);assert.equal(parsed.edges.length,5);assert.equal(parsed.edges[0][4],515);
  const graph=buildMoreadoreGraph(parsed);assert.equal(graph.skippedZero,1);assert.equal(graph.segments.length,2);assert.equal(graph.segments[0].steps,null);assert.equal(graph.segments[0].sourceEdges.length,2);
  const route=createWalkingRouter(graph,{latitude:37.46,longitude:126.952})({latitude:37.46,longitude:126.95});
  assert(route);assert(Math.abs(route.networkMeters-176)<.01);assert.throws(()=>buildMoreadoreGraph(parsed,{avoidSteps:true}),/계단/);
});
test('압축된 ZIP과 무압축 ZIP을 읽고 CRC 오류와 잘린 파일을 거부한다',async()=>{
  for(const stored of [false,true]){const result=await readMoreadoreFile(zip(binary(),{stored}));assert.equal(result.nodes.length,3);}
  const bad=zip(binary(),{stored:true});bad[30+'roads_graph.bin'.length+20]^=1;await assert.rejects(readMoreadoreFile(bad),/무결성/);
  await assert.rejects(readMoreadoreFile(zip(binary()).subarray(0,80)));
});
test('지원하지 않는 버전, 레코드 길이, 누락된 노드 참조를 거부한다',()=>{
  const version=binary();version.writeUInt32LE(2,4);assert.throws(()=>parseMoreadoreBinary(version));
  assert.throws(()=>parseMoreadoreBinary(binary().subarray(0,40)));
  const missing=binary();missing.writeUInt32LE(999,16+3*20+8);assert.throws(()=>parseMoreadoreBinary(missing));
  const json=parseMoreadoreBinary(binary());json.edges[0][3]=NaN;assert.throws(()=>buildMoreadoreGraph(json));
});
test('역방향 레코드가 없는 연결을 임의의 양방향 길로 만들지 않는다',()=>{
  const data=parseMoreadoreBinary(binary());data.edges=data.edges.filter(e=>[1,3].includes(e[0]));const graph=buildMoreadoreGraph(data);
  assert(createWalkingRouter(graph,{latitude:37.46,longitude:126.952})({latitude:37.46,longitude:126.95}));
  assert.equal(createWalkingRouter(graph,{latitude:37.46,longitude:126.95})({latitude:37.46,longitude:126.952}),null);
});
