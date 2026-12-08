const schema='snu-moreadore-graph-v1';
const plausible=p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&p.latitude>=37.40&&p.latitude<=37.51&&p.longitude>=126.88&&p.longitude<=127.02;
export function parseMoreadoreBinary(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<16||String.fromCharCode(...bytes.subarray(0,4))!=='RGRF')throw new Error('RGRF 그래프 파일이 아니에요.');
  const version=view.getUint32(4,true),nodeCount=view.getUint32(8,true),edgeCount=view.getUint32(12,true);
  if(version!==1||nodeCount>100000||edgeCount>250000||bytes.length!==16+nodeCount*20+edgeCount*24)throw new Error('지원하지 않거나 손상된 그래프 형식이에요.');
  const nodes=[],edges=[],ids=new Set(),edgeIds=new Set();
  let offset=16;
  for(let i=0;i<nodeCount;i++,offset+=20){const id=view.getUint32(offset,true),longitude=view.getFloat64(offset+4,true),latitude=view.getFloat64(offset+12,true);
    if(ids.has(id)||!plausible({latitude,longitude}))throw new Error('그래프의 위치 정보가 올바르지 않아요.');ids.add(id);nodes.push([id,longitude,latitude]);}
  for(let i=0;i<edgeCount;i++,offset+=24){
    const record=[view.getUint32(offset,true),view.getUint32(offset+4,true),view.getUint32(offset+8,true),view.getFloat32(offset+12,true),view.getUint32(offset+16,true),view.getFloat32(offset+20,true)];
    if(edgeIds.has(record[0])||!ids.has(record[1])||!ids.has(record[2])||!Number.isFinite(record[3])||record[3]<0||!Number.isFinite(record[5]))throw new Error('그래프의 연결 정보가 올바르지 않아요.');edgeIds.add(record[0]);edges.push(record);
  }
  return {schema,formatVersion:version,source:{name:'More Adore Campus Map',url:'https://map.moreadorecampus.com/',assetVersion:null,attributeSemanticsVerified:false},nodes,edges};
}
export function buildMoreadoreGraph(data,{avoidSteps=false}={}){
  if(data?.schema!==schema||!Array.isArray(data.nodes)||!Array.isArray(data.edges)||data.nodes.length>100000||data.edges.length>250000)throw new Error('제공 그래프 자료 형식이 올바르지 않아요.');
  if(avoidSteps)throw new Error('이 그래프의 계단·접근 제한 코드는 확인되지 않아 계단 제외를 적용할 수 없어요.');
  const nodes=new Map(),segments=[],reverse=new Map(),pairs=new Map(),edgeIds=new Set();let skippedZero=0;
  for(const row of data.nodes){if(!Array.isArray(row)||row.length!==3)throw new Error('잘못된 위치 레코드');const [id,longitude,latitude]=row;
    if(!Number.isSafeInteger(id)||nodes.has(id)||!plausible({latitude,longitude}))throw new Error('잘못된 위치 레코드');nodes.set(id,{id,longitude,latitude});}
  for(const row of data.edges){
    if(!Array.isArray(row)||row.length!==6)throw new Error('잘못된 연결 레코드');
    const [id,from,to,length,flags,unknownScalar]=row;
    if(!Number.isSafeInteger(id)||edgeIds.has(id)||!nodes.has(from)||!nodes.has(to)||!Number.isFinite(length)||length<0||!Number.isSafeInteger(flags)||flags<0||!Number.isFinite(unknownScalar))throw new Error('잘못된 연결 레코드');
    edgeIds.add(id);if(length===0||from===to){skippedZero++;continue;}
    const a=Math.min(from,to),b=Math.max(from,to),key=`${a}:${b}`;
    let segment=pairs.get(key);
    if(!segment){segment={a:nodes.get(a),b:nodes.get(b),length,forward:false,backward:false,steps:null,wayId:key,sourceEdges:[]};pairs.set(key,segment);segments.push(segment);}
    // Parallel and reverse records share geometry; all raw attributes remain in sourceEdges.
    // Lengths are geometric metres. The undocumented flags/scalar are never treated as access or cost rules.
    if(Math.abs(segment.length-length)>.1)throw new Error('같은 연결의 길이가 달라 이 형식으로 해석할 수 없어요.');
    segment.sourceEdges.push(row);if(from===a)segment.forward=true;else segment.backward=true;
  }
  const add=(from,to,segment)=>{if(!reverse.has(to))reverse.set(to,[]);reverse.get(to).push({to:from,length:segment.length,segment});};
  for(const segment of segments){if(segment.forward)add(segment.a.id,segment.b.id,segment);if(segment.backward)add(segment.b.id,segment.a.id,segment);}
  if(!segments.length)throw new Error('연결할 수 있는 그래프 구간이 없어요.');
  return {nodes,segments,reverse,wayCount:null,avoidSteps:false,sourceKind:'moreadore',skippedZero};
}
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
export async function readMoreadoreFile(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  if(String.fromCharCode(...bytes.subarray(0,4))==='RGRF')return parseMoreadoreBinary(bytes);
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let eocd=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){eocd=i;break;}
  if(eocd<0)throw new Error('ZIP 또는 roads_graph.bin 파일을 선택해 주세요.');
  const count=v.getUint16(eocd+10,true);let offset=v.getUint32(eocd+16,true),found=null;
  if(count>100||v.getUint16(eocd+4,true)!==0||v.getUint16(eocd+6,true)!==0)throw new Error('지원하지 않는 ZIP 형식이에요.');
  for(let i=0;i<count;i++){
    if(offset+46>eocd||v.getUint32(offset,true)!==0x02014b50)throw new Error('손상된 ZIP 파일이에요.');
    const nameLength=v.getUint16(offset+28,true),extraLength=v.getUint16(offset+30,true),commentLength=v.getUint16(offset+32,true),next=offset+46+nameLength+extraLength+commentLength;
    if(next>eocd)throw new Error('손상된 ZIP 파일이에요.');
    const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+nameLength));
    if(name.split('/').at(-1)==='roads_graph.bin'){
      if(found)throw new Error('그래프 파일이 여러 개 들어 있어요.');
      found={flags:v.getUint16(offset+8,true),method:v.getUint16(offset+10,true),crc:v.getUint32(offset+16,true),compressed:v.getUint32(offset+20,true),size:v.getUint32(offset+24,true),local:v.getUint32(offset+42,true)};
    }
    offset=next;
  }
  if(!found||found.flags&1||found.size>20*1024*1024||found.local+30>bytes.length||v.getUint32(found.local,true)!==0x04034b50)throw new Error('사용할 수 있는 roads_graph.bin 파일이 없어요.');
  const start=found.local+30+v.getUint16(found.local+26,true)+v.getUint16(found.local+28,true),end=start+found.compressed;
  if(end>bytes.length)throw new Error('손상된 ZIP 파일이에요.');
  let raw;
  if(found.method===0)raw=bytes.subarray(start,end);
  else if(found.method===8){
    try{
      const reader=new Blob([bytes.subarray(start,end)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[];let size=0;
      while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>found.size||size>20*1024*1024){await reader.cancel();throw new Error('size');}chunks.push(value);}
      raw=new Uint8Array(size);let at=0;for(const part of chunks){raw.set(part,at);at+=part.length;}
    }catch{throw new Error('ZIP을 읽지 못했어요. 압축을 풀고 roads_graph.bin 파일을 선택해 주세요.');}
  }else throw new Error('ZIP 압축 방식이 지원되지 않아요.');
  if(raw.length!==found.size||crc32(raw)!==found.crc)throw new Error('ZIP 그래프 파일의 무결성 검사에 실패했어요.');
  return parseMoreadoreBinary(raw);
}
