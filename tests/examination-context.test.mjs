import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate} from '../src/engine/index.mjs';
import {prepareQuestion,answerMessages,validateAnswer,fallbackQuestion} from '../src/engine/questions.mjs';
import {gunzipSync} from 'node:zlib';
const products=JSON.parse(gunzipSync(readFileSync(new URL('../js/data/products.json.gz',import.meta.url)))).products;
const input={age:12,firstPair:false,professionalConfirmed:true,dilated:'yes',budget:2500,pd:58,scenes:['study','reading'],right:{sph:2.5,cyl:-.5,axis:114},left:{sph:2,cyl:-.75,axis:70}};
const response=(answer,evidenceIds)=>JSON.stringify({answer,evidenceIds});
const question=(q,p=input,session=null)=>prepareQuestion(q,evaluate(p,products),products,session);

test('every question receives the actual examination, including frame and lens comparison questions',()=>{
  for(const q of ['远视眼要怎么控制','这几款最主要的区别是什么？','为什么推荐这种镜架？','我不是远视吗？']){
    const c=question(q),payload=JSON.parse(answerMessages(c).at(-1).content),rx=payload.evidence.find(x=>x.id==='prescription');
    assert(rx);for(const value of ['+2.00D','+2.50D','-0.75D','-0.50D','70°','114°','58 mm'])assert(rx.text.includes(value),value);
    assert.equal(payload.examination.left.original.sph,2);assert.equal(payload.examination.right.original.axis,114);
    assert(payload.evidence.find(x=>x.id==='refraction-context').text.includes('远视参考'));
  }
});

test('explicit hyperopia follow-ups replace an old lens topic and retain the entered data',()=>{
  const first=question('这几款最主要的区别是什么？'),second=question('我不是远视吗？',input,first.session);
  assert(second.subjects.includes('refraction'));assert(!second.subjects.includes('lenses'));
  assert(second.requiredEvidenceIds.includes('prescription'));
  const text=fallbackQuestion(second);assert(text.includes('+2.00D'));assert(text.includes('远视参考'));
  const good=response('你填写的左眼球镜是+2.00D，右眼球镜是+2.50D，页面按远视参考整理；需要结合完整检查确认配镜处方。',['prescription']);
  assert(validateAnswer(good,second).ok);
});

test('answers cannot deny entered spheres, cylinders or axes, including genuine zero values',()=>{
  const c=question('我不是远视吗？');
  for(const text of ['本轮没有提供具体屈光度数，所以不知道远视多少度。','本轮资料没有给出验光结果。','你没有提供左眼球镜。','右眼柱镜没有填写。','未提供左眼轴位。']){
    assert.equal(validateAnswer(response(text,['prescription']),c).reason,'known-examination-denied',text);
  }
  const zero=question('散光是多少？',{...input,right:{sph:0,cyl:0},left:{sph:0,cyl:0}});
  assert.equal(validateAnswer(response('你没有提供散光数值。',['prescription']),zero).reason,'known-examination-denied');
  assert(zero.evidence.find(x=>x.id==='prescription').text.includes('不适用（无散光）'));
});

test('missing examination items remain missing; positive cylinders preserve the original prescription',()=>{
  const incomplete=question('散光是多少？',{...input,right:{sph:2.5,cyl:null},left:{sph:2,cyl:null}});
  assert(incomplete.evidence.find(x=>x.id==='prescription').text.includes('柱镜（散光）未填写'));
  assert(validateAnswer(response('散光未填写，请核对原单。',['prescription']),incomplete).ok);
  const positive=question('我不是远视吗？',{...input,left:{sph:1,cyl:1.5,axis:20}});
  assert(positive.evidence.find(x=>x.id==='prescription').text.includes('左眼球镜 +1.00D，柱镜（散光）+1.50D，轴位 20°'));
});

test('hyperopia comparisons reject irrelevant myopia-control filler and internal field names',()=>{
  const c=question('这几款最主要的区别是什么？'),ids=c.requiredEvidenceIds;
  assert.equal(validateAnswer(response('这几款不能防控近视。',ids),c).reason,'irrelevant-myopia-context');
  assert.equal(validateAnswer(response('confirmation里写明需要核对。',ids),c).reason,'internal-field-leak');
  const explicit=question('远视和近视防控镜片有什么区别？');
  assert.notEqual(validateAnswer(response('近视防控需结合专业建议。',explicit.requiredEvidenceIds),explicit).reason,'irrelevant-myopia-context');
});

test('simulated budgets and returning to live keep the same examination without old-session contamination',()=>{
  const d=evaluate(input,products),first=prepareQuestion('如果预算改为3000元呢？',d,products);
  const follow=prepareQuestion('我不是远视吗？',d,products,first.session);
  assert.equal(follow.examination.budget,3000);assert.equal(follow.examination.left.original.sph,2);
  const updated=evaluate({...input,left:{...input.left,sph:3}},products);
  const next=prepareQuestion('我不是远视吗？',updated,products,follow.session);
  assert.equal(next.examination.left.original.sph,3);assert.equal(next.examination.budget,2500);
});
