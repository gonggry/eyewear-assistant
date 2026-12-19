import {validate,normalize} from './profile.mjs';
import {assessClinical} from './clinical.mjs';
import {planFrames} from './frames.mjs';
import {recommend} from './recommend.mjs';
import {explain} from './explanations.mjs';
export const RULE_VERSION='20261102-ui60';
export function evaluate(input,products){
  const errors=validate(input);
  if(errors.length){const error=new Error(errors.map(e=>e.message).join('；'));error.fields=errors;throw error;}
  if(!Array.isArray(products))throw new TypeError('evaluate requires an explicit product snapshot');
  const p=normalize(input),clinical=assessClinical(p),frames=planFrames(p,clinical);
  const matches=recommend(products,p,clinical,frames),result=explain(p,clinical,frames,matches);
  result.ruleVersion=RULE_VERSION;
  result.input=JSON.parse(JSON.stringify(input));
  result.diagnostics=matches.diagnostics;
  result.currentFrameKey=result.canCompare&&result.lens.matches.length?result.frame.recommendations[0].key:null;
  result.selection={frameKey:result.currentFrameKey,lensSku:result.lens.recommended?.sku||null};
  result.personalization={...result.personalization,ageBand:p.ageBand,faceShape:p.faceShape,faceWidth:p.faceWidth,
    appearancePriority:p.appearancePriority,oldFrame:{a:p.oldFrameA,dbl:p.oldFrameDBL,temple:p.oldTemple}};
  return result;
}
