import {mkdir,copyFile,rm,readdir,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url));
const out=path.join(root,'dist');
await rm(out,{recursive:true,force:true});await mkdir(path.join(out,'data'),{recursive:true});
for(const name of await readdir(root)){
  if(name==='index.html'||name==='style.css'||name.endsWith('.js')||(name.endsWith('.mjs')&&!name.endsWith('.test.mjs')&&!['build-static.mjs','build-parking-positions.mjs','import-parking-positions.mjs'].includes(name)))await copyFile(path.join(root,name),path.join(out,name));
}
for(const name of ['parking.json','parking-positions.json','destinations.json','campus-graph.zip'])await copyFile(path.join(root,'data',name),path.join(out,'data',name));
console.log('Static site ready: '+out);
