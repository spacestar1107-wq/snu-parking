import {mkdir,copyFile,rm,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'dist');
await rm(out,{recursive:true,force:true});await mkdir(path.join(out,'data'),{recursive:true});
let html=await readFile(path.join(root,'index.html'),'utf8');const visited=new Set();
async function moduleFile(relative){
  if(visited.has(relative))return;visited.add(relative);
  const source=path.join(root,relative),content=await readFile(source,'utf8');
  await mkdir(path.dirname(path.join(out,relative)),{recursive:true});await copyFile(source,path.join(out,relative));
  for(const match of content.matchAll(/from\s+['"](\.[^'"]+)['"]/g)){
    const resolved=path.normalize(path.join(path.dirname(relative),match[1].split('?')[0]));
    if(resolved.startsWith('..')||path.isAbsolute(resolved))throw new Error('Browser dependency outside app');await moduleFile(resolved);
  }
}
for(const match of html.matchAll(/<script type="module" src="([^"]+)"/g))await moduleFile(match[1].split('?')[0]);
for(const name of ['index.html','style.css'])await copyFile(path.join(root,name),path.join(out,name));
for(const name of ['parking.json','parking-positions.json','destinations.json','campus-graph.zip'])await copyFile(path.join(root,'data',name),path.join(out,'data',name));
await mkdir(path.join(out,'assets'),{recursive:true});
await copyFile(path.join(root,'assets/parking-car.png'),path.join(out,'assets/parking-car.png'));
// Cache the unmodified official symbol locally in the published artifact.
// Keep the official remote URL as a fallback if the upstream site is unavailable.
const symbol='https://identity.snu.ac.kr/webdata/uploads/identity/image/2021/06/page-1-01.png';
try{
  const response=await fetch(symbol,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'Mozilla/5.0','Referer':'https://identity.snu.ac.kr/ui/1'}});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length>3000000||!Buffer.from(bytes.subarray(0,8)).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('Invalid logo image');
  await mkdir(path.join(out,'assets'),{recursive:true});await writeFile(path.join(out,'assets/snu-symbol.png'),bytes);
  html=html.replaceAll(symbol,'./assets/snu-symbol.png').replace('https://www.snu.ac.kr/favicon.ico','./assets/snu-symbol.png');
  await writeFile(path.join(out,'index.html'),html);console.log('Official SNU symbol bundled: '+bytes.length+' bytes');
}catch(error){console.log('Official SNU symbol uses remote fallback: '+error.message);}
console.log('Static site ready: '+out);
