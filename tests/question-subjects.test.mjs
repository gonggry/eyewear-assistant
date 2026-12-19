import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate} from '../src/engine/index.mjs';
import {selectFrame} from '../src/engine/selection.mjs';
import {prepareQuestion,fallbackQuestion,answerMessages,validateAnswer} from '../src/engine/questions.mjs';
import {gunzipSync} from 'node:zlib';
const products=JSON.parse(gunzipSync(readFileSync(new URL('../js/data/products.json.gz',import.meta.url)))).products;
const base={age:12,firstPair:false,professionalConfirmed:true,pd:58,budget:800,scenes:['study','sport'],right:{sph:-2.5,cyl:0},left:{sph:-2.25,cyl:0}};
const context=(q,input=base)=>prepareQuestion(q,evaluate(input,products),products);
const response=(answer,evidenceIds)=>JSON.stringify({answer,evidenceIds});

test('frame and accessory shortcuts retain their own reasons when a model response is unavailable',()=>{
  const frame=context('为什么推荐这种镜架？'),accessories=context('这些配件为什么适合孩子？');
  const a=fallbackQuestion(frame),b=fallbackQuestion(accessories);
  assert.notEqual(a,b);
  assert.match(a,/TR90/);assert.match(a,/鼻梁|承托/);assert.match(a,/12/);
  assert.match(b,/眼镜固定带/);assert.match(b,/体育活动/);assert.match(b,/日常防滑/);
  for(const text of [a,b])assert.doesNotMatch(text,/蔡司|715|自由环面/);
});

test('answer evidence focuses on the question and excludes unrelated lens pricing',()=>{
  for(const q of ['为什么推荐这种镜架？','这些配件为什么适合孩子？']){
    const c=context(q),payload=JSON.parse(answerMessages(c).at(-1).content);
    assert(payload.requiredEvidenceIds.length);
    assert(!payload.evidence.some(x=>['selected','cost','reason'].includes(x.id)));
    assert(payload.evidence.some(x=>payload.requiredEvidenceIds.includes(x.id)));
  }
  const c=context('这种镜架多少钱？'),payload=JSON.parse(answerMessages(c).at(-1).content);
  assert(payload.evidence.some(x=>x.id==='cost'));
});

test('a lens-only answer cannot satisfy a frame or accessory question',()=>{
  const frame=context('为什么推荐这种镜架？'),accessories=context('这些配件为什么适合孩子？');
  const generic=response('当前镜片按双眼完整数据核对加工范围。',['reason']);
  assert.equal(validateAnswer(generic,frame).ok,false);
  assert.equal(validateAnswer(generic,accessories).ok,false);
  assert.equal(validateAnswer(response('轻量塑料 / TR90先比较儿童尺寸与鼻梁承托，日常上课和体育活动时留意稳固贴合。',['frame-reason']),frame).ok,true);
  assert.equal(validateAnswer(response('眼镜固定带对应已填写的体育活动，用于日常防滑；碰撞运动仍需成套运动护目镜，已有合适用品可继续使用。',['accessory-sport-strap']),accessories).ok,true);
});

test('a myopia answer may use the known age without a redundant profile citation',()=>{
  const c=context('需要考虑离焦镜片吗？');
  const answer='孩子12岁，是否选离焦镜片要结合近视进展和检查结果与专业人员讨论。';
  assert.equal(validateAnswer(response(answer,['myopia-context']),c).ok,true);
  const invented=validateAnswer(response(answer.replace('12岁','13岁'),['myopia-context']),c);
  assert.equal(invented.ok,false);
  assert.equal(invented.reason,'unsupported-number');
});

test('short follow-ups keep the last subject; an explicit subject switches it',()=>{
  const d=evaluate(base,products),first=prepareQuestion('这些配件为什么适合孩子？',d,products);
  const follow=prepareQuestion('那为什么适合我家孩子？',d,products,first.session);
  assert.match(fallbackQuestion(follow),/眼镜固定带/);
  assert.doesNotMatch(fallbackQuestion(follow),/自由环面/);
  const next=prepareQuestion('那镜架呢？',d,products,follow.session);
  assert.match(fallbackQuestion(next),/TR90/);
  assert.match(fallbackQuestion(prepareQuestion('需要考虑离焦镜片吗？',d,products,next.session)),/近视管理|离焦/);
});

test('manual frame selection changes the reasons and never silently returns to the first frame',()=>{
  const d=evaluate(base,products),titanium=d.frame.recommendations.find(x=>x.key==='titanium');
  assert(titanium);selectFrame(d,titanium.key);
  const c=prepareQuestion('为什么推荐这种镜架？',d,products),text=fallbackQuestion(c);
  assert.match(text,/纯钛/);assert.match(text,/可调鼻托|鼻托调节/);assert.doesNotMatch(text,/TR90/);
});

test('both selected accessories are supported and changed hypothetical scenes use new accessory facts',()=>{
  const input={...base,scenes:['study','sport','outdoor']},d=evaluate(input,products);
  const first=prepareQuestion('这些配件为什么适合孩子？',d,products);
  assert.match(fallbackQuestion(first),/眼镜固定带/);assert.match(fallbackQuestion(first),/可拆卸夹片/);
  assert.equal(validateAnswer(response('眼镜固定带用于日常防滑。',['accessory-sport-strap']),first).ok,false);
  const next=prepareQuestion('如果取消体育运动，这些配件还需要吗？',d,products,first.session);
  assert.match(fallbackQuestion(next),/可拆卸夹片/);
  assert(!next.evidence.some(x=>x.id==='accessory-sport-strap'));
  assert.deepEqual(d.input.scenes,['study','sport','outdoor']);
});

test('frame and accessory reasons can be requested together without losing either subject',()=>{
  const text=fallbackQuestion(context('为什么推荐这种镜架和这些配件？'));
  assert.match(text,/TR90/);assert.match(text,/眼镜固定带/);
});

test('blocked recommendations do not invent a current frame or selected accessories',()=>{
  const text=fallbackQuestion(context('这些配件为什么适合孩子？',{...base,firstPair:true,dilated:'no',professionalConfirmed:false}));
  assert.match(text,/尚未|没有|暂无/);assert.doesNotMatch(text,/眼镜固定带/);
});

test('plain displayed history is data, never a conflicting assistant response-format example',()=>{
  const c=context('这些配件为什么适合孩子？'),history=Array.from({length:8},(_,i)=>({role:i%2?'assistant':'user',content:'旧对话'+i}));
  const messages=answerMessages(c,history),payload=JSON.parse(messages.at(-1).content);
  assert.deepEqual(messages.map(x=>x.role),['system','user']);
  assert.equal(payload.recentConversation.length,6);
  assert.deepEqual(payload.recentConversation[0],{role:'user',text:'旧对话2'});
  assert.match(payload.historyScope,/本轮evidence/);
  assert(payload.requiredEvidenceIds.includes('accessory-sport-strap'));
});
