import {accessoryRecommendations} from './accessories.mjs';

// The question's subject is separate from its action (current / simulate / catalog).
// Both model evidence and a local fallback use this same subject contract.
const accessoryWords=/配件|固定带|防滑带|眼镜绳|耳套|镜腿套|夹片|镜盒|镜布|收纳|软袋|清洁用品/;
export function questionSubjects(question,previous=[]){
  const q=String(question),subjects=[];
  if(/远视|散光|屈光|验光|球镜|柱镜|轴位|我不是近视|现在需要配镜/.test(q))subjects.push('refraction');
  if(accessoryWords.test(q))subjects.push('accessories');
  if(/镜架|镜框|框型|鼻托|TR90|纯钛|钛架|板材|硅胶|圆框|方框|波士顿|镜腿/i.test(q.replace(/镜腿套/g,'')))subjects.push('frame');
  if(/离焦|近视管理|近视控制|近视防控/.test(q))subjects.push('myopia');
  else if(/镜片|折射率|膜层|这几款最主要的区别/.test(q))subjects.push('lenses');
  if(/价格|费用|多少钱|预算|花费|报价|省钱|贵|便宜/.test(q))subjects.push('price');
  if(subjects.length)return subjects;
  return /这|那|它|为什么|怎么|适合|原因|理由|必须|需要|一定/.test(q)?[...previous]:[];
}

export function subjectEvidence(d){
  const evidence=[],add=(id,text)=>evidence.push({id,text});
  const frame=(d.canCompare??d.canRecommend)&&d.frame?.recommendations?.[0];
  if(frame){
    const style=[frame.shapeLabel,frame.colorLabel].filter(Boolean).join(' · ');
    add('frame-current',`当前选用的镜架方向是 ${frame.material}${style?'，'+style:''}；这是款式示意，具体尺寸与装片后的贴合仍须实物试戴。`);
    add('frame-reason',`${frame.material}的考虑依据：${frame.why.join('；')}`);
    add('frame-tradeoff',`${frame.material}的取舍：${frame.tradeoff}`);
    add('frame-fit',`试戴时核对：${frame.fitChecks.join('；')}。${frame.userSelectedShape?'框型按你当前手动选择的'+frame.shapeLabel+'讨论。':frame.shapeAdvice||''}`);
  }else add('frame-empty','当前尚未形成可比较的镜架搭配，需先完成方案中提示的资料或专业核对。');
  const accessories=accessoryRecommendations(d,d.input);
  if(accessories.length){
    add('accessories-current',`本次展示 ${accessories.length} 项可选配件：${accessories.map(x=>x.title).join('、')}。是否添置取决于实际需要，已有合适用品可继续使用。`);
    for(const item of accessories)add('accessory-'+item.id,`${item.title}：${item.reason}${item.description}`);
  }else add('accessories-empty','当前没有列出配件建议；先完成方案所需的核对，不据此额外购买配件。');
  const m=d.myopiaControl;
  add('myopia-context',m?`${m.title}。${m.detail}${m.action}`:'本次方案没有列出近视管理镜片建议，是否需要应结合完整检查由专业人员判断。');
  return evidence;
}

export function requiredSubjectEvidence(subjects,evidence,question){
  const ids=new Set(evidence.map(x=>x.id)),required=[];
  const add=id=>{if(ids.has(id))required.push(id);};
  for(const subject of subjects){
    if(subject==='refraction')add('prescription');
    if(subject==='frame')add(ids.has('frame-reason')?'frame-reason':'frame-empty');
    if(subject==='accessories'){
      const items=evidence.filter(x=>x.id.startsWith('accessory-'));
      const named=items.filter(x=>question.includes(x.text.split('：')[0]));
      if(items.length)(named.length?named:items).forEach(x=>add(x.id));else add('accessories-empty');
    }
    if(subject==='myopia')add('myopia-context');
    if(subject==='price')add(ids.has('cost')?'cost':'empty');
    if(subject==='lenses'){
      if(/区别|比较|取舍/.test(question)&&[...ids].some(id=>id.startsWith('candidate-'))){
        [...ids].filter(id=>id.startsWith('candidate-')).forEach(add);
      }else add(ids.has('reason')?'reason':'empty');
    }
  }
  return [...new Set(required)];
}

export function answerEvidence(context){
  const subjects=context.subjects||[];
  if(!subjects.length||context.lookups?.length)return context.evidence;
  const common=new Set(['profile','prescription','refraction-context','confirmation','scope','changes','difference','original-cost','empty']);
  return context.evidence.filter(({id})=>common.has(id)||id.startsWith('knowledge-')||
    (subjects.includes('frame')&&/^(frame-|fitting$|sports$)/.test(id))||
    (subjects.includes('accessories')&&/^(accessor|sports$)/.test(id))||
    (subjects.includes('myopia')&&id==='myopia-context')||
    (subjects.includes('price')&&['cost','selected'].includes(id))||
    (subjects.includes('lenses')&&(/^(candidate-|selected$|reason$|confirmation$)/.test(id))));
}

export function subjectFallbackIds(context){
  const ids=[];
  for(const subject of context.subjects||[]){
    if(subject==='refraction')ids.push('prescription','refraction-context');
    if(subject==='frame')ids.push('frame-current','frame-reason','frame-tradeoff','frame-fit','frame-empty');
    if(subject==='accessories')ids.push(...context.requiredEvidenceIds.filter(x=>/^accessor/.test(x)));
    if(subject==='myopia')ids.push('myopia-context');
    if(subject==='price')ids.push('selected','cost','empty');
    if(subject==='lenses')ids.push(...context.requiredEvidenceIds.filter(x=>/^(candidate-|reason$|empty$)/.test(x)),'confirmation');
  }
  return [...new Set(ids)];
}
