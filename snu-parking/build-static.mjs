import {mkdir,copyFile,rm,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'dist');
await rm(out,{recursive:true,force:true});await mkdir(path.join(out,'data'),{recursive:true});
const html=await readFile(path.join(root,'index.html'),'utf8'),visited=new Set();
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
console.log('Static site ready: '+out);
