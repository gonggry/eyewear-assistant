import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
mkdirSync('exports',{recursive:true});
for (const name of ['products','kb']) {
 const data=JSON.parse(gunzipSync(readFileSync('js/data/'+name+'.json.gz')));
 writeFileSync('exports/'+name+'.json',JSON.stringify(data,null,2)+'\n');
 console.log(name,data.count);
}
