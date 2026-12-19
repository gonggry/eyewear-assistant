import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate} from '../src/engine/index.mjs';
import {preflight} from '../src/engine/preflight.mjs';
import {validate} from '../src/engine/profile.mjs';
import {firstPairPrompt,preflightPrompt} from '../src/preflight-prompt.mjs';
import {current} from '../src/engine/selection.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
import {gunzipSync} from 'node:zlib';
const products=JSON.parse(gunzipSync(readFileSync(new URL('../js/data/products.json.gz',import.meta.url)))).products;
const base={age:8,firstPair:true,dilated:'yes',professionalConfirmed:true,pd:54,budget:800,prescribedDesign:'single',scenes:['study'],right:{sph:-2,cyl:0},left:{sph:-2,cyl:0}};

test('every supported age is blocked before product selection for first-pair no, unknown or absent dilation, even when confirmed',()=>{
  for(let age=3;age<=17;age++)for(const dilated of ['no','unknown',undefined,'invalid'])for(const professionalConfirmed of [false,true]){
    const input={...base,age,dilated,professionalConfirmed,recordImported:true,recordType:'prescription',doctorException:true};
    const d=evaluate(input,products);
    assert(!d.canCompare&&!d.canRecommend,`${age}/${dilated}/${professionalConfirmed}`);
    assert(d.alerts.some(x=>x.kind==='first-pair-examination'&&x.blocksRecommendation));
    assert.equal(d.lens.displayCandidates.length,0);assert.equal(current(d),null);assert.equal(d.storeScript.length,0);
    for(const stage of [1,2,3]){
      const check=preflight(input,products,{stage});assert(check.blocked);assert.equal(check.issues[0].id,'dilateField');
      const prompt=preflightPrompt(check,input);assert.equal(prompt.targetId,'dilateField');assert(!prompt.messages.some(x=>x.includes('如果医生已确认')));
    }
  }
});

test('already dilated still requires final prescription confirmation; repeat fitting retains its own confirmation gate',()=>{
  assert(preflight({...base,professionalConfirmed:false},products,{stage:2}).blocked);
  assert.equal(preflight({...base,professionalConfirmed:false},products,{stage:2}).issues[0].id,'professionalConfirmed');
  assert(evaluate(base,products).canRecommend);
  for(const dilated of ['no','unknown',undefined]){
    const repeat={...base,firstPair:false,dilated};assert(evaluate(repeat,products).canRecommend);
    assert(!evaluate({...repeat,professionalConfirmed:false},products).canCompare);
  }
});

test('default unknown is stopped on basic information without requiring examination values or a budget',()=>{
  const input={age:4,firstPair:true,dilated:'unknown',left:{},right:{}};
  const check=preflight(input,products,{stage:1});assert(check.blocked);assert.equal(check.issues[0].id,'dilateField');
  assert(!preflight({...input,dilated:'yes'},products,{stage:1}).blocked);
  const prompt=firstPairPrompt(input);assert.equal(prompt.targetId,'dilateField');assert(prompt.messages.some(x=>x.includes('本工具暂不生成')));
});

test('basic Next and step jumps use the actual first-pair gate and recover only after dilation status changes',()=>{
  const source=read('js/app.js'),start=source.indexOf('  function next(n)'),end=source.indexOf('  async function loadData()',start);
  const input={age:4,firstPair:true,dilated:'unknown',left:{},right:{}},state={step:1,products},prompts=[],steps=[];
  const next=new Function('state','profile','showErrors','errorsFor','EyeRules','showPreflight','clearErrors','goStep','cancelRequests',source.slice(start,end)+'return next;')(
    state,()=>input,errors=>errors.length>0,validate,{preflight},x=>prompts.push(x),()=>{},n=>steps.push(n),()=>{});
  for(const target of [2,3,4])next(target);
  assert.equal(steps.length,0);assert.equal(prompts.length,3);assert(prompts.every(x=>x.issues[0].id==='dilateField'));
  input.dilated='yes';next(2);assert.deepEqual(steps,[2]);
});

test('final generation cannot bypass the examination gate with a checked confirmation or an edited sample',async()=>{
  const source=read('js/app.js'),start=source.indexOf('  async function compute()'),end=source.indexOf('  let foldSeq',start);
  for(const sample of [false,true]){
    const state={ready:true,computing:false,editing:true,sample,products,step:3},prompts=[];
    const compute=new Function('state','profile','showErrors','errorsFor','EyeRules','showPreflight',source.slice(start,end)+'return compute;')(
      state,()=>({...base,dilated:'no'}),errors=>errors.length>0,validate,{preflight},x=>prompts.push(x));
    await compute();assert.equal(state.step,3);assert.equal(state.computing,false);assert.equal(prompts[0].issues[0].id,'dilateField');
  }
});

test('historical examination errors belong to the examination step, and never block basic information',()=>{
  const input={...base,lastSphL:-1.5,lastExamMonths:null};
  assert(!preflight(input,products,{stage:1}).blocked);
  const result=preflight(input,products,{stage:2});assert(result.blocked);assert.equal(result.issues[0].id,'lastMonths');
  const fixed={...input,lastExamMonths:12};assert(!preflight(fixed,products,{stage:2}).blocked);
  assert.equal(evaluate(fixed,products).profile.progression,.5);
});
