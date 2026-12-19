// Audit explicit product/price assertions against their subject, not just a bag of numbers.
// This is a bounded factual check, not a general natural-language truth detector.
const digits={一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
const number=x=>digits[x]??Number(x);
const material=x=>/^(PC|聚碳酸酯)$/i.test(x||'')?'PC':/^Trivex$/i.test(x||'')?'Trivex':/树脂/.test(x||'')?'树脂':x;
export function auditAnswerFacts(answer,context){
  const listed=d=>d?.lens?.visibleCandidates||d?.lens?.displayCandidates||[];
  const computed=listed(context.decision),original=listed(context.originalDecision);
  const comparing=!!context.originalDecision&&context.comparison?.originalSku!==context.comparison?.computedSku;
  let scope='computed';
  for(const clause of answer.split(/[。；，!?！？\n]/)){
    if(comparing){
      if(/页面|原方案|原搭配|原来|当前/.test(clause))scope='original';
      if(/本次假设|假设方案|新方案|重算后|重新计算后/.test(clause))scope='computed';
    }
    const scoped=scope==='original'?context.originalDecision:context.decision;
    const candidates=listed(scoped),selected=scoped?.lens?.recommended;
    const m=clause.match(/(PC|Trivex|聚碳酸酯|树脂)/i);
    if(!m)continue;
    const target=material(m[1]),negative=/(?:不是|并非|不全是|并不)(?:所有)?[^。；]{0,12}$/.test(clause.slice(0,m.index));
    let subjects=[];
    const ordinal=clause.match(/第([一二三四五六七八九十]|\d+)(?:款|个)/);
    const first=clause.match(/前([一二三四五六七八九十]|\d+)(?:款|个)/);
    const count=clause.match(/([一二两三四五六七八九十]|\d+)款\s*(?:为|是)?\s*(?:PC|Trivex|聚碳酸酯|树脂)/i);
    if(ordinal)subjects=[candidates[number(ordinal[1])-1]].filter(Boolean);
    else if(first)subjects=candidates.slice(0,number(first[1]));
    else if(/全部|所有|全是/.test(clause))subjects=candidates;
    else if(/当前镜片|当前所选|选中的镜片/.test(clause)&&selected)subjects=[selected];
    else {
      const namedPool=comparing?[...computed,...original]:candidates;
      const brands=[...new Set(namedPool.map(x=>x.brand||x.name?.match(/蔡司|依视路|豪雅|明月|凯米|康耐特|尼康|万新|罗敦司得/)?.[0]).filter(Boolean))];
      const brand=brands.find(x=>clause.includes(x));
      if(brand&&/为|是/.test(clause)){
        const named=namedPool.filter(x=>(x.brand||x.name||'').includes(brand));
        // A brand alone is not an unambiguous product when comparing two configurations.
        if(new Set(named.map(x=>material(x.material))).size===1)subjects=named;
      }
    }
    if(subjects.length){const same=subjects.every(x=>material(x.material)===target);if(negative?same:!same)return false;}
    else if(count&&candidates.length){const same=candidates.filter(x=>material(x.material)===target).length===number(count[1]);if(negative?same:!same)return false;}
  }
  const cost=(comparing?context.originalDecision:context.decision)?.budgetPlan?.costEstimate;
  if(cost){
    for(const [label,min,max] of [['镜片',cost.lensMin,cost.lensMax],['镜架',cost.frameMin,cost.frameMax],['整副(?:合计)?',cost.totalMin,cost.totalMax]]){
      const pattern=new RegExp('当前'+label+'[^。；\\n\\d]{0,12}(\\d+(?:\\.\\d+)?)(?:元)?\\s*[–—~至到-]\\s*(\\d+(?:\\.\\d+)?)','g');
      for(const m of answer.matchAll(pattern))if(Number(m[1])!==min||Number(m[2])!==max)return false;
    }
  }
  return true;
}
