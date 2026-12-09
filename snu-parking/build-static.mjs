import {mkdir,copyFile,rm,readFile} from 'node:fs/promises';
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
for(const name of ['snu-logo.png','parking-lot.png'])await copyFile(path.join(root,'assets',name),path.join(out,'assets',name));
if(!process.argv.includes('--skip-font-download')){
  const {spawnSync}=await import('node:child_process');
  const fonts=spawnSync('python3',[path.join(root,'prepare-fonts.py'),path.join(out,'assets/fonts')],{stdio:'inherit'});
  if(fonts.status!==0)throw new Error('Web font packaging failed');
}
console.log('Static site ready: '+out);
