// Artist workflow, not part of the Vercel build. Blender 4.x must be installed.
import {mkdir,access,mkdtemp,readFile,writeFile,rm,rename} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {decodeHorse} from '../src/webgl.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const models={
 source:{script:'create_source_mesh.py',blend:'source_mesh.blend',output:'source-mesh.js',key:'SOURCE_MESH'},
 classic:{script:'create_classic_mesh.py',blend:'classic_mesh.blend',output:'classic-mesh.js',key:'CLASSIC_MESH'},
 full:{script:'create_horse_mesh.py',blend:'horse_mesh.blend',output:'horse-mesh.js',key:'HORSE_MESH'},
};
const [action,variant='source',customPath]=process.argv.slice(2);
const model=models[variant];
if(!model||!['edit','export'].includes(action))throw new Error('Use npm run model:edit -- source|classic|full or npm run model:export -- source|classic|full [file.blend]');
const folder=join(root,'assets','model'),work=join(folder,'workbench',variant),blend=join(work,model.blend);
const blender=process.env.BLENDER_PATH||'blender';
function run(args){
 const result=spawnSync(blender,args,{stdio:'inherit'});
 if(result.error)throw new Error('Cannot run Blender. Install Blender 4.x and set BLENDER_PATH if needed.',{cause:result.error});
 if(result.status!==0)throw new Error('Blender failed; no runtime model was replaced.');
}
async function exists(p){try{await access(p);return true;}catch{return false;}}
if(action==='edit'){
 if(await exists(blend)){console.log('Editable file already exists (not overwritten):',blend);process.exit(0);}
 await mkdir(work,{recursive:true});
 run(['-b','-t','4','--python-exit-code','1','-P',join(folder,model.script),'--',work,'--no-preview']);
 if(!await exists(blend))throw new Error('Blender did not create the expected project');
 console.log('\nOpen this file in Blender:',blend,'\nEdit, save, then run: npm run model:export -- '+variant);
}else{
 const input=customPath?resolve(customPath):blend;
 if(!await exists(input))throw new Error('Cannot find '+input+'. Run model:edit first or supply an existing .blend.');
 const temp=await mkdtemp(join(tmpdir(),'horse-model-'));
 const staged=join(root,'src','.'+model.output+'.tmp'),output=join(root,'src',model.output);
 try{
  const generated=join(temp,'export.mjs');
  run(['-b',input,'-t','4','--python-exit-code','1','-P',join(folder,'export_mesh.py'),'--',generated,variant]);
  const data=(await import(pathToFileURL(generated).href))[model.key];
  const {vertices,indices}=decodeHorse(data);
  if(!data.vertexCount||data.vertexCount>=65536||!data.indexCount||indices.length%3||
    !vertices.every(Number.isFinite)||indices.some(i=>i>=data.vertexCount))throw new Error('Invalid exported mesh; original model kept.');
  await writeFile(staged,await readFile(generated));await rename(staged,output);
  console.log('Updated '+model.output+'. Preview with npm run dev; test and commit the generated JS when happy.');
 }finally{await rm(staged,{force:true});await rm(temp,{recursive:true,force:true});}
}
