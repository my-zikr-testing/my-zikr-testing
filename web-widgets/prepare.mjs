import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {assemble} from './assemble.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const dest='web-widgets/build/';
const read=p=>readFileSync(p,'utf8');
const sha=(text,base64)=>createHash('sha256').update(text).digest(base64?'base64':'hex');
mkdirSync(dest,{recursive:true});
for(const [path,data] of Object.entries(assemble(read,sha))){
 writeFileSync(dest+path,data);
 console.log(path,sha(data));
}
for(const path of ['assets/immutable','icons'])cpSync(path,dest+path,{recursive:true});
