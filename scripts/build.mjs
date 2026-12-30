import {mkdir,readFile,writeFile,readdir,cp,rm} from 'node:fs/promises';
const {version}=JSON.parse(await readFile('package.json','utf8'));
await rm('public',{recursive:true,force:true});
await mkdir('public',{recursive:true});
const html=await readFile('index.html','utf8');
// Immutable version-specific module URLs prevent a browser from mixing old
// application/animation modules with fresh CSS after a Vercel deployment.
await writeFile('public/index.html',html.replace('<html lang="vi">','<html lang="vi" data-version="'+version+'">').replace(/(\.\/src\/(?:app\.js|style\.css))"/g,'$1?v='+version+'"'));
await cp('src','public/src',{recursive:true,filter:path=>!/(?:horse|source)-mesh\.js$/.test(path)});
for(const name of await readdir('public/src')){
 if(!name.endsWith('.js'))continue;
 const path='public/src/'+name,source=await readFile(path,'utf8');
 const rewritten=source.replace(/((?:from|import)\s*['"])(\.\/[\w.-]+\.js)(['"])/g,'$1$2?v='+version+'$3');
 if(rewritten!==source)await writeFile(path,rewritten);
}
