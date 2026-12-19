/* Result presentation. Images follow the selected material and use cases. */
(function (global) {
  'use strict';
  const esc=v=>String(v??'').replace(/配镜处方/g,'配镜数据').replace(/处方/g,'验光数据').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const canCompare=d=>d.canCompare??d.canRecommend;
  const money=(a,b)=>a===b?`¥${a}`:`¥${a}–${b}`;
  const section=(id,title,caption)=>`<div class="section-label"><h3 id="${id}">${title}</h3><span>${caption}</span></div>`;
  function priceBasisText(x) {
    if(x.priceBasis==='estimated')return '同型号配置与优惠渠道参考落地价，镜架和另收服务费分开核对。';
    if(/^official[_-]only$/.test(x.priceBasis||''))return '品牌价目册的官方指导价，实际门店报价另行确认。';
    return '资料中的报价记录，适用门店、采集日期及是否含加工服务需结合原始资料核对。';
  }
  function freshReasons(values,seen,limit=2) {
    const chosen=[];
    for(const value of values.filter(Boolean))for(const sentence of (String(value).match(/[^。！？；\n]+[。！？]?/gu)||[])){
      const text=sentence.trim(),key=text.replace(/[。！？；\s]/g,'');
      if(!key||seen.has(key))continue;
      seen.add(key);chosen.push(text.replace(/[。！？]$/u,''));if(chosen.length===limit)return chosen;
    }
    return chosen;
  }
  function lensTitle(x) {
    let name=String(x.displayName||x.name||'');
    const escape=value=>String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const labels=[...new Set([Number(x.index).toFixed(2),String(x.index)])];
    for(const index of labels){
      name=name.replaceAll(index+'仅','仅').replaceAll(index+'可选','可选');
      const material=x.material?'(?:\\s+'+escape(x.material)+')?':'';
      name=name.replace(new RegExp('(?:\\s+|(?<=\\p{L}))'+escape(index)+material+'(?=\\s|[（(]|$)','gu'),' ');
    }
    return name.replace(/\s+([（(])/g,'$1').replace(/\s+/g,' ').trim();
  }
  /* 括号配对扫描：嵌套写法（钻立方鎏金膜（DG））只有深度归零才算一个完整括号组 */
  function splitTitle(raw){
    const s=String(raw||''),parts=[],groups=[];
    let i=0;
    while(i<s.length){
      const ch=s[i];
      if(ch==='（'||ch==='('){
        let depth=0,j=i;
        for(;j<s.length;j++){
          const c=s[j];
          if(c==='（'||c==='('){depth++;}
          else if(c==='）'||c===')'){depth--;if(depth===0){break;}}
        }
        if(depth===0){groups.push(s.slice(i+1,j));i=j+1;continue;}
        parts.push(s.slice(i));break;
      }
      parts.push(ch);i++;
    }
    return {title:parts.join('').replace(/\s+/g,' ').trim(),details:groups};
  }
  /* 内部核查用语不进入界面 */
  const internalLabel=/^(?:按系列核对|待确认|待核实|未确认|见原册|按原册.*|不详|未知)$/;
  const publicLabel=value=>{const s=String(value==null?'':value).trim();return internalLabel.test(s)?'':s;};
  // Curated series facts take precedence over generic display templates.
  const genericFact=/^(?:按本系列|按光线环境|须核对颜色|按色号选择|原册供应规格)/;
  function productDescription(x) {
    const text=String(x.productSummary||'').trim();
    return text&&!genericFact.test(text)?text:'';
  }
  function configurationText(x,brief) {
    const facts=[x.selectionBenefit,x.selectionTradeoff].filter(text=>text&&!genericFact.test(text));
    if(facts.length)return [...new Set(facts.map(text=>text.replace(/[。；]+$/u,'')))].join('；')+'。';
    const coating=String(x.coating||x.name||'');
    if(/膜御/.test(coating))return '侧重蓝光滤减与膜层清透，适合关注这两项配置的人。';
    if(/膜致/.test(coating))return '侧重反光控制与日常维护。';
    if(/钻晶A4/.test(coating))return '若不需要蓝光滤减，可与普通减反射膜比较费用；日常清洁和擦拭方式同样影响镜片耐用表现。';
    if(/膜岩/.test(coating))return '侧重表面耐刮与护理便利，清洁时先冲去砂尘。';
    if(/防雾/.test(coating))return '侧重表面防雾，按对应护理说明使用。';
    const notes=(x.comparisonNotes||[]).filter(text=>!/首选|参考价|门店报价|碰撞运动|适合日常佩戴时比较/.test(text));
    const specifics=freshReasons(notes,new Set(),2).join('；');
    return specifics?specifics.replace(/[。；]+$/u,'')+'。':brief(x);
  }
  function cardHighlight(x) {
    const facts=(x.opticalFeatures||[]).join(' '),name=String(x.name||'');
    const changesColor=/变色|全视线|焕色/.test(name+' '+(x.note||''));
    if(x.category==='离焦')return changesColor?'离焦设计 · 变色':/微透镜/.test(facts+' '+(x.note||''))?'微透镜离焦设计':'按已确认的离焦方案选配';
    if(changesColor)return '随光线变色';
    if(/个化|个性|佩戴参数/.test(name+' '+(x.design||'')+' '+facts))return '按个人佩戴参数设计';
    if(/臻选版/.test(name))return '臻选版单光设计';
    if(/双面.*周边/.test(facts))return '双面设计 · 侧重周边成像';
    if(/动态视觉/.test(facts))return '动态视觉设计';
    if(/自由环面/.test(x.design||''))return '自由环面单光设计';
    if(/膜致/.test(name))return '耐刮擦 · 全角度减反射';
    if(/膜岩|铂金膜/.test(name))return '抗刮 · 易清洁';
    if(/膜洁/.test(name))return '减反射 · 易清洁';
    if(/膜御/.test(name))return '蓝光滤减 · 清透膜层';
    if(/钻晶A4/.test(name))return '蓝光防护配置';
    if(/^(?:PC|Trivex|聚碳酸酯)$/i.test(x.material||''))return '抗冲击材料 · 日常佩戴';
    const summary=productDescription(x).split(/[，。；]/u)[0];
    if(summary&&summary.length<=26)return summary;
    return publicLabel(x.design)||'日常单光设计';
  }
  function cardTraits(x) {
    const text=[x.name,x.coating,x.design,...(x.opticalFeatures||[])].join(' ');
    // 系列资料可能同时介绍透明/变色版本，不能把系列可选功能写成本款功能。
    return { color:/变色|全视线|焕色/.test([x.name,x.displayName,x.colorType,x.note].join(' ')), individual:/个化|个性|佩戴参数/.test(text),
      impact:/^(?:PC|Trivex|聚碳酸酯)$/i.test(x.material||''), peripheral:/周边|自由环面/.test(text),
      blue:/膜御|膜致|钻晶A4|蓝光/.test(text), scratch:/膜岩|膜致|铂金膜/.test(text) };
  }
  function cardDifference(x,first,deltaLabel) {
    const own=cardTraits(x),base=cardTraits(first);
    const price=/省约|高约|中值低约/.test(deltaLabel)?deltaLabel:'';
    const same=Number(x.index).toFixed(2)===Number(first.index).toFixed(2)&&x.material===first.material&&x.design===first.design;
    const samePrice=!/^official[_-]only$/.test(x.priceBasis||'')&&!/^official[_-]only$/.test(first.priceBasis||'')
      && [x.priceMin||x.price,x.priceMax||x.price,first.priceMin||first.price,first.priceMax||first.price].every(Number.isFinite)
      && (x.priceMin||x.price)===(first.priceMin||first.price)&&(x.priceMax||x.price)===(first.priceMax||first.price);
    if(own.color&&!base.color)return samePrice?'同价多了变色功能':['多了变色功能',price].filter(Boolean).join('；');
    if(own.individual&&!base.individual)return ['按个人佩戴参数设计','需额外测量'].join('；');
    if(own.impact&&!base.impact)return '改用抗冲击材料；'+(price||'按装片后重量比较');
    if(!own.impact&&base.impact)return ['改用树脂材料',price].filter(Boolean).join('；');
    if(same&&price)return price+'；同折射率、材料和面型';
    if(own.peripheral&&!base.peripheral)return ['侧重转动视线时的周边成像',price].filter(Boolean).join('；');
    if(own.blue&&!base.blue)return ['膜层侧重蓝光滤减',price].filter(Boolean).join('；');
    if(own.scratch&&!base.scratch)return ['膜层侧重抗刮与易清洁',price].filter(Boolean).join('；');
    if(Number(x.index).toFixed(2)!==Number(first.index).toFixed(2))return Number(first.index).toFixed(2)+' → '+Number(x.index).toFixed(2)+'；薄厚还要看镜框';
    if(!same)return [publicLabel(x.design)||x.material,price||'按实际试戴比较'].join('；');
    return (samePrice?'同价同参数':'基础参数相同')+'；资料未量化膜层差距';
  }
  function cardUseCase(x,deltaLabel) {
    const own=cardTraits(x);
    if(own.color)return '经常进出户外，考虑变色';
    if(own.individual)return '愿意做精细测量，考虑个性化';
    if(own.impact)return '活动较多，先看耐冲击';
    if(/省约/.test(deltaLabel))return '想控制花费，可优先比较';
    if(own.peripheral)return '看重转动视线时的周边成像';
    if(own.scratch)return '看重抗刮与日常清洁';
    if(own.blue)return '需要蓝光滤减配置时比较';
    return '日常看远，按实际试戴比较';
  }
  function cardFirstReason(x,d,p,others) {
    const own=cardTraits(x),scenes=p.scenes||[];
    if(p.framePref==='cheap')return '按你的实惠偏好，先满足必要配置再控制花费';
    if(x.category==='离焦')return '与已确认的近视管理方案一致';
    if(own.impact&&scenes.includes('sport'))return '活动较多，优先抗冲击材料';
    if(d.profile?.maxAbs>=6&&x.index>=d.lens.ruleIndex-.005)return '度数较高，先比较边缘厚度';
    if(own.individual)return '按个人佩戴参数设计；需精细测量';
    if(own.color&&scenes.includes('outdoor'))return '已选户外，优先比较变色功能';
    if(!own.color&&!scenes.includes('outdoor')&&others.some(y=>cardTraits(y).color))return '未选户外，先用日常透明片作基准';
    if(own.impact&&scenes.some(s=>['study','reading','screen'].includes(s)))return '兼顾日常清晰与活动时的材料需求';
    if(own.scratch)return '适合日常用眼，兼顾抗刮与清洁';
    return '日常用眼匹配，先作比较基准';
  }
  function cardFitting(x) {
    if(x.requiresPrescriptionConfirmation)return x.suitability?.materialPending?'核对加工范围与儿童材料条件':'核对完整球镜与散光加工范围';
    if(/个化|个性|佩戴参数/.test([x.name,x.design,...(x.opticalFeatures||[])].join(' ')))return '需测个人佩戴参数';
    if(/原厂|装配要求/.test((x.opticalFeatures||[]).join(' ')))return '按该版原厂要求测量';
    if(x.suitability?.materialPending)return '验配时确认儿童材料与耐冲击条件';
    return '按完整验光数据验配';
  }
  function productDetails(x,i,brief) {
    const rows=[];
    rows.push(['可配度数',Number.isFinite(x.sphMin)&&Number.isFinite(x.sphMax)?[x.sphMin<0?`近视最高 ${Math.round(-x.sphMin*100)} 度`:'',x.sphMax>0?`远视最高 ${Math.round(x.sphMax*100)} 度`:''].filter(Boolean).join('；')||'球镜 0 度':'按具体型号核对加工范围']);
    rows.push(['可配散光',Number.isFinite(x.cylMax)?x.cylMax===0?'仅限无散光':`最高 ${Math.round(x.cylMax*100)} 度`:'按具体型号核对散光范围']);
    const specs=`<dl class="product-specs" aria-label="适配范围">${rows.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
    const explanations=[brief(x),configurationText(x,brief),cardFitting(x)].filter(Boolean);
    const details=`<details class="lens-detail-note"><summary>详细说明与验配要求</summary><div>${[...new Set(explanations)].map(text=>'<p>'+esc(text)+'</p>').join('')}</div></details>`;
    return `<div class="compare-specs">${specs}<div class="lens-actions"><button type="button" class="text-button" data-choose-lens="${esc(x.sku)}">搭配这款镜片</button>${details}</div></div>`;
  }
  function lensComparison(x,first,referenceLabel='首选') {
    if(!first||x.sku===first.sku)return [];
    const same=[],different=[];
    for(const [label,value,base] of [['折射率',Number(x.index).toFixed(2),Number(first.index).toFixed(2)],['材料',x.material,first.material],['设计',publicLabel(x.design),publicLabel(first.design)]]){
      if(!value||!base)continue;
      if(value===base)same.push(value);
      else different.push(`${label}由${base}换为${value}`);
    }
    const name=String(x.displayName||x.name||''),baseName=String(first.displayName||first.name||'');
    let coating='';
    if(/蓝晶/.test(name)&&/钻晶膜岩/.test(baseName))coating='本款搭配蓝晶膜层；首选的钻晶膜岩侧重耐刮擦、防污与易清洁。日常擦拭较多、看重护理便利时选首选；先控制花费时选本款。';
    else {
      const coatingOf=value=>(value.match(/钻晶膜[岩洁]|蓝晶|唯钻膜|豪钻膜|钻立方[^（）()\s]*|莲花膜|铂金膜/g)||[]).join('、');
      const a=coatingOf(name),b=coatingOf(baseName);
      if(a&&b&&a!==b)coating=`膜层由${b}换为${a}。`;
      const features=(x.comparisonNotes||[]).filter(note=>!/首选|参考价|成交|门店报价/.test(note)).slice(0,2);
      if(features.length)coating+=features.map(note=>note.replace(/[。；]+$/u,'')).join('；')+'。';
      if(!different.length&&!coating)coating=`两款采用相同基础光学配置，区别在${name}与${baseName}的系列配置。`;
    }
    const rows=[];
    if(same.length)rows.push(['相同配置',`${same.join(' · ')}。`]);
    if(different.length||coating)rows.push(['具体差别',different.join('；')+(different.length?'。':'')+coating]);
    const pricing=global.EyeRules.pricing.comparePrices(x,first,typeof shown==='undefined'?[x,first]:shown);
    if(!/^official[_-]only$/.test(x.priceBasis||'')&&!/^official[_-]only$/.test(first.priceBasis||'')){
      const delta=pricing.delta;
      rows.push(['费用取舍',delta?`镜片参考区间中值比首选${delta>0?'高':'低'}约 ¥${Math.round(Math.abs(delta))}，镜架不变时整副费用相应变化。`:'镜片价格与首选相近，重点比较材料、设计和膜层配置。']);
    }
    return rows.map(([label,text])=>[label,text.replaceAll('首选',referenceLabel)]);
  }
  function comparison(d,p,items,brief) {
    if(!canCompare(d))return '';
    const active=currentPairing(d),shown=items.slice(0,3),first=d.lens.recommended||shown[0];
    const referenceLabel=d.comparisonOnly?'比较基准':'首选';
    const cards=shown.map((x,i)=>{
      const current=x.sku===first?.sku;
      const official=/^official[_-]only$/.test(x.priceBasis||'');
      const a=official?x.priceOfficial:(x.priceMin||x.price),b=official?x.priceOfficial:(x.priceMax||x.price);
      const pricing=global.EyeRules.pricing.comparePrices(x,first,typeof shown==='undefined'?[x,first]:shown);
      const saving=pricing.saving&&!current;
      const delta=official?null:pricing.delta;
      const deltaLabel=current?(d.comparisonOnly?'比较价格基准':'首选价格基准'):delta===null?'比较参考价格':pricing.label;
      const costVisual=!official?'<div class="compare-cost-visual"><span class="compare-cost-track" aria-hidden="true"><i style="width:'+pricing.barPercent+'%"></i></span><small>'+esc(deltaLabel)+'</small></div>':'';
      const decisionHtml=[[current?(d.comparisonOnly?'比较要点':x.isBudgetUpgrade?'考虑理由':'首选理由'):'怎么选',current?(d.comparisonOnly?cardHighlight(x):cardFirstReason(x,d,p,shown.filter(y=>y.sku!==x.sku))):cardUseCase(x,deltaLabel)],
        [current?'验配要求':d.comparisonOnly?'与基准比':referenceLabel==='升级选择'?'与升级款比':'与首选比',current?cardFitting(x):cardDifference(x,first,deltaLabel)]].map(([label,text])=>'<div class="compare-reason-row"><span>'+label+'</span><p>'+esc(text)+'</p></div>').join('');
      const parsed=splitTitle(lensTitle(x).replace(/[（(](?:定制|现片|车房|成品片?|定制片)[）)]/g,''));
      const titleHtml='<span>'+esc(parsed.title)+'</span>'+(parsed.details.length?'<small>'+esc(parsed.details.join(' · '))+'</small>':'');
      const guide=!official&&Number.isFinite(x.priceOfficial)&&x.priceOfficial>0?`<small class="official-price">官方指导价 <b>¥${esc(x.priceOfficial)}</b> / 副</small>`:'<small class="official-price is-empty" aria-hidden="true"></small>';
      const mainBadge=d.comparisonOnly?'待处方确认':x.budgetExceptionReason?'较低费用参考':current?(x.requiresProfessionalConfirmation?'优先核对':'系统首选'):'';
      const upgradeCost='';
      return `<article class="compare-card${current?' is-preferred':''}" data-lens-sku="${esc(x.sku)}"><div class="compare-top"><span class="detail-kicker">镜片 ${String(i+1).padStart(2,'0')}</span><div class="option-badges">${mainBadge?'<span class="choice-badge">'+esc(mainBadge)+'</span>':''}<span class="choice-badge" data-current-lens-badge${active?.lens.sku===x.sku?'':' hidden'}>当前搭配</span>${saving?'<span class="choice-badge">更省的选择</span>':''}</div></div><h4>${titleHtml}</h4><div class="compare-meta"><span class="compare-index"><small>折射率</small><b>${Number(x.index).toFixed(2)}</b></span><span class="compare-material">${esc(x.material)}${publicLabel(x.design)?`<small>${esc(publicLabel(x.design))}</small>`:''}</span></div><p class="compare-brief">${esc(cardHighlight(x))}</p><div class="match-reason">${decisionHtml}</div><div class="compare-price"><span>${official?'官方指导价 / 副':'镜片参考落地价 / 副'}</span><strong>${money(a,b)}</strong>${guide}${costVisual}${upgradeCost}</div>${productDetails(x,i,brief)}</article>`;
    }).join('');
    const references=d.lens.configurationReferences||[];
    const extra=references.length?`<details class="fold configuration-references"><summary>更多配置资料 · ${references.length} 款</summary><div class="configuration-reference-grid">${references.map(x=>`<article><h4>${esc(lensTitle(x))}</h4><p>${Number(x.index).toFixed(2)} · ${esc(x.material)} · ${esc(publicLabel(x.design))}</p><p>${esc(cardHighlight(x))}</p>${x.confirmationReason?`<p class="hint">${esc(x.confirmationReason)}</p>`:""}<div class="reference-landing"><span>镜片参考落地价 / 副</span><strong>${money(x.priceMin,x.priceMax)}</strong></div>${Number.isFinite(x.priceOfficial)&&x.priceOfficial>0?`<p class="reference-official">官方指导价 ¥${esc(x.priceOfficial)} / 副</p>`:''}</article>`).join('')}</div></details>`:'';
    const empty=`<div class="selection-brief budget-target-empty"><h4>这次暂无合适的镜片搭配</h4><p>${esc(d.lens.noMatchReason||'核对完整加工范围和报价后再比较。')}</p></div>`;
    return `<section class="candidate-section" aria-labelledby="compareTitle">${section('compareTitle','镜片，比较着选。','')}${items.length?`<div class="compare-grid" style="--option-count:${Math.min(items.length,3)}">${cards}</div>`:empty}${extra}</section>`;
  }
  const accessoryRecommendations=(d,p)=>global.EyeRules.accessoryRecommendations(d,p);
  function accessories(d,p) {
    const items=accessoryRecommendations(d,p);
    if(!items.length)return '';
    return `<section class="accessory-section" aria-labelledby="accessoryTitle">${section('accessoryTitle','配件，先看适合你的。','')}<p class="accessory-intro">按你的活动和佩戴偏好，先看这 ${items.length} 项。</p><div class="accessory-grid" style="--accessory-count:${items.length}">${items.map(item=>`<article class="accessory-card" data-accessory-id="${item.id}"><div class="accessory-media"><img src="assets/illustrations/${item.image}?v=20261102-ui60" alt="${esc(item.alt)}" width="1200" height="900" loading="lazy" decoding="async"></div><div class="accessory-copy"><span class="detail-kicker">${item.kicker}</span><h4>${esc(item.title)}</h4><p class="accessory-reason">${esc(item.reason)}</p><p class="accessory-description">${esc(item.description)}</p></div></article>`).join('')}</div></section>`;
  }
  function accessoryAdvice(d,p) {
    return accessoryRecommendations(d,p).map(item=>`${item.title}：${item.reason}${item.description}`).join('\n\n');
  }
  function preparation() {
    return `<section class="preparation-section" aria-labelledby="preparationTitle">${section('preparationTitle','先看看，验配时怎么准备。','')}<div class="preparation-grid"><article><h4>镜架试戴</h4><p>低头、轻晃头部，镜架不明显滑落；鼻托贴合，鼻梁与耳后没有压痛。</p></article><article><h4>佩戴与调整</h4><p>试戴时留意镜腿是否夹紧或过长，开合是否顺畅；有不适时，请验配人员调整。</p></article><article><h4>验配前准备</h4><p>带上本次验光单、已有眼镜与历史记录，说明本次是否散瞳、佩戴感受及日常使用场景。</p></article></div></section>`;
  }
  function frameRecommendations(d) {
    if(!canCompare(d))return [];
    const f=d.frame||{};
    const options=Array.isArray(f.recommendations)?f.recommendations.filter(Boolean).slice(0,2):[];
    const fallback={key:'primary',material:f.material||'轻量非金属',title:f.material?`${f.material}全框`:'从贴合的全框开始试戴',why:['按日常活动和款式偏好，比较鼻梁承托与耳后贴合。'],tradeoff:'戴上镜片后，再比较重量与可调整范围。',fitChecks:[]};
    const usedImages=new Set();
    return (options.length?options:[fallback]).map((item,i)=>{
      const material=String(item.material||f.material||'');
      const defaultImage=/钛|合金|不锈钢/.test(material)?'frame-titanium.webp':/板材|醋酸/.test(material)?'frame-acetate.webp':'frame-tr90.webp';
      let image=/^[a-z0-9-]+\.(?:webp|png|jpe?g)$/i.test(item.image||'')&&item.image!=='frame-silicone.webp'?item.image:defaultImage;
      return {...item,key:item.key||`frame-${i+1}`,material,title:item.title||`${material}镜架`,why:(Array.isArray(item.why)?item.why:[]).filter(Boolean),fitChecks:(Array.isArray(item.fitChecks)?item.fitChecks:[]).filter(Boolean),image};
    }).filter(item=>{if(usedImages.has(item.image))return false;usedImages.add(item.image);return true;});
  }
  function frameFitChecklist(d) {
    const f=d.frame||{},list=f.fitChecklist;
    const priorities=f.personalizedFittingChecks||d.personalizedFittingChecks||[];
    const basic=Array.isArray(list)&&list.length?list:[{title:'稳定性',check:'低头、轻晃头部和走动，镜架不明显滑落。'},{title:'承托与贴合',check:'鼻托贴合，鼻梁与耳后没有明显压痛，镜腿不夹太阳穴。'},{title:'镜片位置',check:'请验配人员现场核对瞳距、瞳高与镜片位置，看看框线是否遮挡视线。'},{title:'开合与连接',check:'开合镜腿顺畅，铰链和连接处没有明显松动。'}];
    const seen=new Set();
    return [...priorities,...basic].filter(item=>{if(!item?.title||!item.check)return false;const key=item.title+'|'+item.check;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,4);
  }
  function frameFold(id,title,content,className) {
    return `<div class="result-fold ${className}" data-fold><button class="fold-toggle" type="button" aria-expanded="false" aria-controls="${id}"><span>${title}</span><i class="fold-sign" aria-hidden="true"></i></button><div class="fold-panel" id="${id}"><div class="fold-panel-inner"><div class="fold-inner-content">${content}</div></div></div></div>`;
  }
  function frameTypicalPrice(item) {
    const range=item.typicalPriceRange||item.roughPriceRange;
    if(Number.isFinite(range?.min)&&range.min>0&&Number.isFinite(range?.max)&&range.max>=range.min)return money(range.min,range.max);
    return range?.label||'比较同类基础款';
  }
  function framePairingText(item,index,primarySku) {
    if(!item.pairedLensLabel)return '';
    const cost=item.referenceCost;
    const total=cost&&Number.isFinite(cost.totalMin)&&Number.isFinite(cost.totalMax)?`整副合计估算${money(cost.totalMin,cost.totalMax)}`:'取得镜片报价后再比较整副费用';
    const changed=index>0&&item.pairedLensSku&&primarySku&&item.pairedLensSku!==primarySku;
    return `搭配${item.pairedLensLabel}，${total}。${changed?'此方案同时更换镜片。':''}`;
  }
  const pairingOptions = d => global.EyeRules.selection.options(d);
  const pairingCost = (item,lens,budget) => global.EyeRules.selection.cost(item,lens,budget);
  const currentPairing = d => global.EyeRules.selection.current(d);
  const selectFrame = (d,key) => global.EyeRules.selection.selectFrame(d,key);
  const selectionDecision = d => global.EyeRules.selection.snapshot(d);
  const restorePreferences = (next,previous) => global.EyeRules.selection.restore(next,previous);
  function overview(d) {
    if(!canCompare(d))return '';
    const pick=currentPairing(d),lens=pick?.lens||d.lens.recommended;
    return `<section class="result-overview" aria-label="配镜方案概览"><div class="recommendation-core"><div class="core-item"><span>${pick?'当前镜片':'先比较镜片'}</span><strong class="lens-summary"><span>${Number(lens?.index||d.lens.index).toFixed(2)}</span><span>${esc(d.lens.designLabel)}</span></strong><small>${esc(lens?.material||d.lens.material)} / ${esc(lens?.design||d.lens.surface)}</small></div><div class="core-item"><span>${pick?'当前镜架':'再搭配镜架'}</span><strong class="frame-summary">${esc(pick?.frame.material||'挑选适合的镜架')}</strong><small>${pick?esc(pick.frame.shapeLabel+' · '+pick.frame.colorLabel):'在下方挑款式、配镜片，点“选用这套”查看合计'}</small></div></div></section>`;
  }
  function selectedSummary(d,p) {
    const pick=currentPairing(d);
    if(!pick)return '<div class="current-plan-empty"><p>选好镜架与镜片后，点“选用这套”，这里会整理你的搭配。</p></div>';
    const {frame,lens,cost}=pick;
    return `<section class="current-plan" aria-label="当前搭配"><div class="current-plan-header"><div class="current-plan-image">${framePhoto(frame)}</div><div class="current-plan-copy"><span class="detail-kicker">当前搭配</span><h4>${esc(frame.material)} · ${esc(frame.shapeLabel)}</h4><p class="current-plan-color">${esc(frame.colorLabel)}</p><p class="current-plan-lens">${esc(lensTitle(lens))}<br><span>${Number(lens.index).toFixed(2)} · ${esc(lens.material)} · ${esc(lens.design)}</span></p></div></div><dl class="current-plan-cost"><div><dt>镜片参考落地价 / 副</dt><dd>${money(cost.lensMin,cost.lensMax)}</dd></div><div><dt>镜架参考价</dt><dd>${money(cost.frameMin,cost.frameMax)}</dd></div>${cost.feeTotal?`<div><dt>另计必要服务</dt><dd>¥${cost.feeTotal}</dd></div>`:''}</dl><div class="current-plan-total"><span>整副合计</span><strong>${money(cost.totalMin,cost.totalMax)}</strong></div><div class="current-plan-actions">${!cost.targetFit&&cost.totalMax>d.budgetPlan.max?'<p class="reader-over-budget">这套搭配超出预算范围，可换一款镜片比较。</p>':''}<button class="btn btn-primary" id="btnCopyCurrent" type="button">复制当前搭配</button></div></section>`;
  }
  function materialContrast(item,compact=false) {
    const key=item.key==='soft-contact'?'soft':item.key;
    if(compact){
      const short={
        tr90:['轻巧、有弹性','轻盈、通透','常见一体式，尺寸要贴合'],
        acetate:['更扎实，留意整副重量','轮廓鲜明，纹理突出','常见一体式，留意承重'],
        titanium:['轻巧、挺括','纤细金属线条','常见独立可调式'],
        soft:['柔软，偏小龄儿童','圆润小全框','先看鼻梁与耳后承托']
      };
      if(short[key])return ['佩戴感受','外观质感','鼻梁贴合'].map((label,i)=>[label,short[key][i]]);
    }
    const facts={
      tr90:[['佩戴感受','框身轻巧、有弹性，偏向日常活动与久戴轻便。'],['外观质感','线条轻盈，雾面或通透配色更轻快。'],['鼻梁贴合','常见一体鼻托，优先挑鼻梁尺寸贴合的款式。']],
      acetate:[['佩戴感受','框身更扎实，轮廓较厚，装片后多比较鼻梁承重。'],['外观质感','板材轮廓鲜明，抛光质感与纹理更突出。'],['鼻梁贴合','常见一体鼻托，鼻梁接触面与尺寸尤其关键。']],
      titanium:[['佩戴感受','细框轻巧、结构挺括，鼻托与镜腿便于细调。'],['外观质感','纤细金属线条，金属光泽更明显。'],['鼻梁贴合','常见独立可调鼻托，可细调高度与接触位置。']],
      soft:[['佩戴感受','柔软接触面，先照顾小龄儿童鼻梁与耳后承托。'],['外观质感','小尺寸全框，轮廓圆润，便于比较视野。'],['鼻梁贴合','先试儿童尺寸，再检查低头转头时是否稳固。']],
    };
    return facts[key]||[['材质特点',item.tradeoff||'比较整副重量与贴合。']];
  }
  function copyPlan(d,p,sample=false) {
    const pick=currentPairing(d);
    if(canCompare(d)&&!pick)return '';
    const signed=v=>v===null||v===undefined?'待补充':(Number(v)>0?'+':'')+Number(v).toFixed(2)+'D';
    const rx=(label,eye)=>{const raw=eye.original||eye;return label+'：球镜 '+signed(raw.sph)+'，散光 '+signed(raw.cyl)+(raw.cyl?'，轴位 '+(raw.axis??'待补充')+'°':'');};
    const lines=[sample?'示例选购清单':d.comparisonOnly?'配镜选购比较（待处方确认）':'配镜选购清单',p.age+' 岁 · 整副预算 ¥'+p.budget,rx('左眼',p.left),rx('右眼',p.right)];
    const single=Number.isFinite(p.pdRight)&&Number.isFinite(p.pdLeft);
    lines.push(single?'单眼瞳距：右 '+p.pdRight+' mm / 左 '+p.pdLeft+' mm':p.pd?'瞳距：'+p.pd+' mm':'瞳距：待测量');
    if(Number.isFinite(p.frameA)&&Number.isFinite(p.frameDBL))lines.push('目标镜架尺寸参考：'+p.frameA+'□'+p.frameDBL+'，以实物试戴为准');
    if(pick){
      const {frame,lens,cost}=pick,title=lensTitle(lens),design=publicLabel(lens.design);
      lines.push('镜架：'+frame.material+' · '+frame.shapeLabel+' · '+frame.colorLabel,
        '镜片：'+title+' · '+Number(lens.index).toFixed(2)+' '+lens.material+(design&&!title.includes(design)?' · '+design:''),
        '镜片参考：'+money(cost.lensMin,cost.lensMax)+' / 副；镜架参考：'+money(cost.frameMin,cost.frameMax),
        cost.feeTotal?'另计必要服务：¥'+cost.feeTotal:'',
        '整副合计（参考）：'+money(cost.totalMin,cost.totalMax));
    }else lines.push('待确认：'+d.alerts.filter(a=>a.blocksRecommendation).map(a=>a.title).slice(0,2).join('；'));
    lines.push(d.comparisonOnly?'到店核对：先请儿童眼科确认处方，再核对瞳距/瞳高、镜架尺寸和最终报价。':'到店核对：携带原始验光单，确认处方、瞳距/瞳高、镜架尺寸和最终报价。');
    return lines.filter(Boolean).join('\n');
  }
  const selectPairing=(d,key,sku)=>global.EyeRules.selection.selectLens(d,key,sku);
  function sportsPlan(d) {
    const plan=d.sportsPlan;
    if(!canCompare(d)||!plan)return '';
    return `<section class="sports-plan" aria-label="运动防护搭配"><span class="detail-kicker">运动防护</span><h4>${esc(plan.title)}</h4><p>${esc(plan.lens)}</p><p>${esc(plan.frame)}</p><p>${esc(plan.note)}</p><small>${esc(plan.quote)}</small></section>`;
  }
  function selectFrameStyle(d,key,shape) {
    const item=[...(d.frame?.recommendations||[]),...(d.frame?.materialLibrary||[])].find(x=>x.key===key),variant=item?.variants?.find(x=>x.key===shape);
    if(!variant||item.shape===shape)return false;
    Object.assign(item,{shape:variant.key,shapeLabel:variant.label,image:variant.image,imageVariants:variant.imageVariants,atlasIndex:variant.atlasIndex,userSelectedShape:true,shapeAdvice:`你已选用${variant.label}。`});
    return true;
  }
  function selectFrameColor(d,key,color) {
    const item=[...(d.frame?.recommendations||[]),...(d.frame?.materialLibrary||[])].find(x=>x.key===key),choice=item?.colors?.find(x=>x.key===color);
    if(!choice||item.color===color)return false;
    Object.assign(item,{color:choice.key,colorLabel:choice.label,colorSwatch:choice.swatch,colorIndex:choice.index,userSelectedColor:true,
      colorAdvice:`你已选用${choice.label}，可继续切换颜色比较。`});
    return true;
  }
  function framePhotoSource(item) {
    const sheet=String(item.image||'').replace(/\.png$/i,'.webp');
    return item.imageVariants?.[item.colorIndex]||global.__FRAME_IMAGE_TILES__?.[sheet]?.[item.colorIndex]||item.image;
  }
  function framePhoto(item) {
    const alt=`${item.material} ${item.shapeLabel||''} ${item.colorLabel||''}款式示意`;
    if(!Number.isInteger(item.colorIndex))return `<figure class="frame-picture"><img src="assets/illustrations/${esc(item.image)}" alt="${esc(alt)}" width="1200" height="900" loading="lazy" decoding="async"><figcaption class="frame-image-caption">款式与配色示意</figcaption></figure>`;
    if(Number.isInteger(item.atlasIndex))return `<figure class="frame-picture"><div class="frame-photo is-studio-fallback" role="img" aria-label="${esc(alt)}" style="--studio-x:${item.atlasIndex%2*100}%;--studio-y:${Math.floor(item.atlasIndex/2)*50}%;background-image:url('assets/illustrations/${esc(item.image)}')"></div><figcaption class="frame-image-caption">款式与配色示意</figcaption></figure>`;
    const source=framePhotoSource(item),tile=!!item.imageVariants?.[item.colorIndex]||source!==item.image;
    const position=tile?'center':['0% 0%','100% 0%','0% 100%','100% 100%'][item.colorIndex]||'0% 0%';
    return `<figure class="frame-picture"><div class="frame-photo${tile?' is-tile':''}" role="img" aria-label="${esc(alt)}" style="background-image:url('assets/illustrations/${esc(source)}');background-position:${position}"></div><figcaption class="frame-image-caption">款式与配色示意</figcaption></figure>`;
  }
  function frameStyleControl(item) {
    return `${item.colors?.length?`<div class="frame-color-choices" role="group" aria-label="${esc(item.material)}颜色">${item.colors.map(c=>`<button type="button" data-frame-color="${esc(c.key)}" class="${c.key===item.color?'is-on':''}" aria-label="${esc(c.label)}" title="${esc(c.label)}" aria-pressed="${c.key===item.color}"><i style="background:${c.swatch}" aria-hidden="true"></i></button>`).join('')}</div>`:''}${item.variants?.length?`<div class="frame-style-choices" role="group" aria-label="${esc(item.material)}框型">${item.variants.map(v=>`<button type="button" data-frame-style="${esc(v.key)}" class="${v.key===item.shape?'is-on':''}" aria-pressed="${v.key===item.shape}">${esc(v.label)}</button>`).join('')}</div>`:''}`;
  }
  function pairingNote(item,d) {
    const c=item.referenceCost;
    if(!c)return '取得镜片与镜架报价后，再比较整副费用。';
    return `镜片 ${money(c.lensMin,c.lensMax)} + 镜架 ${money(c.frameMin,c.frameMax)}${c.feeTotal?` + 必要服务 ¥${c.feeTotal}`:''}。${!c.targetFit&&c.totalMax>d.budgetPlan.max?'这套搭配可能超出预算，可换一款镜片比较。':''}`;
  }
  function framePairingCard(item,index,primarySku,d) {
    if(!item.pairedLensLabel)return '';
    const cost=item.referenceCost;
    const total=cost&&Number.isFinite(cost.totalMin)&&Number.isFinite(cost.totalMax)?money(cost.totalMin,cost.totalMax):'询问整副报价';
    const choices=pairingOptions(d,item).filter(x=>pairingCost(item,x,d.budgetPlan));
    const control=choices.length?`<label class="frame-paired-lens"><span class="sr-only">${esc(item.material)}镜架搭配的镜片</span><select data-frame-lens data-frame-key="${esc(item.key)}" aria-describedby="pairing-note-${index}">${choices.map(x=>`<option value="${esc(x.sku)}"${x.sku===item.pairedLensSku?' selected':''}>${esc(lensTitle(x))} · ${Number(x.index).toFixed(2)} ${esc(x.material)}</option>`).join('')}</select></label>`:`<p class="frame-paired-lens">${esc(item.pairedLensLabel)}</p>`;
    return `<div class="frame-paired-plan" data-paired-lens-sku="${esc(item.pairedLensSku||'')}"><span class="detail-kicker">搭配镜片</span>${control}<div class="frame-reference-price" aria-live="polite" aria-atomic="true"><span>整副合计</span><strong>${total}</strong></div><p class="frame-price-note pairing-note" id="pairing-note-${index}">${esc(pairingNote(item,d))}</p><p class="frame-price-note confirmation-note">${esc(item.pairedLensRequiresProfessionalConfirmation?item.pairedLensConfirmationReason||'日常佩戴，核对材料与耐冲击配置。':'')}</p><button type="button" class="btn frame-select" data-select-frame="${esc(item.key)}" aria-pressed="${d.currentFrameKey===item.key}">${d.currentFrameKey===item.key?'当前搭配':'选用这套'}</button></div>`;
  }
  function frameAdvice(d) {
    const choices=frameRecommendations(d);
    if(!choices.length)return '';
    const primarySku=choices[0]?.pairedLensSku||d.lens?.recommended?.sku;
    const parts=choices.map((item,i)=>`${i?'备选':'镜架优先比较'}${item.title}。${item.why.map(text=>text.replace(/[。；]+$/u,'')).join('；')}${item.tradeoff?`。要留意：${item.tradeoff}`:''}${item.fitChecks.length?`。到店核对：${item.fitChecks.join('；')}`:''}${item.pairedLensLabel?`。${framePairingText(item,i,primarySku)}`:''}`);
    if(!choices[0].fitChecks.length)parts.push('试戴时'+frameFitChecklist(d).slice(0,2).map(item=>item.check).join(''));
    return parts.join('\n\n');
  }
  function frame(d,p) {
    if(!canCompare(d))return preparation();
    const f=d.frame||{};
    const options=frameRecommendations(d);
    const primarySku=options[0]?.pairedLensSku||d.lens?.recommended?.sku;
    const cards=options.map((item,i)=>`<article class="frame-recommendation-card${i===0?' is-primary':''}" data-frame-key="${esc(item.key)}"><div class="frame-recommendation-media">${framePhoto(item)}</div><div class="frame-recommendation-copy"><div class="frame-style-header"><span class="detail-kicker">${i===0?(d.comparisonOnly?'试戴比较':'优先试戴'):'另一种选择'}</span><h4>${esc(item.material)}全框</h4>${frameStyleControl(item)}</div><dl class="frame-why frame-material-comparison">${materialContrast(item,true).map(([label,text])=>`<div><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl><p class="frame-basic-range"><span class="frame-row-label">镜架参考价</span><span class="frame-price-value">${esc(frameTypicalPrice(item))}</span></p>${framePairingCard(item,i,primarySku,d)}</div></article>`).join('');
    const checklist=frameFitChecklist(d).map(item=>`<article class="frame-fit-check"><h5>${esc(item.title)}</h5><p>${esc(item.check)}</p></article>`).join('');
    const quoteChecks=['确认镜片、镜架与加工服务包含哪些费用。','核对鼻托、镜腿的调校方式和售后服务。'];
    const quoteContent=`<ul class="frame-checks is-plain">${quoteChecks.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`;
    return `<section class="fit-section" aria-labelledby="fitTitle">${section('fitTitle','镜架，按孩子的情况选。','试戴方向')}<div class="frame-intro"><p>先选贴合的材质与款式，再搭配上面比较过的镜片。</p></div><div class="frame-recommendation-grid">${cards}</div><div id="currentPairingSummary" class="current-pairing-summary">${selectedSummary(d,p)}</div>${sportsPlan(d)}${frameFold('frame-fit-checks','到店试戴要点',`<div class="frame-fit-checklist">${checklist}</div>`,'frame-fit-details')}${frameFold('frame-quote-checks','拿到报价时，再核对这几项',quoteContent,'frame-quote-details')}</section><div id="accessoryRoot">${accessories(selectionDecision(d),p)}</div>`;
  }
  function frameDetails(d) {
    return '<div class="frame-detail-grid"><div class="frame-detail-copy"><p class="detail-kicker">FIT CHECK / 试戴三步</p><ul class="frame-checks"><li><b>稳定性</b><span>低头、轻晃头部，镜架不明显滑落。</span></li><li><b>鼻托贴合</b><span>鼻梁与耳后没有压痛，镜腿不夹太阳穴。</span></li><li><b>铰链</b><span>开合顺畅，连接处没有明显松动。</span></li></ul></div><figure class="frame-detail-media"><img src="assets/illustrations/frame-hinge.webp" alt="铰链与镜腿连接示意" width="1200" height="900" loading="lazy" decoding="async"><figcaption>铰链与镜腿</figcaption></figure></div>';
  }
  function eyeText(eye) {
    const s=eye.original.sph,c=eye.original.cyl;
    const sphere=s<0?`近视 ${Math.round(Math.abs(s)*100)} 度`:s>0?`远视 ${Math.round(s*100)} 度`:'球镜为 0 度';
    return `${sphere}，${c===null?'散光数据待补':c===0?'没有散光':`散光 ${Math.round(Math.abs(c)*100)} 度`}`;
  }
  function familySummary(d,p) {
    const choices=frameRecommendations(d);
    const primarySku=choices[0]?.pairedLensSku||d.lens?.recommended?.sku;
    const values=[['镜架先试',choices[0]?.title],['首选搭配',choices[0]?.pairedLensLabel?framePairingText(choices[0],0,primarySku):''],['再比较',choices[1]?.title],['备选搭配',choices[1]?.pairedLensLabel?framePairingText(choices[1],1,primarySku):''],['尺寸与重量','按孩子实际脸宽、鼻梁承托和戴上镜片后的感受现场核对']].filter(x=>x[1]);
    return `<div class="family-reading"><div class="reading-eyes"><article><span>左眼</span><p>${esc(eyeText(p.left))}</p></article><article><span>右眼</span><p>${esc(eyeText(p.right))}</p></article></div>${p.pd?`<p>两眼瞳孔之间相隔 <b>${esc(p.pd)} 毫米</b>，验配时还要结合单眼瞳距、瞳高与具体镜架核对镜片位置。</p>`:''}${canCompare(d)?`<dl class="parent-specs">${values.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}</div>`;
  }
  function frameReason(item) {
    return {tr90:'偏轻巧，便于日常活动。',titanium:'鼻托便于调节，方便细调鼻梁贴合。',acetate:'轮廓鲜明，款式和质感更突出。',
      'soft-contact':'接触面柔软，先照顾小龄孩子的贴合。'}[item.key]||item.why?.[0]||'按实际尺寸与贴合选择。';
  }
  function explanationContent(d,p) {
    if(d.comparisonOnly)return {review:"当前搭配仅用于比较资料与价格，尚未确认处方。请儿童眼科确认后，再核对产品适用年龄、加工范围和验配要求。"};
    const selected=currentPairing(d);d=selectionDecision(d);
    if(!canCompare(d)){
      const actions=d.alerts.filter(a=>a.blocksRecommendation).map(a=>a.action).join('\n\n')||'先补齐验光单上的信息，再继续比较镜片。';
      return {review:actions+'\n\n可先查看试戴与验配准备建议。'};
    }
    const x=d.lens.recommended,choices=d.lens.displayCandidates||d.lens.matches||[];
    const alternatives=choices.filter(other=>other.sku!==x?.sku).slice(0,2).map(other=>`${lensTitle(other)}：${Number(other.index).toFixed(2)}、${other.material}；${lensComparison(other,x,d.lens.upgrades?.length?'预算内备选':'首选').map(([label,text])=>label+'：'+text).join(' ')}`);
    const scenes={study:'日常上课',reading:'阅读',screen:'屏幕用眼',sport:'体育运动',outdoor:'户外活动'};
    const uses=(p.scenes||[]).map(key=>scenes[key]).filter(Boolean).join('、');
    const first=`这次按什么考虑：${p.age} 岁，左眼${eyeText(p.left)}；右眼${eyeText(p.right)}。${uses?`日常需要包括${uses}。`:''}整副预算为 ¥${p.budget}，下面的选择同时考虑验光数据范围、镜片材料、使用场景与费用。`;
    const high=Math.min(p.left.sph+p.left.cyl/2,p.right.sph+p.right.cyl/2)<=-6;
    const design=d.lens.design==='离焦'?'按你填写的专业建议，比较用于近视管理的离焦设计。':'按你填写的普通单光需求，优先比较清晰度、材料与日常使用。';
    const index=high?(x?.index>=1.67?`本次优先比较 ${Number(x.index).toFixed(2)}，结合小全框控制镜片边缘厚度。`:'当前候选侧重抗冲击材料；高度近视可进一步比较1.67／1.74方案的厚度与佩戴感受。'):`本次比较 ${Number(x?.index||d.lens.index).toFixed(2)}，${x?.requiresPrescriptionConfirmation?'完整加工范围仍需核对':'已记录的双眼加工参数未发现冲突'}。`;
    const features=(x?.comparisonNotes||[]).filter(note=>!/首选|参考价|成交/.test(note)).slice(0,2).map(note=>note.replace(/[。；]+$/u,'')).join('；');
    const lens=x?`${selected?'当前镜片为什么这样选':d.lens.upgrades?.length?'预算内备选为什么这样选':'为什么首选这款'}：${lensTitle(x)}。${design}${index}${features?`这款的特点是${features}。`:''}`:`镜片方向：${d.lens.designLabel}，${d.lens.material}。${design}`;
    const compare=alternatives.length?'另外几款怎么取舍：'+alternatives.join('\n'):'';
    const frames=frameRecommendations(d).filter(item=>!selected||item.key===selected.frame.key);
    const frame=frames.length?'镜架为什么这样选：'+frames.map(item=>`${item.material}：${frameReason(item)}`).join('\n'):'';
    const cost=frames.filter(item=>item.referenceCost).map((item,i)=>{
      const c=item.referenceCost;
      return `${i?'备选镜架':'优先镜架'}当前搭配${lensTitle(choices.find(l=>l.sku===item.pairedLensSku)||{name:item.pairedLensLabel})}，镜片参考 ${money(c.lensMin,c.lensMax)} / 副，加上该材质镜架${c.feeTotal?`与必要服务 ¥${c.feeTotal}`:''}后，整副估算 ${money(c.totalMin,c.totalMax)}。${!c.targetFit&&c.totalMax>d.budgetPlan.max?'当前搭配可能超出预算。':''}`;
    });
    const budget=cost.length?'预算怎么算：'+cost.join('\n')+'\n整副合计随镜片选择即时更新。':'';
    const confirmation=[x?.confirmationReason?x.confirmationReason+'。':'',(p.scenes||[]).includes('sport')?'碰撞运动选配成套运动护目镜。':'',high?'试戴小全框，比较装片后的厚度与整副重量。':''].filter(Boolean).join('');
    return {first,lens,compare,frame,budget,confirmation:confirmation?'选定前还要确认：'+confirmation:''};
  }
  function explanation(d,p) {
    return Object.values(explanationContent(d,p)).filter(Boolean).join('\n\n').replace(/处方/g,'验光数据');
  }
  function reading(d,p) {
    if(d.comparisonOnly)return `<section class="reader-section"><h4>选购比较参考，待处方确认</h4><p>${esc(explanationContent(d,p).review)}</p></section>`;
    const selected=currentPairing(d);d=selectionDecision(d);
    const content=explanationContent(d,p);
    const paragraphs=text=>String(text||'').split(/\n+/).filter(Boolean).map(line=>`<p>${esc(line)}</p>`).join('');
    if(!canCompare(d))return `<section class="reader-section"><h4>先确认这些信息</h4>${paragraphs(content.review)}</section>`;
    const lens=d.lens.recommended,frames=frameRecommendations(d).filter(item=>!selected||item.key===selected.frame.key),choices=d.lens.displayCandidates||d.lens.matches||[];
    const alternatives=choices.filter(x=>x.sku!==lens?.sku).slice(0,2);
    const sceneNames={study:'日常上课',reading:'阅读',screen:'屏幕',sport:'体育运动',outdoor:'户外'};
    const uses=(p.scenes||[]).map(x=>sceneNames[x]).filter(Boolean);
    const choiceCards=alternatives.map(x=>`<article class="reader-alternative"><span class="detail-kicker">${Number(x.index).toFixed(2)} · ${esc(x.material)}</span><h5>${esc(lensTitle(x))}</h5><p>${esc(lensComparison(x,lens).map(([label,text])=>label+'：'+text).join(' '))}</p></article>`).join('');
    const frameCards=frames.map(item=>`<article class="reader-frame">${framePhoto(item)}<div><span class="detail-kicker">${esc(item.shapeLabel||'全框')} · ${esc(item.colorLabel||'按喜好选色')}</span><h5>${esc(item.material)}</h5><p>${esc(frameReason(item))}</p></div></article>`).join('');
    const budgets=frames.filter(item=>item.referenceCost&&[item.referenceCost.lensMin,item.referenceCost.lensMax,item.referenceCost.frameMin,item.referenceCost.frameMax].every(Number.isFinite)).map(item=>{
      const c=item.referenceCost,lensMiddle=(c.lensMin+c.lensMax)/2,frameMiddle=(c.frameMin+c.frameMax)/2;
      const share=Math.max(0,Math.min(100,100*lensMiddle/(lensMiddle+frameMiddle||1)));
      return `<article class="reader-budget"><div class="reader-budget-head"><h5>${esc(item.material)} · ${esc(item.shapeLabel||'全框')}</h5><strong>${money(c.totalMin,c.totalMax)}</strong></div><p class="reader-pairing">当前搭配 ${esc(lensTitle(choices.find(l=>l.sku===item.pairedLensSku)||{name:item.pairedLensLabel}))}</p><div class="reader-cost-bar" aria-hidden="true"><span style="width:${share.toFixed(2)}%"></span><span style="width:${(100-share).toFixed(2)}%"></span></div><dl class="reader-cost-legend"><div><dt><i class="lens-dot" aria-hidden="true"></i>镜片参考 / 副</dt><dd>${money(c.lensMin,c.lensMax)}</dd></div><div><dt><i class="frame-dot" aria-hidden="true"></i>镜架参考价</dt><dd>${money(c.frameMin,c.frameMax)}</dd></div>${c.feeTotal?`<div><dt>另计必要服务</dt><dd>¥${c.feeTotal}</dd></div>`:''}</dl>${!c.targetFit&&c.totalMax>d.budgetPlan.max?'<p class="reader-over-budget">当前搭配可能超出预算，可换一款镜片比较。</p>':''}</article>`;
    }).join('');
    const gender={boy:'男孩',girl:'女孩'}[p.gender];
    return `<section class="reader-section"><div class="reader-heading"><span class="detail-kicker">这次按什么考虑</span><span>${esc(p.age)} 岁${gender?' · '+gender:''} · 预算 ¥${esc(p.budget)}</span></div><div class="reader-eyes">${[['左眼',p.left],['右眼',p.right]].map(([label,eye])=>`<article><span>${label}</span><strong>${esc(eyeText(eye).split('，')[0])}</strong><p>${esc(eyeText(eye).split('，').slice(1).join('，'))}</p></article>`).join('')}</div>${uses.length?`<div class="reader-uses">${uses.map(name=>`<span>${esc(name)}</span>`).join('')}</div>`:''}</section><section class="reader-section reader-primary"><span class="detail-kicker">${selected?'当前镜片怎么考虑':d.lens.upgrades?.length?'预算内备选为什么这样选':'为什么首选这款'}</span><h4>${esc(lens?lensTitle(lens):d.lens.designLabel)}</h4>${paragraphs(content.lens.replace(/^(?:为什么首选这款|当前镜片为什么这样选|预算内备选为什么这样选)：[^。]+。/,''))}</section>${choiceCards?`<section class="reader-section"><h4>另外几款怎么取舍</h4><div class="reader-alternatives">${choiceCards}</div></section>`:''}<section class="reader-section"><h4>镜架为什么这样选</h4><div class="reader-frames">${frameCards}</div></section>${budgets?`<section class="reader-section"><h4>预算怎么算</h4><div class="reader-budgets">${budgets}</div><p class="reader-footnote">整副合计＝镜片参考落地价＋所选材质的镜架参考价。</p></section>`:''}${content.confirmation.replace(/^选定前还要确认：/,'')?`<section class="reader-section reader-confirmation"><h4>验配要点</h4>${paragraphs(content.confirmation.replace(/^选定前还要确认：/,''))}</section>`:''}`;
  }
  function conversation(p,d) {
    const myopic=Math.min(p.left.sph+p.left.cyl/2,p.right.sph+p.right.cyl/2)<=-.5;
    const questions=canCompare(d)?[(d.lens.displayCandidates||d.lens.matches||[]).length>1?'这几款最主要的区别是什么？':'为什么推荐这款镜片？','为什么推荐这种镜架？','这些配件为什么适合孩子？',d.lens.recommended?.category==='离焦'?'离焦镜片要怎么戴？':myopic?'需要考虑离焦镜片吗？':'孩子现在需要配镜吗？']:['镜架试戴时要注意什么？','验配前需要准备哪些材料？','目前还需要向专业人员确认什么？'];
    return `<section class="conversation-section" aria-labelledby="conversationTitle">${section('conversationTitle','还有不清楚的，直接问。','')}<div class="question-prompts">${questions.map(q=>`<button type="button" data-question="${q}">${q}</button>`).join('')}</div><div class="chat-status-row"><span id="chatState" role="status"></span><button id="btnCancelChat" type="button" class="text-button" hidden>停止回复</button></div><div id="chatLog" class="chat-log" aria-live="polite"></div><label class="sr-only" for="chatInput">你的配镜问题</label><div class="chat-input-row"><textarea id="chatInput" rows="2" maxlength="1200" placeholder="例如：店员推荐换另一种镜片，适合孩子吗？"></textarea><button class="btn btn-primary" type="button" id="btnSend">发送</button></div></section>`;
  }
  global.YouthUI={lensTitle,productDescription,comparison,frame,frameDetails,preparation,accessoryRecommendations,accessories,familySummary,explanation,reading,conversation,eyeText,pairingOptions,pairingCost,selectPairing,pairingNote,selectFrameStyle,selectFrameColor,framePhoto,framePhotoSource,frameStyleControl,lensComparison,currentPairing,selectFrame,selectionDecision,restorePreferences,overview,selectedSummary,materialContrast,copyPlan,priceBasisText};
})(window);
