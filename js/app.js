/* UI state is ephemeral. Rule calculations never depend on model output. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const parentText = (v) => String(v ?? '').replace(/配镜处方/g,'配镜数据').replace(/处方/g,'验光数据');
  const esc = (v) => String(v ?? '').replace(/处方/g,'验光数据').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (v) => (v > 0 ? '+' : '') + Number(v).toFixed(2);
  const range = (x) => `¥${x.priceMin || x.price}–${x.priceMax || x.price}`;
  const state = { ready:false, chunks:[], products:[], index:null, profile:null, decision:null, revision:0,
    step:1, reached:1, controllers:new Set(), history:[], busy:false, image:null, candidate:null, imageSeq:0, imageController:null, sample:false, sampleSnapshot:null, samplePlan:null, qaSession:null, computing:false,
    editing:false, resultForm:null, resultSample:false,recordImported:false,recordType:"unknown",confirmedRevision:null };

  function cancelRequests(clearHistory = true) {
    state.revision++;
    for (const c of state.controllers) c.abort();
    state.controllers.clear(); state.busy = false; if(clearHistory){state.history=[];state.qaSession=null;}
  }
  function goStep(n) {
    const snapshot=EyeUI.beforeStep(n);
    state.step = n; state.reached = Math.max(state.reached, n);
    $$('.step-panel').forEach((p) => { p.hidden = Number(p.dataset.panel) !== n; });
    $$('.step').forEach((b) => {
      const i = Number(b.dataset.step);
      b.disabled = i > state.reached || (i === 4 && !state.decision);
      b.classList.toggle('is-active', i === n); b.classList.toggle('is-done', i < n);
      if (i === n) b.setAttribute('aria-current','step'); else b.removeAttribute('aria-current');
    });
    syncEditState();EyeUI.afterStep(n,snapshot);
  }
  const formFields=['pdRight','pdLeft','frameA','frameDBL','oldFrameA','oldFrameDBL','oldTemple','faceShape','faceWidth','appearancePriority','age','pd','add','prescribedDesign','professionalConfirmed','lastMonths','lastSphL','lastSphR','lSph','lCyl','lAxis','lVa','rSph','rCyl','rAxis','rVa','vaType','budget','metalAllergy'];
  function captureForm() {
    return {recordImported:state.recordImported,recordType:state.recordType,confirmedRevision:state.confirmedRevision,fields:Object.fromEntries(formFields.map(id=>[id,['metalAllergy','professionalConfirmed'].includes(id)?$('#'+id).checked:$('#'+id).value])),groups:Object.fromEntries($$('.segmented[data-group],.chips[data-group]').map(group=>[group.dataset.group,Array.from(group.querySelectorAll('.is-on')).map(b=>b.dataset.value)]))};
  }
  function restoreForm(snapshot) {
    state.recordImported=!!snapshot.recordImported;state.recordType=snapshot.recordType||"unknown";state.confirmedRevision=snapshot.confirmedRevision||null;
    for(const [id,value] of Object.entries(snapshot.fields))if(['metalAllergy','professionalConfirmed'].includes(id))$('#'+id).checked=value;else $('#'+id).value=value;
    $$('.segmented[data-group],.chips[data-group]').forEach(group=>group.querySelectorAll('button[data-value]').forEach(b=>{const on=(snapshot.groups[group.dataset.group]||[]).includes(b.dataset.value);b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));}));
  }
  function edit(n = 1) {
    cancelRequests(); resetImage();
    if(state.sample&&state.sampleSnapshot&&n===1){restoreForm(state.sampleSnapshot);if(state.samplePlan)Object.assign(state,state.samplePlan);state.sample=false;state.sampleSnapshot=null;state.samplePlan=null;syncAge();EyeUI.syncBudgets();}
    state.editing=!!state.decision;goStep(n);
  }
  function formChanged() {
    return JSON.stringify(captureForm())!==JSON.stringify(state.resultForm);
  }
  function syncEditState() {
    const visible=state.editing&&state.step!==4;
    $('#editReturn').hidden=!visible;
    $('#editReturnText').textContent=visible&&formChanged()?'资料已修改，查看参考方案时会重新计算。':'原来的搭配已保留，可以随时返回。';
    $('#btnReturnToResult').textContent=(visible&&formChanged()?'放弃修改，':'')+(state.resultSample?'返回示例方案':visible&&formChanged()?'返回原方案':'返回当前方案');
    $('#btnCompute').textContent=state.editing?'更新方案':'查看参考方案';
  }
  function returnToResult() {
    if(!state.decision||!state.resultForm)return;
    cancelRequests();resetImage();clearErrors();restoreForm(state.resultForm);
    state.sample=state.resultSample;state.editing=false;syncAge();EyeUI.syncBudgets();EyeUI.enhanceSelects();goStep(4);
  }
  function showReference() {
    if(state.editing&&formChanged())return compute();
    returnToResult();
  }
  function selected(group) { return $(`.segmented[data-group="${group}"] .is-on`)?.dataset.value || null; }
  function chips(group) { return $$(`.chips[data-group="${group}"] .is-on`).map((b) => b.dataset.value); }
  function historySphere(raw) {
    const text=String(raw??'').trim().replace(/−/g,'-');
    if(!text)return '';
    const value=Number(text);
    if(!Number.isFinite(value))return text;
    // 家长填写“度”；验光单上的小数或整数处方（如 -1.75、-2）也可照抄。
    return Math.abs(value)<=20?value:value/100;
  }
  function profile() {
    const minor = Number($('#age').value) < 18;
    const val = (id) => $('#'+id).value;
    const result={ recordType:state.recordType,faceShape:val('faceShape'),faceWidth:val('faceWidth'),appearancePriority:val('appearancePriority'),oldFrameA:val('oldFrameA'),oldFrameDBL:val('oldFrameDBL'),oldTemple:val('oldTemple'),age:val('age'), gender:selected('gender')||'unspecified', pd:val('pd'), budget:val('budget'),
      pdRight:val('pdRight'),pdLeft:val('pdLeft'),frameA:val('frameA'),frameDBL:val('frameDBL'),confirmedLensMaterial:selected('lensMaterial')||'unknown',
      firstPair: minor ? selected('firstPair') === null ? null : selected('firstPair') === 'yes' : false,
      dilated: minor && selected('firstPair') === 'yes' ? selected('dilated') || 'unknown' : 'unknown',
      prescribedDesign: minor ? $('#prescribedDesign').value : 'unknown', professionalConfirmed:$('#professionalConfirmed').checked,recordImported:state.recordImported,
      lastExamMonths:minor ? val('lastMonths') : null, lastSphR:minor ? historySphere(val('lastSphR')) : null, lastSphL:minor ? historySphere(val('lastSphL')) : null,
      right:{sph:val('rSph'),cyl:val('rCyl'),axis:val('rAxis'),va:val('rVa')},
      left:{sph:val('lSph'),cyl:val('lCyl'),axis:val('lAxis'),va:val('lVa')},
      vaType:val('vaType'), add:$('#addField').hidden ? null : val('add'), scenes:chips('scenes'),
      symptoms:chips('symptoms'), framePref:selected('framePref'), palette:selected('palette') || 'auto', frameShape:selected('frameShape') || 'auto', metalAllergy:$('#metalAllergy').checked };
    result.professionalConfirmed=result.professionalConfirmed&&state.confirmedRevision===EyeRules.prescriptionRevision(result);
    return result;
  }
  function syncAge() {
    const age = Number($('#age').value);
    /* 用可过渡的 class 取代 hidden：年龄填好时这一块是滑出来的，不是突然多出两行 */
    const minorActive = !!age && age >= 3 && age <= 17;
    const minor = $('#minorFields');
    if (minor) {
      minor.classList.toggle('is-collapsed', !minorActive);
      minor.setAttribute('aria-hidden', String(!minorActive));
    }
    /* 选「首次」才出现的散瞳一问，同样用可过渡的 class，避免整块卡片高度突变 */
    $('#dilateField').classList.toggle('is-field-hidden', selected('firstPair') !== 'yes');
    $('#framePrefField').hidden = !age || age < 3 || age > 17;
    $('#addField').hidden = true;
    syncDesignChoices();
  }
  function syncDesignChoices() {
    const value = $('#prescribedDesign').value;
    $$('.design-choices button[data-value]').forEach((button) => {
      const on = button.dataset.value === value;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }
  function errorsFor(p) {
    const errors = EyeRules.validate(p);
    return errors;
  }
  function focusIssue(id) {
    const input=$('#'+id);if(!input)return;
    const panel=input.closest('[data-panel]'),changing=panel&&Number(panel.dataset.panel)!==state.step;
    if(changing)goStep(Number(panel.dataset.panel));
    const focus=()=>{
      for(let parent=input.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')EyeUI.openDisclosure(parent);
      const target=input.matches('input,button,select')&&!input.hidden?input:input.closest('.field')?.querySelector('button')||input.nextElementSibling?.querySelector('button');
      if(!target)return;
      target.focus({preventScroll:true});
      const area=target.closest('.record-confirmation,.field')||target;
      area.scrollIntoView({block:'center',behavior:'instant'});EyeUI.guideTarget(area);
    };
    if(changing)requestAnimationFrame(()=>requestAnimationFrame(focus));else focus();
  }
  function showPreflight(result) {
    const prompt=EyeRules.preflightPrompt(result,profile());
    EyeUI.showPreflight(prompt,()=>focusIssue(prompt.targetId));
  }
  function clearErrors() {
    $$('.field-error').forEach((e) => e.remove());
    $$('[aria-invalid]').forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-errormessage'); });
    $('#formErrors').hidden = true;
  }
  function showErrors(errors) {
    clearErrors(); if (!errors.length) return false;
    for (const [i,e] of errors.entries()) {
      const input = $('#'+e.id); if (!input) continue;
      const msg = document.createElement('span'); msg.className='field-error'; msg.id='err-'+i; msg.textContent=parentText(e.message);
      (input.closest('.field') || input.parentElement).appendChild(msg);
      input.setAttribute('aria-invalid','true'); input.setAttribute('aria-errormessage',msg.id);
    }
    $('#formErrors').textContent='请核对 '+errors.length+' 项信息'; $('#formErrors').hidden=false;
    showPreflight({blocked:true,kind:'input',issues:errors});
    return true;
  }
  function next(n) {
    if(state.computing)cancelRequests();
    if (n > state.step) {
      const p = profile();
      const ids = state.step === 1 ? ['age','add','firstPairLabel'] : ['pd','pdRight','pdLeft','frameA','frameDBL','rSph','lSph','rCyl','lCyl','rAxis','lAxis','rVa','lVa','lastMonths','lastSphR','lastSphL'];
      if (showErrors(errorsFor(p).filter((e) => ids.includes(e.id)))) return;
    }
    if(n>state.step&&state.step===1){const result=EyeRules.preflight(profile(),state.products,{stage:1});if(result.blocked){showPreflight(result);return;}}
    if(n>2&&state.step<3){const result=EyeRules.preflight(profile(),state.products,{stage:2});if(result.blocked){showPreflight(result);return;}}
    clearErrors(); goStep(n);
  }
  async function loadData() {
    state.ready=false; $('#btnCompute').disabled=true;
    $('#dataStatus').hidden=false; $('#dataStatus').textContent='正在加载资料…';
    try {
      const read = async (url) => { if(window.EyeData?.readJSON)return window.EyeData.readJSON(url);const r=await fetch(url); if (!r.ok) throw Error('资料未能加载'); return r.json(); };
      const [kb,prod]=await Promise.all([read('js/data/kb.json?v=20261102-ui60'),read('js/data/products.json?v=20261102-ui60')]);
      if (!Array.isArray(kb.chunks) || !kb.chunks.length || !kb.chunks.every((x)=>x&&typeof x.text==='string'&&typeof x.docId==='string') ||
        !Array.isArray(prod.products) || !prod.products.length || !prod.products.every((x)=>x&&typeof x.sku==='string'&&Number.isFinite(x.index)&&x.priceMin>0&&x.priceMax>=x.priceMin&&Array.isArray(x.scenes))) throw Error('资料格式异常');
      state.chunks=kb.chunks.filter(x=>x.audience!=='adult'); state.products=prod.products; state.index=KB.build(state.chunks);
      state.ready=true; $('#btnCompute').disabled=false; $('#btnExample').disabled=false; $('#dataStatus').hidden=true;
    } catch (_) {
      window.EyeData?.clear?.();
      $('#dataStatus').textContent='资料加载失败，暂不能生成方案。';
      const b=document.createElement('button'); b.type='button'; b.className='text-button'; b.textContent='重新加载'; b.onclick=loadData; $('#dataStatus').appendChild(b);
    }
  }
  async function compute() {
    if (!state.ready || state.computing) return;
    // The fictional example demonstrates a confirmed prescription, while leaving
    // the real form's confirmation checkbox untouched. Editing it uses normal gates.
    const raw=profile(),p=state.sample&&!state.editing?{...raw,professionalConfirmed:true}:raw; if (showErrors(errorsFor(p))) return;
    const early=EyeRules.preflight(p,state.products,{stage:3});
    if(early.blocked){showPreflight(early);return;}
    if(state.editing&&!formChanged()&&state.sample===state.resultSample){returnToResult();return;}
    const revision=state.revision;
    const computeLabel=state.editing?'更新方案':'查看参考方案';
    $('#btnCompute').textContent='正在匹配…';
    $('#btnExample').classList.add('is-loading');$('#btnExample').setAttribute('aria-busy','true');
    state.computing=true; $('#btnCompute').disabled=true;$('#btnExample').disabled=true;$('#btnCompute').classList.add('is-loading');$('#btnCompute').setAttribute('aria-busy','true');
    try {
      await new Promise((resolve)=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(revision!==state.revision)return;
      const previous=state.sample?null:state.decision;
      cancelRequests();state.profile={...EyeRules.normalize(p),gender:p.gender};
      state.decision=EyeRules.evaluate(p,state.products);YouthUI.restorePreferences(state.decision,previous);
      state.resultForm=captureForm();state.resultSample=state.sample;state.editing=false;
      if(!state.sample)state.sampleSnapshot=null;
      render(); goStep(4); EyeUI.toast(state.decision.selectionNotice||(state.sample?'已载入一份示例方案':previous?'已按新资料更新方案':'你的配镜方案已整理好'));
    }
    catch(e) { showErrors(e.fields || [{id:'age',message:'暂时无法计算，请核对数据后重试'}]); }
    finally {state.computing=false;$('#btnCompute').textContent=state.step===4?'查看参考方案':computeLabel;$('#btnCompute').disabled=!state.ready;$('#btnExample').disabled=!state.ready;$('#btnCompute').classList.remove('is-loading');$('#btnCompute').removeAttribute('aria-busy');$('#btnExample').classList.remove('is-loading');$('#btnExample').removeAttribute('aria-busy');}
  }
  let foldSeq = 0;
  function fold(title, body) {
    const id = 'fold-' + (++foldSeq);
    return `<div class="result-fold" data-fold><button class="fold-toggle" type="button" aria-expanded="false" aria-controls="${id}"><span>${title}</span><i class="fold-sign" aria-hidden="true"></i></button><div class="fold-panel" id="${id}"><div class="fold-panel-inner"><div class="fold-inner-content">${body}</div></div></div></div>`;
  }
  function productBrief(x) {
    const summary=YouthUI.productDescription(x);
    if(summary)return summary;
    const name=x.name;
    if (/成长怡/.test(name)) return '中央保留 7 毫米矫正区，周围结合微柱镜与周边光度设计。';
    if (/星趣控/.test(name)) return '高非球面微透镜离焦设计，配合矫正近视。';
    if (/新乐学/.test(name)) return /阳光/.test(name) ? '多区离焦搭配变色，户外加深、回室内褪色。' : /3\.0/.test(name) ? '微透镜更靠近中央，离焦区域进一步扩大。' : '中央矫正区周围，分布 396 个微透镜离焦区。';
    if (/成长乐/.test(name)) return '通过周边光度设计，减少周边远视性离焦。';
    if (x.category==='离焦') return /变色/.test(name) ? '近视离焦设计，带户外变色功能。' : '近视离焦设计，用于已确认的近视管理方案。';
    if (x.category==='渐进') return '一副镜片分设远、中、近视区。';
    if (/全视线|焕色视界|智能变色|优闪|光智X/.test(name)) return '随光线变化加深或褪色，减少室内外换镜。';
    if (/明月.*PMC/.test(name)) return '采用高透提纯材料，侧重镜片透光。';
    if (/膜致/.test(name)) return '耐刮擦、蓝光防护，兼顾不同角度的减反射。';
    if (/膜御/.test(name)) return '蓝光防护，兼顾镜片清透与日常清洁。';
    if (/膜岩/.test(name)) return '在减反射、易清洁基础上，侧重耐刮擦。';
    if (/膜洁/.test(name)) return '减轻镜片反光，表面易清洁。';
    if (/钻晶A4/.test(name)) return '减反射、易清洁，带蓝光防护。';
    if (/防蓝光.*PLUS|防蓝光膜PLUS|防蓝光Plus|BL\+DV/.test(name)) return '蓝光滤减功能融入镜片材料，搭配铂金膜。';
    if (/防蓝光膜|BP/.test(name)) return '通过膜层滤减部分蓝光。';
    if (/泽锐/.test(name)) return '自由环面设计，对镜片各位置逐点优化。';
    if (/智锐.*个化|智锐个化/.test(name)) return '按个人佩戴参数优化的单光设计。';
    if (/凯米.*U2/.test(name)) return '双面 U2 镀膜，减少水滴和灰尘附着。';
    if (/凯米.*U6/.test(name)) return '蓝光滤减配置。';
    if (/铂金膜/.test(name)) return '减轻反光，兼顾耐刮擦、防污与易清洁。';
    if (/防蓝光|益蓝光|BRC蓝/.test(name)) return '带蓝光滤减功能。';
    if (/变色/.test(name)) return '带室内外变色功能。';
    if (x.material==='PC') return '轻质抗冲击材料。';
    return x.design==='非球面' ? '非球面设计，减少镜片周边像差。' : '常规单光设计，矫正当前验光数据度数。';
  }
  async function copyCurrentPlan(event) {
    const text=YouthUI.copyPlan(state.decision,state.profile,state.resultSample);
    if(!text)return;
    const button=event?.currentTarget||$('#btnCopy'),label=button.textContent;
    try{
      await navigator.clipboard.writeText(parentText(text));
      if(button.isConnected){button.textContent='已复制';setTimeout(()=>{if(button.isConnected)button.textContent=label;},2200);}
    }catch{EyeUI.toast('浏览器未允许复制，可手动选择结果');}
  }
  function render() {
    const d=state.decision, p=state.profile;
    const primary = d.alerts.filter((a) => (a.blocksRecommendation && !a.allowsComparison) || (a.kind === 'early-myopia' && !d.comparisonOnly));
    const notices = d.alerts.filter((a) => !a.blocksRecommendation && a.kind !== 'early-myopia' && a.level !== 'info');
    const candidates = d.lens.displayCandidates || [...new Map([d.lens.recommended,...d.lens.matches,...(d.lens.officialOnly||[])].filter(Boolean).map((x) => [x.sku,x])).values()].slice(0,3);
    const sceneNames={study:'日常 / 上课',screen:'屏幕用眼',reading:'阅读',sport:'运动',outdoor:'户外 / 通勤',drive:'驾驶'};
    const vaLabel={unknown:'类型未确认',current:'戴当前眼镜',best:'最佳矫正视力',unaided:'裸眼视力'}[p.vaType] || '类型未确认';
    const extraParams=(p.left.va!==null || p.right.va!==null ? `<p>视力：左 ${p.left.va ?? '未填'} / 右 ${p.right.va ?? '未填'}（${vaLabel}）</p>` : '')+
      (d.profile.isMinor && p.lastExamMonths!==null ? `<p>历史记录：${p.lastExamMonths} 个月前，左 S ${p.lastSphL===null ? '未填' : fmt(p.lastSphL)} / 右 S ${p.lastSphR===null ? '未填' : fmt(p.lastSphR)}${d.profile.progression===null ? '' : `；同眼球镜年化变化 ${fmt(d.profile.progression)}D`}</p>` : '');
    $('#resultRoot').innerHTML=`
      <div class="result-title"><div><p class="eyebrow">YOUR PERSONAL EYEWEAR EDIT${state.sample ? '<span class="sample-pill">示例方案</span>' : ''}</p><h2 tabindex="-1">${esc(d.canRecommend ? d.headline.replace('近视参考','近视配镜').replace('远视参考','远视配镜').replace('验光数据参考','配镜方案') : d.headline)}</h2><p>${p.age} 岁 · 左眼${esc(YouthUI.eyeText(p.left))}；右眼${esc(YouthUI.eyeText(p.right))}</p><p class="result-budget">整副预算 ¥${esc(p.budget)}</p></div><div class="result-title-actions"><button class="btn btn-ghost" id="btnEdit" type="button">${state.sample?'填写我的资料':'修改资料'}</button><button class="btn btn-ghost" id="btnCopy" type="button">${d.comparisonOnly?'复制比较清单':d.canRecommend?'复制当前搭配':'复制建议'}</button></div></div>
      ${d.comparisonOnly ? `<div class="review-notice" role="status"><b>选购比较参考，待处方确认</b><p>${d.profile.hasMyopia?'学龄前发现近视，请先完成儿童眼科检查并确认处方。':'请儿童眼科确认是否需要配镜及最终处方。'}当前可比较镜架、镜片资料与价格，购买前核对具体产品的适用条件。</p></div>` : ''}
      ${primary.length ? `<div class="review-notice" role="status"><b>先核对验光数据</b><ul>${primary.map((a) => `<li>${esc(a.title)}：${esc(a.action)}</li>`).join('')}</ul></div>` : ''}
      ${d.status==='needs-data' ? `<div class="review-notice">${esc(d.missingPrescription?.length ? '请核对完整验光数据：'+d.missingPrescription.join('、')+'。无散光时柱镜填 0。' : '请补充专业验光数据中缺失的信息，再比较具体镜片。')}</div>` : ''}
      ${notices.length ? `<div class="result-notices">${fold(`需核对的提醒（${notices.length}）`,notices.map((a) => `<p><b>${esc(a.title)}</b> · ${esc(a.action)}</p>`).join(''))}</div>` : ''}
      <div id="overviewRoot">${YouthUI.overview(d)}</div>
      ${d.myopiaControl ? `<section class="myopia-note" aria-label="近视管理方案"><div><span class="detail-kicker">MYOPIA MANAGEMENT</span><h3>${esc(d.myopiaControl.title)}</h3><p>${esc(d.myopiaControl.detail)}</p><p class="myopia-action">${esc(d.myopiaControl.action)}</p></div>${d.myopiaControl.discussed ? '' : '<button class="btn btn-ghost" id="btnMyopiaEdit" type="button">去填写镜片类型</button>'}</section>` : ''}
      ${YouthUI.comparison(d,p,candidates,productBrief)}
      ${YouthUI.frame(d,p)}
      <div class="result-details">
      ${d.doctorQuestions?.length ? fold('还可以向专业人员确认',d.doctorQuestions.map((q,i)=>`<p>${i+1}. ${esc(q)}</p>`).join('')) : ''}
      ${fold('读懂这份方案','<div id="aiBody" class="ai-text plan-reader"></div>')}
      ${fold('关于工具与数据','<div class="tool-info">'+$('#toolInfo').innerHTML+'</div>')}
      </div>
      ${YouthUI.conversation(p,d)}
    `;
    const detailGroup=$('.result-details'),toolFold=$('.tool-info').closest('[data-fold]');
    detailGroup.prepend($('#aiBody').closest('[data-fold]'));
    for(const className of ['frame-fit-details','frame-quote-details']){
      const item=$('.fit-section > .'+className);if(item)detailGroup.insertBefore(item,toolFold);
    }
    function syncSelection(anchor,before=anchor?.getBoundingClientRect().top) {
      const active=YouthUI.currentPairing(d);
      const update=(node,html)=>{if(EyeUI.updateContent)EyeUI.updateContent(node,html);else if(node)node.innerHTML=html;};
      update($('#overviewRoot'),YouthUI.overview(d));
      const summary=$('#currentPairingSummary');if(summary)update(summary,YouthUI.selectedSummary(d,p));
      $$('.frame-recommendation-card').forEach(card=>{
        const on=card.dataset.frameKey===active?.frame.key;card.classList.toggle('is-selected',on);
        const button=card.querySelector('[data-select-frame]');if(button){button.textContent=on?'当前搭配':'选用这套';button.setAttribute('aria-pressed',String(on));}
      });
      $$('.compare-card').forEach(card=>{const badge=card.querySelector('[data-current-lens-badge]');if(badge)badge.hidden=card.dataset.lensSku!==active?.lens.sku;});
      $('#btnCopy').disabled=(d.canCompare??d.canRecommend)&&!active;
      const copy=$('#btnCopyCurrent');if(copy)copy.onclick=copyCurrentPlan;
      update($('#aiBody'),YouthUI.reading(d,p));
      const accessories=$('#accessoryRoot');if(accessories)update(accessories,YouthUI.accessories(YouthUI.selectionDecision(d),p));
      // Wrapped overview labels can change height on narrow screens. Keep the
      // control being used in place, including when content above it shrinks.
      if(Number.isFinite(before)&&anchor.isConnected){const offset=anchor.getBoundingClientRect().top-before;if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:'instant'});}
    }
    syncSelection();
    $('#resultRoot').onclick=event=>{
      const button=event.target.closest('[data-choose-lens]');
      if(!button)return;
      const before=button.getBoundingClientRect().top;
      const sku=button.dataset.chooseLens;
      for(const frame of d.frame.recommendations||[])if(YouthUI.pairingOptions(d,frame).some(x=>x.sku===sku))YouthUI.selectPairing(d,frame.key,sku);
          $$('select[data-frame-lens]').forEach(select=>{select.value=d.frame.recommendations.find(x=>x.key===select.dataset.frameKey).pairedLensSku;select.dispatchEvent(new Event('change',{bubbles:true}));});
      EyeUI.enhanceSelects();
      syncSelection(button,before);
    };
    $$('[data-select-frame]').forEach(button=>button.onclick=()=>{
      if(!YouthUI.selectFrame(d,button.dataset.selectFrame))return;
      cancelRequests();syncSelection(button);
      const summary=$('#currentPairingSummary');EyeUI.selectionFeedback(summary.querySelector('.current-plan-total strong'));
      $$('[data-question]').forEach(b=>b.disabled=false);$('#btnSend').disabled=false;$('#btnCancelChat').hidden=true;$('#chatState').textContent='';
    });
    $$('.frame-recommendation-card').forEach(card=>card.addEventListener('click',async event=>{
      const button=event.target.closest('[data-frame-style],[data-frame-color]');
      if(!button||!card.contains(button))return;
      const key=card.dataset.frameKey,item=[...d.frame.recommendations,...(d.frame.materialLibrary||[])].find(x=>x.key===key);
      const shape=button.dataset.frameStyle,color=button.dataset.frameColor;
      if(shape)item.userSelectedShape=true;if(color)item.userSelectedColor=true;
      const nextShape=shape||card.dataset.pendingShape||item.shape,nextColor=color||card.dataset.pendingColor||item.color;
      const request=String((Number(card.dataset.photoRequest)||0)+1);card.dataset.photoRequest=request;
      if(nextShape===item.shape&&nextColor===item.color){card.removeAttribute('aria-busy');delete card.dataset.pendingShape;delete card.dataset.pendingColor;return;}
      const variant=item.variants.find(v=>v.key===nextShape);
      if(!variant||!item.colors.some(c=>c.key===nextColor))return;
      const nextIndex=item.colors.find(c=>c.key===nextColor).index;
      const nextSrc='assets/illustrations/'+YouthUI.framePhotoSource({...item,image:variant.image,imageVariants:variant.imageVariants,atlasIndex:variant.atlasIndex,colorIndex:nextIndex});
      card.dataset.pendingShape=nextShape;card.dataset.pendingColor=nextColor;card.setAttribute('aria-busy','true');
      button.dataset.photoRequest=request;button.classList?.add('is-pending');button.setAttribute?.('aria-busy','true');
      try{
        if(EyeUI.preloadImage)await EyeUI.preloadImage(nextSrc);else{const preload=new Image();preload.src=nextSrc;await preload.decode();}
        if(!card.isConnected||card.dataset.photoRequest!==request)return;
        const styleChanged=YouthUI.selectFrameStyle(d,key,nextShape),colorChanged=YouthUI.selectFrameColor(d,key,nextColor);
        const changed=styleChanged||colorChanged;
        if(!changed)return;
        const media=card.querySelector('.frame-recommendation-media'),photo=YouthUI.framePhoto(item);
        if(EyeUI.swapFramePhoto)EyeUI.swapFramePhoto(media,photo);else{media.innerHTML=photo;EyeUI.selectionFeedback(media.firstElementChild);}
        const header=card.querySelector('.frame-style-header');
        header.querySelectorAll('[data-frame-style]').forEach(b=>{const on=b.dataset.frameStyle===item.shape;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
        header.querySelectorAll('[data-frame-color]').forEach(b=>{const on=b.dataset.frameColor===item.color;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
        header.querySelector(shape?'[data-frame-style="'+shape+'"]':'[data-frame-color="'+color+'"]').focus({preventScroll:true});
        cancelRequests();$$('[data-question]').forEach(b=>b.disabled=false);$('#btnSend').disabled=false;$('#btnCancelChat').hidden=true;$('#chatState').textContent='';
        syncSelection(button);
      }catch{if(card.dataset.photoRequest===request)EyeUI.toast('款式图片暂未载入，可稍后再试');}
      finally{if(button.dataset.photoRequest===request){button.classList?.remove('is-pending');button.removeAttribute?.('aria-busy');}if(card.dataset.photoRequest===request){card.removeAttribute('aria-busy');delete card.dataset.pendingShape;delete card.dataset.pendingColor;}}
    }));
    $$('select[data-frame-lens]').forEach(select=>select.onchange=()=>{
      const key=select.dataset.frameKey,sku=select.value;
      if(!YouthUI.selectPairing(d,key,sku))return;
      cancelRequests();
      const item=d.frame.recommendations.find(x=>x.key===key),box=select.closest('.frame-paired-plan');
      box.dataset.pairedLensSku=sku;
      box.querySelector('.frame-reference-price strong').textContent=`¥${item.referenceCost.totalMin}–${item.referenceCost.totalMax}`;
      box.querySelector('.pairing-note').textContent=YouthUI.pairingNote(item,d);
      box.querySelector('.confirmation-note').textContent=item.pairedLensRequiresProfessionalConfirmation?item.pairedLensConfirmationReason||'日常佩戴，核对材料与耐冲击配置。':'';
      EyeUI.selectionFeedback(box.querySelector('.frame-reference-price strong'));
      syncSelection(select.closest('.select-control')||select.closest('.frame-paired-plan'));
      $$('[data-question]').forEach(b=>b.disabled=false);$('#btnSend').disabled=false;$('#btnCancelChat').hidden=true;$('#chatState').textContent='';
    });
    $$('[data-question]').forEach(b=>b.onclick=()=>ask(b.dataset.question,false));
    $('#btnEdit').onclick=()=>edit(1); if ($('#btnBudgetEdit')) $('#btnBudgetEdit').onclick=()=>edit(3);
    const minimumBudgetButton=$('#btnUseMinimumBudget');
    if(minimumBudgetButton)minimumBudgetButton.onclick=()=>{const amount=Number(minimumBudgetButton.dataset.budget);edit(3);$('#budget').value=String(amount);EyeUI.syncBudgets();$('#budget').focus();};
    $$('[data-budget-choice]').forEach(button=>button.onclick=()=>{const amount=Number(button.dataset.budgetChoice);edit(3);$('#budget').value=String(amount);EyeUI.syncBudgets();$('#budget').focus();});
    const myopiaBtn=$('#btnMyopiaEdit');
    if(myopiaBtn)myopiaBtn.onclick=()=>{edit(1);const control=$('.design-choices button.is-on')||$('.design-choices button');if(control){control.focus();control.scrollIntoView({block:'center',behavior:'smooth'});}};
    $('#btnCopy').onclick=copyCurrentPlan;
    $('#btnSend').onclick=()=>ask($('#chatInput').value,false);
    $('#btnCancelChat').onclick=()=>{cancelRequests(false);$$('[data-question]').forEach(b=>b.disabled=false);$('#btnSend').disabled=false;$('#chatState').textContent='已停止，可继续提问';$('#btnCancelChat').hidden=true;};
    $('#chatInput').onkeydown=(e)=>{ if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(e.target.value,false);} };
    setupMotion();
  }
  /* 折叠展开：grid 行高 0fr → 1fr，内容始终在文档流里，只向下生长，不顶动页面。 */
  function toggleFold(box) {
    if (!box) return;
    const btn = box.querySelector('.fold-toggle');
    if (!btn) return;
    const open = btn.getAttribute('aria-expanded') === 'true';
    const before = btn.getBoundingClientRect().top;
    btn.setAttribute('aria-expanded', String(!open));
    box.classList.toggle('is-open', !open);
    const keepAnchor = () => { if (typeof window === 'undefined') return; const after = btn.getBoundingClientRect().top; if (Math.abs(after - before) > 1) window.scrollBy({top:after-before,behavior:'instant'}); };
    requestAnimationFrame(keepAnchor);
  }
  /* 由其它入口直接展开某个折叠（如结果页跳回「专业建议与历史」），已展开则不动。 */
  function openFold(box) {
    const btn = box && box.querySelector('.fold-toggle');
    if (!btn || btn.getAttribute('aria-expanded') === 'true') return;
    toggleFold(box);
  }
  /* Oura 式入场：分段揭示 500ms、逐项延迟最多 240ms；系统减弱动效时不启用。 */
  function setupMotion() {
    const targets = $$('#resultRoot .result-overview, #resultRoot .myopia-note, #resultRoot .reason-section, #resultRoot .fit-section, #resultRoot .store-section, #resultRoot .result-fold, #resultRoot .result-details, #resultRoot .conversation-section');
    if (!targets.length) return;
    targets.forEach((el, i) => { el.setAttribute('data-reveal', ''); el.style.transitionDelay = Math.min(i * 60, 240) + 'ms'; });
    if (typeof IntersectionObserver !== 'function') { targets.forEach((el) => el.classList.add('is-in')); }
    else {
      if (state._reveal) state._reveal.disconnect();
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('is-in'); obs.unobserve(entry.target); } });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      state._reveal = obs; targets.forEach((el) => obs.observe(el));
    }
    $$('#resultRoot .fit-picture img, #resultRoot .scene-card img').forEach((img) => {
      if (img.complete) img.classList.add('is-loaded');
      else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
    });
  }
  function ruleExplanation(d) { return YouthUI.explanation(d,state.profile); }
  function setOptional(selector,key,value) { const node=$(selector);if(node)node[key]=value; }
  async function ask(q,summary) {
    q=String(q||'').trim();if(state.busy||(!q&&!summary)||!state.decision)return;
    const revision=state.revision,controller=new AbortController();
    state.controllers.add(controller);state.busy=true;
    $$('[data-question]').forEach(b=>b.disabled=true);$('#btnSend').disabled=true;
    setOptional('#btnExplain','disabled',true);setOptional('#btnCancelAI','hidden',false);
    $('#chatState').textContent='正在分析…';$('#btnCancelChat').hidden=!!summary;
    const target=summary?$('#aiBody'):document.createElement('div');
    if(!summary){const user=document.createElement('div');user.className='msg user';user.textContent=q;$('#chatLog').appendChild(user);target.className='msg bot';$('#chatLog').appendChild(target);$('#chatInput').value='';}
    let context=null;
    try {
      context=EyeRules.questions.prepareQuestion(q||'解释当前搭配',state.decision,state.products,state.qaSession);
      if(!summary&&context.intent.type==='current'&&/如果|假设|只|不再|蔡司|依视路|豪雅|明月|凯米|尼康|罗敦|罗顿|康耐特|万新|型号|更好|好一点/.test(q)){
        const profile=state.qaSession?.profile||state.decision.input;
        const raw=await LLM.complete(EyeRules.questions.planMessages(q,profile),{signal:controller.signal,maxChars:2400,temperature:0});
        if(revision!==state.revision||controller.signal.aborted)return;
        let plan;try{plan=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g,''));}catch{plan=null;}
        if(plan)context=EyeRules.questions.prepareQuestion(q,state.decision,state.products,state.qaSession,plan);
        if(context.clarification){target.textContent=context.clarification;state.qaSession=context.session;state.history.push({role:'user',content:q},{role:'assistant',content:target.textContent});state.history=state.history.slice(-6);return;}
      }
      const lensContext=!context.subjects.length||context.subjects.includes('lenses')||context.lookups.length;
      const retrieved=KB.retrieve(state.index,q||'镜片选择',{products:lensContext?context.decision.lens.visibleCandidates||[]:[],refIds:context.decision.kbRefIds,chunks:state.chunks});
      for(const [i,entry] of retrieved.entries())context.evidence.push({id:'knowledge-'+i,text:String(entry.text||entry.chunk?.text||'').slice(0,1800)});
      const answer=await LLM.complete(EyeRules.questions.answerMessages(context,state.history),{signal:controller.signal,maxChars:6000});
      if(revision!==state.revision||controller.signal.aborted)return;
      const verified=EyeRules.questions.validateAnswer(answer,context);
      target.textContent=parentText(verified.ok?verified.text:EyeRules.questions.fallbackQuestion(context));
      target.dataset.answerSource=verified.ok?'model':'facts';
      target.dataset.answerCheck=verified.reason||'passed';
      state.qaSession=context.session;
      if(!summary){state.history.push({role:'user',content:q},{role:'assistant',content:target.textContent});state.history=state.history.slice(-6);}
      if(!verified.ok&&!summary)questionRetry(target,q,revision,'这次在线解答未通过核对，上面先按本次方案的相关依据说明。',verified.reason);
      setOptional('#aiState','textContent','');
    } catch(e) {
      if(revision===state.revision){
        target.textContent=parentText(context?EyeRules.questions.fallbackQuestion(context):LLM.friendlyError(e));
        target.dataset.answerSource='facts';
        if(context&&!controller.signal.aborted)state.qaSession=context.session;
        if(!summary&&!controller.signal.aborted)questionRetry(target,q,revision,'在线回复暂未完成，上面先按本次方案的相关依据说明。');
      }
    } finally {
      state.controllers.delete(controller);
      if(revision===state.revision){state.busy=false;$$('[data-question]').forEach(b=>b.disabled=false);$('#btnSend').disabled=false;setOptional('#btnExplain','disabled',false);setOptional('#btnCancelAI','hidden',true);$('#btnCancelChat').hidden=true;$('#chatState').textContent='';}
    }
  }
  const ANSWER_CHECK_REASONS={'invalid-json':'回复格式不完整','missing-answer-evidence':'回复缺少正文或依据','unknown-evidence':'引用了本次资料以外的依据','missing-subject-evidence':'漏引本题对象的资料','known-examination-denied':'与已填写的验光数据冲突','internal-field-leak':'回复中混入了内部字段名','irrelevant-myopia-context':'远视问题里混入了近视表述','missing-comparison-boundary':'未说明仅供参考、待确认','unconfirmed-purchase-claim':'出现可直接购买的表述','subject-fact-conflict':'材质描述与资料不一致','missing-comparison':'缺少两方案的差异说明','comparison-conflict':'把已变动的方案说成未变','unsupported-number':'出现资料中没有的数字','price-subject-conflict':'价格区间与资料不一致','unsupported-claim':'出现超出依据的结论','unsupported-product-claim':'出现没有出处的商品说法','unsupported-brand':'提到的品牌在本次资料中找不到出处'};
  function answerCheckLabel(reason){return ANSWER_CHECK_REASONS[reason]||'其它核对未通过';}
  function questionRetry(target,q,revision,text,reason){
    const notice=document.createElement('p');notice.className='hint';notice.textContent=text;target.appendChild(notice);
    if(reason){const why=document.createElement('p');why.className='hint chat-check-reason';why.dataset.checkReason=reason;why.textContent='未通过原因：'+answerCheckLabel(reason);target.appendChild(why);}
    const retry=document.createElement('button');retry.type='button';retry.className='text-button chat-retry';retry.textContent='重试这条问题';retry.onclick=()=>{if(revision===state.revision)ask(q,false);};target.appendChild(retry);
  }
  function imageStatus(text) { $('#uploadStatus').hidden=false; $('#uploadStatus').textContent=parentText(text); }
  function resetImage() {
    state.imageSeq++; state.imageController?.abort(); state.imageController=null; state.image=null;state.candidate=null;
    $('#imagePreview').removeAttribute('src');$('#imageConfirm').hidden=true;$('#ocrCandidate').hidden=true;$('#ocrCandidate').replaceChildren();
    $('#imageConsent').checked=false;$('#btnRecognize').disabled=true;$('#fileInput').value='';
  }
  /* 验光单要看清小数点与符号：默认原图直传，不重采样、不做有损压缩；
     仅在边长超过 4096px 或体积超过 8MB 时才等比缩小，并用无损 PNG 输出。 */
  function prepareImage(file) {
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onerror=()=>reject(Error('图片读取失败'));reader.onload=()=>{
        const original=reader.result;
        const img=new Image();img.onerror=()=>reject(Error('图片无法解码'));img.onload=()=>{
          if(img.width*img.height>40000000){reject(Error('图片尺寸过大，请先缩小'));return;}
          const longSide=Math.max(img.width,img.height);
          if(longSide<=4096&&file.size<=8*1024*1024){resolve({data:original,scaled:false});return;}
          const scale=Math.min(1,4096/longSide),canvas=document.createElement('canvas');
          canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
          const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
          ctx.drawImage(img,0,0,canvas.width,canvas.height);
          resolve({data:canvas.toDataURL('image/png'),scaled:true});
        };img.src=original;
      };reader.readAsDataURL(file);
    });
  }
  async function pickImage(file) {
    resetImage(); const seq=state.imageSeq; if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024){imageStatus('请选择20MB以内的JPG、PNG或WebP图片');return;}
    try {const {data,scaled}=await prepareImage(file);if(seq!==state.imageSeq)return;state.image=data;$('#imagePreview').src=data;$('#imageConfirm').hidden=false;imageStatus(scaled?'图片边长超过4096像素，已无损缩小预览；确认后才发送识别。':'原图预览，未压缩；确认后才发送识别。');}
    catch(e){if(seq===state.imageSeq)imageStatus(e.message);}
  }
  function setupImageDrop() {
    const zone=$('#uploadZone'),hint=$('#uploadHint'),originalHint=hint.textContent;
    let depth=0;
    const hasFiles=event=>Array.from(event.dataTransfer?.types||[]).includes('Files');
    const reset=()=>{depth=0;zone.classList.remove('is-dragover');hint.textContent=originalHint;};
    zone.addEventListener('dragenter',event=>{
      if(!hasFiles(event))return;
      event.preventDefault();depth++;zone.classList.add('is-dragover');hint.textContent='松开，预览验光单图片';
    });
    zone.addEventListener('dragover',event=>{if(hasFiles(event)){event.preventDefault();event.dataTransfer.dropEffect='copy';}});
    zone.addEventListener('dragleave',event=>{if(hasFiles(event)&&--depth<=0)reset();});
    zone.addEventListener('drop',event=>{
      if(!hasFiles(event))return;
      event.preventDefault();reset();
      const files=Array.from(event.dataTransfer.files||[]);
      if(files.length!==1){imageStatus('一次请拖入一张验光单图片');return;}
      pickImage(files[0]);
    });
    // 防止文件落在框外时浏览器跳离当前表单。
    document.addEventListener('dragover',event=>{if(hasFiles(event))event.preventDefault();});
    document.addEventListener('drop',event=>{if(hasFiles(event)){event.preventDefault();reset();if(!zone.contains(event.target))EyeUI.toast('请把图片拖到验光单上传框内');}});
    window.addEventListener('blur',reset);
  }
  function recognitionNote(candidate) {
    return candidate.recordType==='machine' ? '电脑验光数据已读取；配镜前请完成专业核对。' : '';
  }
  async function recognize() {
    if(state.imageController||!state.image||!$('#imageConsent').checked)return;
    const seq=state.imageSeq, c=new AbortController();state.imageController=c;$('#btnRecognize').disabled=true;imageStatus('正在识别，请稍候…');
    try {
      const candidate=await LLM.extractPrescription(state.image,{signal:c.signal});if(seq!==state.imageSeq)return;
      state.image=null;state.candidate=candidate;
      const cell=(v)=>v==null ? '未识别' : esc(v);
      const recordHint='<p><b>请核对原单的左右眼读数和单据类型。</b></p>';
      const note=recognitionNote(candidate);
      $('#ocrCandidate').innerHTML=`${recordHint}<div class="ocr-preview"><p>左眼 S ${cell(candidate.left.sph)} / C ${cell(candidate.left.cyl)} / A ${cell(candidate.left.axis)}</p><p>右眼 S ${cell(candidate.right.sph)} / C ${cell(candidate.right.cyl)} / A ${cell(candidate.right.axis)}</p><p>瞳距 ${cell(candidate.pd ?? (candidate.pdRight!=null&&candidate.pdLeft!=null ? candidate.pdRight+candidate.pdLeft : null))} mm</p></div><div class="ocr-result-notes">${note?'<p>'+esc(note)+'</p>':''}${candidate.uncertain.length ? '<p class="ocr-uncertain">请核对：'+esc(candidate.uncertain.join('、'))+'</p>' : ''}</div><div class="ocr-result-actions"><button class="btn btn-primary" type="button" id="btnApplyOcr">核对并应用</button><span class="hint">应用本次整份结果，未识别项留空</span></div>`;
      if(candidate.age!=null&&Number($('#age').value)!==candidate.age){const warning=document.createElement('p');warning.className='field-error';warning.textContent=`图片年龄 ${candidate.age} 岁与已填年龄不同，请返回基本信息核对；不会自动改写年龄。`;$('#ocrCandidate').prepend(warning);}
      $('#ocrCandidate').hidden=false;$('#btnApplyOcr').onclick=applyCandidate;imageStatus('识别结果尚未写入表单。请与原图核对。');
    }catch(e){if(seq===state.imageSeq)imageStatus(LLM.friendlyError(e));}
    finally{if(seq===state.imageSeq){state.imageController=null;$('#btnRecognize').disabled=!state.image||!$('#imageConsent').checked;}}
  }
  function applyCandidate() {
    const c=state.candidate;if(!c)return;
    state.recordImported=true;state.recordType=['machine','prescription'].includes(c.recordType)?c.recordType:'unknown';state.confirmedRevision=null;
    $('#professionalConfirmed').checked=false;
    for(const [prefix,eye] of [['r',c.right],['l',c.left]])for(const [suffix,key] of [['Sph','sph'],['Cyl','cyl'],['Axis','axis'],['Va','va']])$('#'+prefix+suffix).value=eye[key]??'';
    $('#pd').value=c.pd??(c.pdRight!=null&&c.pdLeft!=null ? c.pdRight+c.pdLeft : '');
    $('#pdRight').value=c.pdRight??'';$('#pdLeft').value=c.pdLeft??'';
    const conflict=c.age!=null&&Number($('#age').value)!==c.age;
    const recognizedNote=recognitionNote(c);
    const appliedMessage=conflict ? `验光值已替换，图片年龄 ${c.age} 岁与已填年龄不同，请返回基本信息核对。` : '已应用本次验光数据，未识别项已留空。';
    $('#vaType').value='unknown';resetImage();
    imageStatus([appliedMessage,recognizedNote].filter(Boolean).join(' '));clearErrors();EyeUI.enhanceSelects();
  }
  $$('.segmented,.chips').forEach((group)=>group.addEventListener('click',(e)=>{
    const b=e.target.closest('button[data-value]');if(!b)return;
    const clearPreference=group.dataset.group==='framePref'&&b.classList.contains('is-on');
    if(group.classList.contains('segmented'))group.querySelectorAll('button').forEach((x)=>{x.classList.remove('is-on');x.setAttribute('aria-pressed','false');});
    b.classList.toggle('is-on',!clearPreference&&!b.classList.contains('is-on'));b.setAttribute('aria-pressed',String(b.classList.contains('is-on')));
    if(group.dataset.group==='prescribedDesign'){
      $('#prescribedDesign').value=b.dataset.value;
      syncDesignChoices();
      $('#prescribedDesign').dispatchEvent(new Event('input',{bubbles:true}));
    }
    if(group.dataset.group==='firstPair'||group.dataset.group==='dilated')syncAge();
    syncEditState();
    if(group.dataset.group==='dilated'){
      const prompt=EyeRules.firstPairPrompt(profile());
      if(prompt)EyeUI.showPreflight(prompt,()=>focusIssue(prompt.targetId));
    }
  }));
  $$('[data-next]').forEach((b)=>b.onclick=()=>next(Number(b.dataset.next)));
  $$('.step').forEach((b)=>b.onclick=()=>{const n=Number(b.dataset.step);if(state.step===4&&n<4)edit(n);else if(n===4)showReference();else next(n);});
  $$('[data-budget]').forEach((b)=>b.onclick=()=>{$('#budget').value=b.dataset.budget;$('#budget').dispatchEvent(new Event('input',{bubbles:true}));});
  $$('[data-sign]').forEach((b)=>b.onclick=()=>{const i=$('#'+b.dataset.sign);i.value=i.value.trim().startsWith('-')?i.value.trim().slice(1):'-'+i.value.trim();i.dispatchEvent(new Event('input',{bubbles:true}));i.focus();});
  $('#btnReturnToResult').onclick=returnToResult;
  $('#age').addEventListener('input',syncAge);$('#btnCompute').onclick=compute;
  $('#btnPickFile').onclick=()=>$('#fileInput').click();$('#fileInput').onchange=(e)=>pickImage(e.target.files[0]);
  $('#imageConsent').onchange=()=>{$('#btnRecognize').disabled=!!state.imageController||!state.image||!$('#imageConsent').checked;};
  $('#btnRecognize').onclick=recognize;$('#btnCancelImage').onclick=()=>{resetImage();imageStatus('已取消图片识别');};
  $('#btnHome').onclick=()=>{clearErrors();edit(1);window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});};
  $('#btnExample').onclick=()=>{
    if(!state.sample){state.sampleSnapshot=captureForm();state.samplePlan={decision:state.decision,profile:state.profile,resultForm:state.resultForm,resultSample:state.resultSample};}
    cancelRequests();resetImage();clearErrors();state.editing=false;state.sample=true;state.recordImported=false;
    for(const id of ['age','pd','pdRight','pdLeft','frameA','frameDBL','add','lSph','lCyl','lAxis','lVa','rSph','rCyl','rAxis','rVa','budget','lastMonths','lastSphL','lastSphR'])$('#'+id).value='';
    for(const id of ['oldFrameA','oldFrameDBL','oldTemple'])$('#'+id).value='';
    $('#faceWidth').value='unknown';$('#faceShape').value='unknown';$('#appearancePriority').value='balanced';
    const sample={age:'12',pd:'58',lSph:'-2.25',lCyl:'0',rSph:'-2.50',rCyl:'0',budget:'800'};
    for(const [id,value] of Object.entries(sample))$('#'+id).value=value;
    $$('.chips button').forEach(b=>{const on=b.dataset.value==='sport'||b.dataset.value==='study';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="framePref"] button').forEach(b=>{b.classList.remove('is-on');b.setAttribute('aria-pressed','false');});
    $$('.segmented[data-group="gender"] button').forEach(b=>{const on=b.dataset.value==='unspecified';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="palette"] button').forEach(b=>{const on=b.dataset.value==='auto';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="frameShape"] button').forEach(b=>{const on=b.dataset.value==='auto';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="lensMaterial"] button').forEach(b=>{const on=b.dataset.value==='unknown';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="firstPair"] button').forEach(b=>{const on=b.dataset.value==='no';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $$('.segmented[data-group="dilated"] button').forEach(b=>{const on=b.dataset.value==='unknown';b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',String(on));});
    $('#prescribedDesign').value='single';
    $('#metalAllergy').checked=false;$('#professionalConfirmed').checked=false;$('#vaType').value='unknown';syncAge();compute();
  };
  $('#stage').addEventListener('input',(event)=>{
    if(event.target.closest('[data-panel]')?.dataset.panel==='4')return;
    if(state.computing)cancelRequests();
    state.sample=false;
    const input=event.target;
    if(input.id==='professionalConfirmed')state.confirmedRevision=input.checked?EyeRules.prescriptionRevision(profile()):null;
    if(['vaType','age','lSph','lCyl','lAxis','lVa','rSph','rCyl','rAxis','rVa','pd','pdRight','pdLeft','add'].includes(input.id)){$('#professionalConfirmed').checked=false;state.confirmedRevision=null;}
    syncEditState();
    if(input.getAttribute('aria-invalid')!=='true')return;
    if(!errorsFor(profile()).some(e=>e.id===input.id)){
      $('#'+input.getAttribute('aria-errormessage'))?.remove();input.removeAttribute('aria-invalid');input.removeAttribute('aria-errormessage');
      const count=$$('[aria-invalid="true"]').length;$('#formErrors').hidden=!count;if(count)$('#formErrors').textContent='请核对 '+count+' 项信息';
    }
  });
  /* 折叠点击统一挂在 #stage 上：首页表单与结果页的折叠共用一套处理，
     后插入的结果页折叠也无需重新绑定。 */
  const foldRoot=$('#stage');
  if(foldRoot)foldRoot.addEventListener('click',(e)=>{const btn=e.target.closest('.fold-toggle');if(!btn)return;toggleFold(btn.closest('[data-fold]'));});
  setupImageDrop();syncAge();loadData();
})();
