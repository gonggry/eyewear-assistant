import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {RULE_VERSION} from '../src/engine/index.mjs';
await build({entryPoints:['src/browser.mjs'],bundle:true,format:'iife',target:'es2020',outfile:'js/rules.js',
  banner:{js:'/* Generated from src/ by npm run build. Do not edit this bundle. */'},legalComments:'none'});
await build({entryPoints:['src/model-browser.mjs'],bundle:true,format:'iife',target:'es2020',outfile:'js/llm.js',banner:{js:'/* Generated from src/model. Do not edit. */'}});
for(const file of ['index.html','js/app.js','js/ui.js','js/youth.js']){
  const before=readFileSync(file,'utf8'),after=before.replace(/\d{8}-ui\d+/g,RULE_VERSION);
  if(before!==after)writeFileSync(file,after);
}
writeFileSync('version.json',JSON.stringify({version:RULE_VERSION},null,2)+'\n');
console.log('Built '+RULE_VERSION);
