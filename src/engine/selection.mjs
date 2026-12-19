import {quote} from './pricing.mjs';
export const options=d=>[...new Map((d.lens.visibleCandidates||d.lens.displayCandidates||[]).map(x=>[x.sku,x])).values()];
export const cost=(frame,lens,budget)=>quote(lens,frame,budget.budget??budget);
export function current(d){
  if(!(d?.canCompare??d?.canRecommend))return null;
  const frame=d.frame?.recommendations?.find(x=>x.key===d.currentFrameKey);
  const lens=frame&&options(d).find(x=>x.sku===frame.pairedLensSku);
  const amount=lens&&cost(frame,lens,d.budgetPlan);
  return amount?{frame,lens,cost:amount}:null;
}
// The UI adapter may mutate its presentation object, but selection and arithmetic live here.
export function selectFrame(d,key){
  const frame=d.frame.recommendations.find(x=>x.key===key),lens=frame&&options(d).find(x=>x.sku===frame.pairedLensSku);
  if(!lens||!cost(frame,lens,d.budgetPlan))return false;
  const changed=d.currentFrameKey!==key;
  d.currentFrameKey=key;d.selection={frameKey:key,lensSku:lens.sku};return changed;
}
export function selectLens(d,key,sku){
  const frame=d.frame.recommendations.find(x=>x.key===key),lens=options(d).find(x=>x.sku===sku);
  const amount=frame&&lens&&cost(frame,lens,d.budgetPlan);
  if(!amount)return false;
  Object.assign(frame,{pairedLensSku:sku,pairedLensLabel:lens.displayName||lens.name,pairedLensMaterial:lens.material,
    pairedLensRequiresProfessionalConfirmation:!!lens.requiresProfessionalConfirmation,
    pairedLensConfirmationReason:lens.confirmationReason||'',referenceCost:amount});
  if(d.currentFrameKey===key)d.selection={frameKey:key,lensSku:sku};return true;
}
export function snapshot(d){
  const pick=current(d);if(!pick)return d;
  const {frame,lens,cost:amount}=pick,currentLens={...lens,costEstimate:amount,budgetCost:amount};
  return {...d,selectionActive:true,originalRecommendation:d.originalRecommendation||d.lens.recommended,
    recommended:currentLens,
    lens:{...d.lens,visibleCandidates:options(d),recommended:currentLens,index:lens.index,material:lens.material,surface:lens.design,
      displayCandidates:options(d)},
    frame:{...d.frame,material:frame.material,recommendations:[{...frame,referenceCost:amount}],
      budgetAdvice:`当前整副合计估算 ${amount.totalMin}–${amount.totalMax} 元。`},
    budgetPlan:{...d.budgetPlan,costEstimate:amount,budgetCost:amount,status:amount.budgetStatus,withinBudgetCap:amount.withinBudgetCap}};
}
export function restore(next,previous){
  if(!(previous?.canCompare??previous?.canRecommend)||!(next.canCompare??next.canRecommend))return;
  for(const frame of next.frame.recommendations){
    const old=previous.frame.recommendations.find(x=>x.key===frame.key);if(!old)continue;
    if(old.userSelectedShape){
      const variant=frame.variants.find(x=>x.key===old.shape);
      if(variant){const {key,label,...presentation}=variant;Object.assign(frame,presentation,{shape:key,shapeLabel:label,userSelectedShape:true});}
    }
    if(old.userSelectedColor){const color=frame.colors.find(x=>x.key===old.color);if(color)Object.assign(frame,{color:color.key,colorIndex:color.index,colorLabel:color.label,colorSwatch:color.swatch,userSelectedColor:true});}
    selectLens(next,frame.key,old.pairedLensSku);
  }
  if(previous.currentFrameKey)selectFrame(next,previous.currentFrameKey);
  next.selectionNotice=previous.selection?.lensSku&&(next.selection?.lensSku!==previous.selection.lensSku||next.selection?.frameKey!==previous.selection.frameKey)?'资料已更新，原搭配不再适用，已更换本次默认搭配。':'';
}
