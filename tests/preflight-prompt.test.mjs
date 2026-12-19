import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preflight} from '../src/engine/preflight.mjs';
import {preflightPrompt} from '../src/preflight-prompt.mjs';
import {gunzipSync} from 'node:zlib';
const products=JSON.parse(gunzipSync(readFileSync(new URL('../js/data/products.json.gz',import.meta.url)))).products;
const base={age:8,firstPair:false,professionalConfirmed:false,dilated:'unknown',budget:800,pd:54,scenes:['study','sport'],right:{sph:-2.5,cyl:0},left:{sph:-2.25,cyl:0}};

test('all ages and first-pair states require explicit professional confirmation',()=>{
  for(const dilated of ['no','unknown']){
    const first={...base,firstPair:true,dilated};assert(preflight(first,products,{stage:2}).blocked);
    assert(preflight({...first,professionalConfirmed:true},products,{stage:2}).blocked);
    assert(preflight({...base,dilated},products,{stage:2}).blocked);
  }
  assert(preflight({...base,firstPair:true,dilated:'yes'},products,{stage:2}).blocked);
  assert(preflight({...base,recordImported:true},products,{stage:2}).blocked);
  for(const firstPair of [false,true])assert(preflight({...base,firstPair,professionalConfirmed:true,right:{sph:'',cyl:0}},products,{stage:2}).blocked);
  assert(preflight({...base,age:4,firstPair:true},products,{stage:2}).blocked);
});

test('confirmation prompt states the cause, conditional action and exact destination without changing the input',()=>{
  const input={...base,firstPair:true,dilated:'yes'},snapshot=JSON.stringify(input),result=preflight(input,products,{stage:2});
  const prompt=preflightPrompt(result,input);assert.equal(prompt.targetId,'professionalConfirmed');assert.equal(prompt.actionLabel,'去核对确认项');
  assert(prompt.messages.some(x=>x.includes('如果')&&x.includes('核对原单')&&x.includes('尚未确认')));
  assert.equal(JSON.stringify(input),snapshot);assert(preflight(input,products,{stage:2}).blocked);
});

test('missing fields and incompatible catalogues point to the actual field and keep their blocking status',()=>{
  const missing=preflight({...base,left:{sph:'',cyl:0}},products,{stage:2}),prompt=preflightPrompt(missing,base);
  assert.equal(prompt.targetId,'lSph');assert(prompt.messages.some(x=>x.includes('左眼球镜')));assert.equal(prompt.actionLabel,'返回填写');
  const unavailable=preflight({...base,professionalConfirmed:true,prescribedDesign:'defocus'},products.filter(x=>x.category==='单光'),{stage:2});
  assert(unavailable.blocked);assert.equal(preflightPrompt(unavailable).targetId,'prescribedDesign');
});

test('budget prompts can guide adjustment and a valid new budget clears the same rule',()=>{
  const result=preflight({...base,professionalConfirmed:true,budget:100},products,{stage:3});assert(result.blocked);
  const prompt=preflightPrompt(result,base);assert.equal(prompt.targetId,'budget');assert.equal(prompt.actionLabel,'调整预算');assert(prompt.messages.length);
  assert(!preflight({...base,professionalConfirmed:true},products,{stage:3}).blocked);
});
