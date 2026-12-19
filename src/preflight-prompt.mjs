// Presentation for an attempted transition. It never changes admission rules.
import {needsFirstPairExamination} from './engine/profile.mjs';
export function preflightPrompt(result,input={}){
  const issues=result.issues||[],targetId=issues[0]?.id||'age';
  if(issues.some(x=>x.id==='dilateField'))return firstPairPrompt({...input,firstPair:true});
  const prompt={title:'请先核对这些信息',messages:issues.map(x=>x.message),actionLabel:'返回填写',targetId};
  if(result.kind==='input')prompt.title='请先补充或核对信息';
  if(result.kind==='clinical'){
    prompt.title='这份验光数据需要先核对';prompt.actionLabel='返回核对数据';
    if(targetId==='professionalConfirmed'){
      prompt.title='先确认这份验光数据';prompt.actionLabel='去核对确认项';
      prompt.messages.push('如果这些数据已经医生或验光师确认可用于配镜，请核对原单后勾选页面中的确认项；尚未确认，请先完成专业核对，再回来继续。');
    }
  }
  if(result.kind==='catalogue'){prompt.title='当前镜片类型暂缺可比较的商品';prompt.actionLabel='核对镜片类型';}
  if(result.kind==='matching'){prompt.title='当前预算和选项暂无合适搭配';prompt.actionLabel='调整预算';}
  if(result.kind==='loading'){prompt.title='资料还在加载';prompt.actionLabel='返回稍后重试';}
  return prompt;
}

export function firstPairPrompt(input){
  if(!needsFirstPairExamination(input))return null;
  return {title:'首次配镜，先完成验光检查',actionLabel:'返回核对散瞳情况',targetId:'dilateField',messages:[
    input.dilated==='no'?'你选择了本次未散瞳。':'你选择了本次散瞳情况不清楚。',
    '首次配镜未散瞳或散瞳情况不清楚时，本工具暂不生成个性化搭配，勾选专业确认也不能继续。',
    '请先到儿童眼科评估，按医生安排完成散瞳验光；完成检查后如实核对散瞳情况，并确认用于配镜的最终验光数据，再回来继续。',
  ]};
}
