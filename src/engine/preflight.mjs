import {validate,normalize,needsFirstPairExamination,firstPairExaminationIssue} from './profile.mjs';
import {assessClinical} from './clinical.mjs';
import {assessCatalog} from './catalog.mjs';
import {evaluate} from './index.mjs';

const basic=new Set(['age','firstPairLabel','add']);
const budgetFields=new Set(['budget','oldFrameA','oldFrameDBL','oldTemple']);
export function preflight(input,products,{stage=3}={}){
  const errors=validate(input).filter(e=>stage>=3||(stage===1?basic.has(e.id):!budgetFields.has(e.id)));
  if(errors.length)return {blocked:true,kind:'input',issues:errors};
  if(stage===1)return needsFirstPairExamination(input)
    ?{blocked:true,kind:'clinical',issues:[firstPairExaminationIssue()]}
    :{blocked:false,kind:'ready',issues:[]};
  const p=normalize({...input,budget:stage<3?800:input.budget}),clinical=assessClinical(p);
  const blockers=clinical.alerts.filter(a=>a.blocksRecommendation&&!a.allowsComparison);
  if(blockers.length)return {blocked:true,kind:'clinical',issues:blockers.map(a=>({
    id:a.kind==='first-pair-examination'?'dilateField':a.kind==='prescription-confirmation'?'professionalConfirmed':a.kind==='missing-prescription'?'lCyl':'lSph',
    message:a.title+'：'+a.action}))};
  if(stage===2){
    if(Array.isArray(products)&&products.length&&!assessCatalog(products,p,clinical).some(x=>x.eligible))return {
      blocked:true,kind:'catalogue',issues:[{id:'prescribedDesign',message:'当前镜片类型暂缺符合年龄、双眼加工范围和材料条件的商品资料。请返回基本信息核对专业建议的镜片类型，再继续比较。'}]};
    return {blocked:false,kind:clinical.comparisonOnly?'comparison':'ready',issues:[]};
  }
  if(!Array.isArray(products)||!products.length)return {blocked:true,kind:'loading',issues:[{id:'budget',message:'商品资料尚未加载完成，请稍后继续。'}]};
  const decision=evaluate(input,products);
  if(!decision.lens.displayCandidates.length)return {blocked:true,kind:'matching',issues:[{id:'budget',message:
    (decision.lens.noMatchReason||'当前组合暂无符合条件的搭配。')+'请调整预算，或返回核对镜片类型、材料建议和验光数据。'}]};
  return {blocked:false,kind:decision.comparisonOnly?'comparison':'ready',issues:[],decision};
}
