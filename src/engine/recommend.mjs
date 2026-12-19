import {quote,admitBudgetPairs,isOfficialOnly} from './pricing.mjs';
import {assessCatalog} from './catalog.mjs';
import {brandKey,seriesKey,photochromic,productFeatures} from './catalog-labels.mjs';
export const compareRank=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]-b[i];}return 0;};
function compare(a,b,p){return compareRank(a.lens.suitabilityRank,b.lens.suitabilityRank)
  || b.frame.score-a.frame.score
  || (p.framePref==='cheap'?a.cost.totalMax-b.cost.totalMax:0)
  || a.cost.targetDistance-b.cost.targetDistance || a.cost.totalMax-b.cost.totalMax
  || a.lens.sku.localeCompare(b.lens.sku);}
export function chooseComparisons(pool,limit=3){
  const remaining=pool.slice(),picked=[],series=new Set(),brands=new Set();
  while(remaining.length&&picked.length<limit){
    const first=remaining[0];
    const diverse=remaining.find(x=>compareRank(x.lens.suitabilityRank,first.lens.suitabilityRank)===0&&!brands.has(brandKey(x.lens))&&!series.has(seriesKey(x.lens)));
    const candidate=diverse||first;
    if(!series.has(seriesKey(candidate.lens))){picked.push(candidate);series.add(seriesKey(candidate.lens));brands.add(brandKey(candidate.lens));}
    remaining.splice(remaining.indexOf(candidate),1);
  }
  return picked;
}
const pairing=(lens,cost)=>({pairedLensSku:lens?.sku||null,pairedLensLabel:lens?.displayName||lens?.name||null,
  pairedLensMaterial:lens?.material||null,pairedLensRequiresProfessionalConfirmation:!!lens?.requiresProfessionalConfirmation,
  pairedLensConfirmationReason:lens?.confirmationReason||'',referenceCost:cost});
export function recommend(products,p,c,f){
  const all=assessCatalog(products,p,c),blocked=!c.canCompare;
  const directions=p.age<6?f.rankedFrames.filter(x=>x.key==='soft-contact'):f.rankedFrames;
  let candidates=all.filter(x=>x.eligible);
  // Compare only records with the same documented optical role, ranges and features.
  // A brand label or a higher reference price is not evidence of a personal benefit.
  // Different coating/features/ranges stay distinct, including real custom-processing needs.
  const valueKey=x=>JSON.stringify([x.category,x.design,c.recIndex<=1.56&&x.index>=c.recIndex-.005?'basic-reference':x.index,
    x.sphMin,x.sphMax,x.cylMax,x.sphCylMin,x.sphCylMax,x.seMin,x.seMax,x.excludedCylinders,
    productFeatures(x).filter(t=>!t.includes('材质，侧重抗冲击')&&!t.includes('设计，用于日常视力矫正')),
    x.opticalFeatures,x.coating]);
  const equivalent=new Map(),valueExcluded=[];
  for(const x of candidates){const key=valueKey(x),group=equivalent.get(key)||[];group.push({lens:x,cost:quote(x,{key:'tr90'},p.budget)});equivalent.set(key,group);}
  candidates=candidates.filter(x=>{
    const group=equivalent.get(valueKey(x)),own=group.find(y=>y.lens===x),cost=own.cost;
    const better=cost&&group.find(y=>y.cost&&compareRank(y.lens.suitabilityRank,x.suitabilityRank)<=0
      &&y.cost.totalMin<=cost.totalMin&&y.cost.totalMax<=cost.totalMax
      &&(y.cost.totalMin<cost.totalMin||y.cost.totalMax<cost.totalMax));
    if(better)valueExcluded.push({sku:x.sku,alternativeSku:better.lens.sku,reason:'已记录的配置没有额外收益，存在适配不差且参考费用更低的配置'});
    return !better;
  });
  let pairs=blocked?[]:candidates.flatMap(lens=>directions.map(frame=>({lens,frame,cost:quote(lens,frame,p.budget)}))).filter(x=>x.cost);
  if(p.age<=12&&pairs.some(x=>!photochromic(x.lens)&&x.cost.targetFit))pairs=pairs.filter(x=>!photochromic(x.lens));
  const admission=admitBudgetPairs(pairs);
  const admitted=admission.pairs.sort((a,b)=>compare(a,b,p));
  // Enumerate all frames once; admission is global, never a second locked-frame pass.
  const picked=chooseComparisons(admitted);
  const primary=picked[0],selectedFrame=primary?.frame||directions[0];
  const mainCost=primary?.cost||null;
  const visible=picked.map(({lens,cost})=>({...lens,costEstimate:cost,budgetCost:cost,score:0,
    budgetExceptionReason:['fallback','under'].includes(admission.band)?'当前搭配的参考费用低于预算，可按适配条件比较，无需用满预算。':null}));
  const frameRecommendations=[{...selectedFrame,...pairing(visible[0],mainCost)}];
  const alternatives=directions.filter(x=>x.key!==selectedFrame.key);
  if(visible.length&&alternatives.length){
    const frame=alternatives[0],lens=visible[0];
    frameRecommendations.push({...frame,...pairing(lens,quote(lens,frame,p.budget))});
  }
  const lensTiers=visible.length?[{key:'primary',label:'适合比较',items:visible}]:[];
  const reason=blocked?'先核对处方与专业确认状态。':!pairs.length?'当前缺少满足适用年龄、加工范围和材料条件的完整报价资料。':
    '当前预算内暂无合适搭配；可调整预算，或按同样配置取得门店报价。';
  if(!blocked&&!visible.length)c.alerts.push({level:'info',title:!pairs.length?'需要核对商品资料':'当前预算内暂无合适搭配',detail:reason,action:'核对完整加工范围与门店报价后再比较。'});
  const frameReasons=selectedFrame.why.slice();
  return {diagnostics:{normalPairCount:admission.normalCount,admissionBand:admission.band,valueExcluded,
      counts:Object.fromEntries(['excluded','needs-data','conditional','comparable'].map(k=>[k,all.filter(x=>x.suitability.status===k).length])),
      exclusions:all.filter(x=>x.suitability.status!=='comparable').map(x=>({sku:x.sku,...x.suitability}))},
    lensResult:{all:all.filter(x=>x.suitability.status!=='excluded'),groups:lensTiers,officialOnly:all.filter(isOfficialOnly).slice(0,12),configurationReferences:all.filter(x=>x.suitability.status!=='excluded'&&x.requiresProfessionalConfirmation&&!visible.some(v=>v.sku===x.sku)).slice(0,12),budgetAlternatives:[],reason:visible.length?'':reason},
    lensTiers,lensMatches:visible,frameRecommendations,frameMaterial:selectedFrame.material,
    frameAlt:frameRecommendations[1]?.material||null,frameReasons,
    frameOptions:frameRecommendations.map(x=>({material:x.material,why:x.why.join('；'),caveat:x.tradeoff})),
    framePriceRange:{min:null,max:null},frameBudgetAdvice:mainCost?`整副合计估算 ${mainCost.totalMin}–${mainCost.totalMax} 元，按具体款式核对最终报价。`:reason,
    frameDecisionNote:'按尺寸、活动与偏好试戴，核对整副费用。',
    frameSpec:f.frameFitChecklist.map(x=>({label:x.title,value:'现场试戴确认',why:x.check})),frameMatches:[],
    recommendedLens:visible[0]||null,referenceLens:visible[0]||null,budgetUpgrades:[],visibleLenses:visible,
    recommendedTier:lensTiers[0]||null,costEstimate:mainCost,minimumFeasiblePlan:null};
}
