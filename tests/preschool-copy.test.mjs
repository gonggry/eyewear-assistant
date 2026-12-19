import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate} from '../src/engine/index.mjs';
import {normalize} from '../src/engine/profile.mjs';
import {current,selectLens,selectFrame,snapshot} from '../src/engine/selection.mjs';
import {prepareQuestion,fallbackQuestion,validateAnswer,answerMessages} from '../src/engine/questions.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
import {gunzipSync} from 'node:zlib';
const products=JSON.parse(gunzipSync(readFileSync(new URL('../js/data/products.json.gz',import.meta.url)))).products;
const w={};for(const file of ['rules','youth'])new Function('window',read('js/'+file+'.js'))(w);
const profile={age:4,firstPair:true,dilated:'yes',pd:51,budget:800,scenes:['study'],prescribedDesign:'single',right:{sph:-3.5,cyl:-.25,axis:180},left:{sph:-3.75,cyl:-.5,axis:175}};

test('preschool unconfirmed data has no candidates or current purchase selection',()=>{
  for(const age of [3,4,5])for(const recordType of ['unknown','machine']){
    const d=evaluate({...profile,age,recordType,recordImported:recordType==='machine'},products);
    assert.equal(d.status,'professional-review');assert(!d.canCompare);assert(!d.canRecommend);
    assert.equal(d.lens.matches.length,0);assert.equal(current(d),null);assert.equal(d.storeScript.length,0);
    assert(d.alerts.some(a=>a.kind==='early-myopia'&&!a.blocksRecommendation));
    const html=w.YouthUI.comparison(d,normalize({...profile,age}),d.lens.displayCandidates,()=> '');
    assert(!/系统首选|首选理由/.test(html));
  }
});

test('professional confirmation unlocks eligible preschool matches; other clinical blocks remain',()=>{
  const confirmed=evaluate({...profile,professionalConfirmed:true},products);
  assert.equal(confirmed.status,'reference');assert(confirmed.canRecommend);assert(current(confirmed));
  for(const extra of [{left:{sph:-.5,cyl:0}},{vaType:'best',right:{...profile.right,va:.3}},{left:{sph:-3.75,cyl:null}}]){
    const d=evaluate({...profile,professionalConfirmed:true,...extra},products);
    assert(!d.canCompare);assert(!d.canRecommend);assert.equal(d.lens.matches.length,0);assert.equal(current(d),null);
  }
  assert(!evaluate({...profile,age:8,professionalConfirmed:false},products).canCompare);
});

test('preschool defocus lenses require documented age eligibility; unknown ages remain reference-only',()=>{
  const lens={isFrame:false,category:'离焦',design:'非球面',material:'PC',index:1.59,priceMin:700,priceMax:850,price:775,sphMin:-6,sphMax:0,cylMax:2,audience:'儿童',scenes:['study'],source:'测试资料'};
  const catalogue=[{...lens,sku:'valid',name:'年龄范围明确',ageMin:3,ageMax:5},{...lens,sku:'older',name:'六岁起适用',ageMin:6,ageMax:16},{...lens,sku:'unknown',name:'年龄未记录'}];
  const d=evaluate({...profile,budget:1000,professionalConfirmed:true,prescribedDesign:'defocus'},catalogue);
  assert.deepEqual(d.lens.matches.map(x=>x.sku),['valid']);
  assert(d.lens.configurationReferences.some(x=>x.sku==='unknown'&&x.suitability.agePending));
  assert(!d.lens.configurationReferences.some(x=>x.sku==='older'));
  assert(w.YouthUI.comparison(d,normalize(profile),d.lens.displayCandidates,()=> '').includes('适用年龄资料待核对'));
});

test('confirmed preschool selections, copied prices and evidence follow the current pairing',()=>{
  const p={...profile,professionalConfirmed:true},d=evaluate(p,products),frame=d.frame.recommendations[0],lens=d.lens.matches.at(-1);
  assert(selectLens(d,frame.key,lens.sku));selectFrame(d,frame.key);
  const pick=current(d),copy=w.YouthUI.copyPlan(d,normalize(profile));
  assert(!copy.includes('待处方确认'));assert(copy.includes(w.YouthUI.lensTitle(lens)));
  assert(copy.includes(`¥${pick.cost.totalMin}–${pick.cost.totalMax}`));
  assert(!snapshot(d).comparisonOnly);assert.equal(snapshot(d).canRecommend,true);
  const context=prepareQuestion('为什么推荐这种镜架？',d,products);
  assert(context.evidence.some(x=>x.id==='frame-current'));
  assert(JSON.stringify(answerMessages(context)).includes('配镜数据专业确认 已确认'));
});

test('shopping copies preserve exact original examination fields and omit verbose explanations',()=>{
  const p={...profile,age:8,budget:1500,professionalConfirmed:true,prescribedDesign:'defocus',right:{sph:0,cyl:-1.37,axis:114},left:{sph:-.37,cyl:-.5,axis:70}};
  const d=evaluate(p,products),copy=w.YouthUI.copyPlan(d,normalize(p));
  for(const text of ['-0.37D','-1.37D','70°','114°','51 mm','镜架：','镜片：','整副合计（参考）：','到店核对：'])assert(copy.includes(text),text);
  for(const text of ['佩戴感受','外观质感','鼻梁贴合','选择原因','资料来源','价格依据','官方指导价'])assert(!copy.includes(text),text);
  assert.equal(copy.split('到店核对：').length-1,1);assert(copy.split('\n').length<=12);assert(copy.length<650);
  const positive=normalize({...p,left:{sph:-1,cyl:1.5,axis:20}});
  const original=w.YouthUI.copyPlan(d,positive);assert(original.includes('球镜 -1.00D，散光 +1.50D，轴位 20°'));
});
