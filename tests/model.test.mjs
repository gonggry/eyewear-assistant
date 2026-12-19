import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createModelAdapter} from '../src/model/adapter.mjs';
import {validatePrescription} from '../src/model/ocr.mjs';
const env=create=>({APP_CONFIG:{cloud:{endpoint:'https://example.invalid',publishableKey:'mock'},model:'primary',fallbackModels:[{model:'backup'}]},WorkBuddyCloud:{createWorkBuddyCloud:()=>({llm:{chat:{completions:{create}}}})}});
test('A26/A37 partial first-model failure never contaminates complete backup answer',async()=>{
  const calls=[];const adapter=createModelAdapter(env(async function*({model}){calls.push(model);yield {choices:[{delta:{content:model==='primary'?'old partial':'new complete'}}]};if(model==='primary')throw Error('failed');}));
  const text=await adapter.complete([{role:'system',content:'test'}]);assert.equal(text,'new complete');assert.deepEqual(calls,['primary','backup']);
});
test('A26 cancellation aborts a hung iterator and allows another request',async()=>{
  const adapter=createModelAdapter(env(()=>({[Symbol.asyncIterator](){return this;},next:()=>new Promise(()=>{})}))),controller=new AbortController();
  const request=adapter.complete([{role:'system',content:'test'}],{signal:controller.signal,timeoutMs:1000});controller.abort();await assert.rejects(request,/取消/);
});
test('A04/A32 machine extraction is accepted; zero stays zero and no missing value guessed',()=>{
  const data={ok:true,isPrescription:false,right:{sph:-2,cyl:0,axis:null,va:null},left:{sph:-3,cyl:-.5,axis:90,va:null},pd:null,pdRight:29,pdLeft:30};
  const result=validatePrescription(data);assert.equal(result.right.cyl,0);assert.equal(result.pd,null);assert.equal(result.right.va,null);
  assert.throws(()=>validatePrescription({...data,right:{...data.right,sph:'-'}}));
});

test('A26 empty and length-limited attempts do not leak an unfinished answer',async()=>{
  for(const mode of ['empty','long','truncated']){
    const adapter=createModelAdapter(env(async function*({model}){
      if(model==='backup'){yield {choices:[{delta:{content:'complete'}}]};return;}
      if(mode==='long')yield {choices:[{delta:{content:'x'.repeat(30)}}]};
      if(mode==='truncated')yield {choices:[{delta:{content:'partial'},finish_reason:'length'}]};
    }));
    assert.equal(await adapter.complete([{role:'system',content:'test'}],{maxChars:20}),'complete');
  }
});

test('A26 whole request has a deadline and releases a stalled provider',async()=>{
  const adapter=createModelAdapter(env(()=>({[Symbol.asyncIterator](){return this;},next:()=>new Promise(()=>{})})));
  await assert.rejects(adapter.complete([{role:'system',content:'test'}],{timeoutMs:15}),/超时/);
});
