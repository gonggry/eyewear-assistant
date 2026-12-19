// A12/A13/A20: the sole owner of monetary arithmetic. Values inside this module are cents.
export const frameReferenceRanges = Object.freeze({
  tr90: Object.freeze({min:100,max:180}), titanium:Object.freeze({min:200,max:300}),
  acetate:Object.freeze({min:200,max:300}), 'soft-contact':Object.freeze({min:100,max:160})
});
const cents = value => Number.isFinite(Number(value)) ? Math.round(Number(value)*100) : NaN;
const yuan = value => value/100;
export function budgetWindow(budget) {
  const b=cents(budget);
  return {min:yuan(Math.ceil(b*9/10)), max:yuan(Math.floor(b*11/10)), fallbackMin:yuan(Math.ceil(b*8/10))};
}
export function classifyBudget(min,max,budget) {
  const [l,u,b]=[min,max,budget].map(cents);
  if(![l,u,b].every(Number.isFinite)||l<=0||u<l||b<=0)return {band:'unpriced',targetFit:false,fallbackFit:false};
  // Cross multiplication avoids float tolerances that admit an out-of-band endpoint.
  const normal=v=>v*10>=b*9&&v*10<=b*11;
  const lower=v=>v*10>=b*8&&v*10<b*9;
  const targetMinHit=normal(l),targetMaxHit=normal(u),targetFit=targetMinHit||targetMaxHit;
  const fallbackFit=!targetFit&&(lower(l)||lower(u));
  return {band:targetFit?'normal':fallbackFit?'fallback':'outside',targetFit,fallbackFit,targetMinHit,targetMaxHit,
    inBudgetWindow:l*10>=b*9&&u*10<=b*11,withinBudgetCap:u*10<=b*11,
    hitEndpoint:targetMinHit?'min':targetMaxHit?'max':lower(l)?'min':lower(u)?'max':null};
}
export const isOfficialOnly=x=>/^official[_-]only$/.test(x.priceBasis||'') ||
  !!x.priceReliability&&!['active_quote','calibrated_estimate','catalogue_estimate','historical_quote'].includes(x.priceReliability);
export function quote(lens,frame,budget) {
  if(!lens||!frame||lens.configurationOnly||isOfficialOnly(lens))return null;
  const unit=lens.priceUnit||lens.pricePolicy?.unit||'元/副';
  if(!['元/副','元/片','pair','piece'].includes(unit))return null;
  const factor=['元/片','piece'].includes(unit)?2:1;
  const lm=cents(lens.priceMin??lens.price)*factor, lx=cents(lens.priceMax??lens.price)*factor;
  const range=frameReferenceRanges[frame.key];
  if(!range||![lm,lx].every(Number.isFinite)||lm<=0||lx<lm)return null;
  const fm=cents(range.min),fx=cents(range.max);
  // An unspecified or already included service is never added a second time.
  const fees=(lens.fees||[]).filter(f=>f.required===true&&f.included===false&&f.source);
  if(fees.some(f=>!Number.isFinite(f.amount)||f.amount<0))return null;
  const fee=fees.reduce((sum,f)=>sum+cents(f.amount),0);
  const l=lm+fm+fee,u=lx+fx+fee,b=cents(budget),band=classifyBudget(yuan(l),yuan(u),budget),budgetRange=budgetWindow(budget);
  return {lens: yuan(Math.round((lm+lx)/2)),lensMin:yuan(lm),lensMax:yuan(lx),frameMin:yuan(fm),frameMax:yuan(fx),fees:fees.map(f=>({...f})),feeTotal:yuan(fee),
    frameAllocationMin:yuan(fm),frameAllocationMax:yuan(fx),frameAllocation:yuan(Math.round((fm+fx)/2)),
    totalMin:yuan(l),totalMax:yuan(u),totalMidpoint:yuan(Math.round((l+u)/2)),...band,
    budgetMin:budgetRange.min,budgetMax:budgetRange.max,budgetCap:budgetRange.max,targetWindow:{min:budgetRange.min,max:budgetRange.max},
    budgetStatus:band.inBudgetWindow?'within':band.targetFit?'overlap':band.withinBudgetCap?'under':'over',
    nearBudgetAlternative:band.fallbackFit,overBudget:!band.withinBudgetCap,minimumOverBudget:l*10>b*11,
    distanceToBudget:yuan(Math.max(Math.abs(l-b),Math.abs(u-b))),targetDistance:yuan(Math.min(Math.abs(l-b),Math.abs(u-b))),
    requiredBudget:Math.ceil(yuan(l)*10/11),budgetShortfall:Math.max(0,yuan(l)-budgetRange.max),
    frameRecommendationKey:frame.key,frameMaterial:frame.material,frameDirectionScore:frame.score,
    estimateBasis:'material-reference',referenceOnly:true,requiresQuote:true,priceBasis:lens.priceBasis,
    priceNote:'镜片与镜架采用原始完整参考区间，最终分项报价到店核对。'};
}
export function admitBudgetPairs(pairs) {
  const normal=pairs.filter(x=>x.cost.targetFit);
  const fallback=pairs.filter(x=>x.cost.fallbackFit),under=pairs.filter(x=>x.cost.withinBudgetCap);
  return {normalCount:normal.length,band:normal.length?'normal':fallback.length?'fallback':under.length?'under':'fallback',
    pairs:normal.length?normal:fallback.length?fallback:under};
}
export function comparePrices(item,reference,peers=[item,reference]) {
  const midpoint=x=>((cents(x.priceMin??x.price)+cents(x.priceMax??x.price))/2);
  const a=midpoint(item),b=midpoint(reference),delta=a-b,threshold=Math.max(5000,b*.05);
  const saving=!isOfficialOnly(item)&&!isOfficialOnly(reference)&&cents(item.priceMax??item.price)<cents(reference.priceMin??reference.price)&&-delta>=threshold;
  const scale=Math.max(...peers.filter(x=>!isOfficialOnly(x)).map(midpoint),1);
  return {delta:yuan(delta),threshold:yuan(threshold),saving,close:Math.abs(delta)<threshold,
    barPercent:Math.max(1,Math.round(a/scale*100)),label:Math.abs(delta)<threshold?'价格接近':(delta<0?(saving?'省约 ¥':'区间中值低约 ¥'):'高约 ¥')+Math.round(Math.abs(yuan(delta)))};
}
