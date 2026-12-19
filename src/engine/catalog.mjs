import {se} from './profile.mjs';
import {highImpactMaterial,photochromic,productFeatures,displayName} from './catalog-labels.mjs';
import {isOfficialOnly} from './pricing.mjs';

// Reasons are structured before any sorting or budget decision (A08/A34).
export function suitability(x,p,c) {
  const reasons=[],eyes=[p.right,p.left];
  const fail=(code,detail)=>reasons.push({code,detail});
  if(x.isFrame||x.category!==c.design)fail('design','设计与已确认用途不同');
  if(Number.isFinite(x.ageMin)&&p.age<x.ageMin||Number.isFinite(x.ageMax)&&p.age>x.ageMax)fail('age','超出商品记录的年龄范围');
  if(/成人|老花|驾驶/.test((x.audience||'')+(x.name||'')))fail('audience','本条用途不属于儿童青少年日常镜');
  if(c.design==='单光'&&/手机镜|抗疲劳|防疲劳|办公|下加光|数码型|室内型|近用镜|近近|中近/.test((x.name||'')+(x.note||'')))fail('near-add','没有对应的近用增强专业方案');
  const bounds=[['seMin',se,'min'],['seMax',se,'max'],['sphMin',e=>e.sph,'min'],['sphMax',e=>e.sph,'max'],
    ['cylMax',e=>Math.abs(e.cyl),'max'],['sphCylMin',e=>e.sph+e.cyl,'min'],['sphCylMax',e=>e.sph+e.cyl,'max']];
  for(const [key,value,side] of bounds)if(Number.isFinite(x[key])&&eyes.some(e=>side==='min'?value(e)<x[key]-.001:value(e)>x[key]+.001))fail(key,'至少一眼超出该配置记录的加工范围');
  if(Array.isArray(x.excludedCylinders)&&eyes.some(e=>x.excludedCylinders.some(v=>Math.abs(e.cyl+Math.abs(v))<.001)))fail('excluded-cylinder','该柱镜值在商品排除范围中');
  const impact=highImpactMaterial(x),resin=/树脂|CR-?39|MR-/i.test(x.material||'');
  if(!impact&&!resin)fail('material-unknown','没有足够材料资料');
  if(p.confirmedLensMaterial==='impact'&&!impact)fail('material-prescribed','已明确要求 PC / Trivex');
  if(p.age<6&&!impact&&(p.confirmedLensMaterial!=='resin'||!p.professionalConfirmed))fail('preschool-material','小龄儿童先核对抗冲击材料；处方与其他材料建议均获专业确认后再比较');
  const incomplete=![x.sphMin,x.sphMax,x.cylMax].every(Number.isFinite);
  const agePending=p.age<6&&c.design==='离焦'&&![x.ageMin,x.ageMax].every(Number.isFinite);
  // AAPOS recommends polycarbonate unless the clinician advises otherwise.
  // Unconfirmed resin remains a conditional comparison, never silently "confirmed".
  const materialPending=resin&&p.confirmedLensMaterial!=='resin';
  const status=reasons.length?'excluded':incomplete||agePending?'needs-data':materialPending?'conditional':'comparable';
  if(incomplete)reasons.push({code:'range-missing',detail:'需补充完整球镜与散光加工范围'});
  if(agePending)reasons.push({code:'age-missing',detail:'学龄前使用的适用年龄资料待核对，仅供配置与价格资料比较'});
  if(materialPending)reasons.push({code:'material-confirmation',detail:'此树脂配置需先由验配人员确认儿童使用的材料与耐冲击条件'});
  return {status,reasons,impact,materialPending,incomplete,agePending};
}

export function assessCatalog(products,p,c) {
  return products.filter(x=>!x.isFrame).map(x=>{
    const fit=suitability(x,p,c),features=productFeatures(x),sceneNames={study:'上课',screen:'屏幕',reading:'阅读',sport:'活动',outdoor:'户外'};
    const why=[`${x.index.toFixed(2)} ${x.material}，按双眼完整数据核对该版本加工范围`,...features];
    if(c.maxAbs>=6)why.unshift('度数较高，连同适合脸宽的小全框比较厚度与整副重量');
    if(c.cylMax>=1.5)why.unshift('散光较高，试戴时核对稳定性与散光轴位');
    if(p.scenes.length)why.push(`结合${p.scenes.map(v=>sceneNames[v]||v).join('、')}的实际佩戴需要`);
    const unwanted=(photochromic(x)||/偏光|染色/.test(x.colorType||''))&&!p.scenes.includes('outdoor');
    const unnecessaryIndex=!fit.impact&&x.index>Math.max(c.recIndex,c.altIndex)+.005;
    const confirmationReason=fit.reasons.filter(r=>['material-confirmation','range-missing','age-missing'].includes(r.code)).map(r=>r.detail).join('；');
    return {...x,displayName:displayName(x.name),suitability:fit,preferredMaterial:fit.impact,
      requiresProfessionalConfirmation:fit.materialPending||fit.incomplete||fit.agePending,requiresPrescriptionConfirmation:fit.incomplete,
      confirmationReason,configurationOnly:false,requiresQuote:true,
      why,personalizedReasons:why.slice(0,2),matchReasons:why.slice(0,3),comparisonNotes:features,
      dailyWithSportProtection:p.scenes.includes('sport')&&!fit.impact,unrequestedFeature:unwanted,
      eligible:fit.status!=='excluded'&&!fit.agePending&&!unwanted&&!unnecessaryIndex&&!isOfficialOnly(x),
      // Lexicographic suitability tiers replace historical additive scores.
      suitabilityRank:[c.maxAbs>=6?Number(x.index<c.recIndex-.005):0,Number(fit.incomplete),Number(fit.materialPending),
        p.confirmedLensMaterial==='resin'?Number(!/树脂|CR-?39|MR-/i.test(x.material||'')):0,
        Number(c.surface!=='球面'&&x.design==='球面'),
        -p.scenes.filter(scene=>(x.scenes||[]).includes(scene)).length]};
  });
}
