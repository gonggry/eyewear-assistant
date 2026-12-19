/* Motion and feedback never alter recommendation rules. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.22,1,.36,1)';
  const motion = {feedback:320,menu:380,close:280,fold:520,step:620,image:680,enter:750};
  const activeAnimations = new WeakMap();
  const contentCache = new WeakMap();
  const decorated = new WeakSet();
  const disclosures = new WeakMap();
  let toastTimer;
  let toastAnimation;
  let clearGuidance=()=>{};
  function guideTarget(node) {
    clearGuidance();if(!node)return;
    node.classList.add('attention-target');
    const clear=()=>{clearTimeout(timer);node.classList.remove('attention-target');for(const event of ['pointerdown','input','change','keydown'])node.removeEventListener(event,clear);};
    const timer=setTimeout(clear,3600);clearGuidance=clear;
    for(const event of ['pointerdown','input','change','keydown'])node.addEventListener(event,clear,{once:true});
  }
  function showPreflight(prompt,onAction) {
    clearGuidance();const dialog=$('#preflightDialog');
    $('#preflightTitle').textContent=prompt.title;
    const list=$('#preflightMessages');list.replaceChildren();
    for(const text of prompt.messages){const item=document.createElement('li');item.textContent=String(text).replace(/处方/g,'验光数据');list.appendChild(item);}
    const close=action=>{
      if(dialog.classList.contains('is-closing'))return;
      dialog.classList.add('is-closing');
      const finish=()=>{dialog.close();dialog.classList.remove('is-closing');action?.();};
      const animation=animate(dialog,[{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.98)'}],{duration:150});
      if(animation)animation.finished.then(finish,()=>{});else finish();
    };
    const resolve=$('#btnResolvePreflight');resolve.textContent=prompt.actionLabel;
    resolve.onclick=()=>close(onAction);
    $('#btnDismissPreflight').onclick=$('#btnClosePreflight').onclick=()=>close();
    dialog.oncancel=event=>{event.preventDefault();close();};
    if(!dialog.open){dialog.showModal();animate(dialog,[{opacity:0,transform:'scale(.98)'},{opacity:1,transform:'scale(1)'}],{duration:220});}
  }
  let generation = 0;
  let editorialImageRevision = 0;
  let editorialImageAnimation;
  let editorialLayoutFrame = 0;
  const editorialPreloads = new Map();
  const editorialScenes = {
    family: {src:'assets/illustrations/family-hero.webp?v=20261102-ui60',alt:'家长陪伴儿童与青少年一起了解眼镜的生活场景示意',caption:'陪伴成长，也看见日常。'},
    prescription: {src:'assets/illustrations/prescription-hero.webp?v=20261102-ui60',alt:'验光人员陪同儿童进行验光检查的场景示意',caption:'清晰的起点，从一次认真验光开始。'},
    budget: {src:'assets/illustrations/budget-hero.webp?v=20261102-ui60',alt:'不同款式眼镜、镜盒与课本的日常选镜静物示意',caption:'把预算，花在合适的选择上。'}
  };
  const titles = {
    1: ['陪伴成长，','从看清开始。','为孩子选眼镜，一起看看度数、日常需要和预算。','A CLEARER EVERYDAY'],
    2: ['清晰的起点，','从这张验光单开始。','上传验光单识别，再一起核对度数和瞳距。','THE DETAILS MATTER'],
    3: ['为日常，','留出舒服的位置。','让预算花在适合你的镜片与镜架上。','MADE FOR YOUR EVERYDAY']
  };
  function animate(el, frames, options = {}) {
    if (!el || reduced.matches || !el.animate) return null;
    activeAnimations.get(el)?.cancel();
    const animation=el.animate(frames, {duration:motion.feedback, easing:ease, fill:'backwards', ...options});
    activeAnimations.set(el,animation);
    animation.finished.then(()=>{if(activeAnimations.get(el)===animation)activeAnimations.delete(el);},()=>{});
    return animation;
  }
  function preloadImage(src) {
    if (!editorialPreloads.has(src)) {
      const pending = new Promise((resolve, reject) => {
        const preview = new Image();
        preview.decoding = 'async';
        preview.onload = () => {
          if (typeof preview.decode === 'function') preview.decode().then(resolve, reject);
          else resolve();
        };
        preview.onerror = () => reject(new Error('Image could not be loaded'));
        preview.src = src;
      }).catch(error => {editorialPreloads.delete(src); throw error;});
      editorialPreloads.set(src, pending);
    }
    return editorialPreloads.get(src);
  }
  const frameTransitions = new WeakMap();
  function swapFramePhoto(media, html) {
    const previous = frameTransitions.get(media);
    if (previous) { previous.animation.cancel(); previous.overlay.remove(); frameTransitions.delete(media); }
    const oldPhoto = media.firstElementChild;
    media.innerHTML = html;
    if (!oldPhoto || reduced.matches) return;
    oldPhoto.classList.add('frame-photo-outgoing');
    oldPhoto.setAttribute('aria-hidden', 'true'); oldPhoto.inert = true;
    media.appendChild(oldPhoto);
    // 使用解码完成的原始配色图，统一展示尺寸并叠化，保留原图颜色和材质纹理。
    const animation = animate(oldPhoto, [{opacity:1}, {opacity:0}], {duration:motion.image, easing:'ease-in-out'});
    if (!animation) { oldPhoto.remove(); return; }
    const transition = {animation, overlay:oldPhoto};
    frameTransitions.set(media, transition);
    const clean = () => { oldPhoto.remove(); if (frameTransitions.get(media) === transition) frameTransitions.delete(media); };
    animation.finished.then(clean, clean);
  }
  function warmNextImage(step) {
    const scene=step===1?editorialScenes.prescription:step===2?editorialScenes.budget:null;
    if(!scene)return;
    const warm=()=>preloadImage(scene.src).catch(()=>{});
    if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:1500});else setTimeout(warm,250);
  }
  async function syncEditorialImage(step) {
    const revision = ++editorialImageRevision;
    editorialImageAnimation?.cancel();
    editorialImageAnimation = null;
    document.querySelectorAll('.editorial-photo-outgoing').forEach(node=>node.remove());
    if (step === 4) return;
    const image = $('.editorial-image img');
    if (!image) return;
    const scene = step === 2 ? editorialScenes.prescription : step === 3 ? editorialScenes.budget : editorialScenes.family;
    const changed = image.getAttribute('src') !== scene.src;
    scheduleEditorialLayout();
    try {
      await preloadImage(scene.src);
    } catch (_) {
      return;
    }
    if (revision !== editorialImageRevision || +document.body.dataset.currentStep !== step) return;
    const outgoing=changed&&!reduced.matches?image.cloneNode():null;
    if(outgoing){outgoing.removeAttribute('id');outgoing.className='editorial-photo-outgoing';outgoing.alt='';outgoing.setAttribute('aria-hidden','true');image.after(outgoing);}
    image.src=scene.src;image.alt=scene.alt;
    const caption=$('.editorial-image figcaption span');if(caption)caption.textContent=scene.caption;
    if(outgoing){editorialImageAnimation=animate(outgoing,[{opacity:1},{opacity:0}],{duration:motion.image});
      if(editorialImageAnimation)editorialImageAnimation.finished.then(()=>outgoing.remove(),()=>outgoing.remove());else outgoing.remove();}
  }
  function scheduleEditorialLayout() {
    if (editorialLayoutFrame) return;
    editorialLayoutFrame = requestAnimationFrame(() => {
      editorialLayoutFrame = 0;
      syncEditorialLayout();
      syncComparisonLayout();
    });
  }
  function syncComparisonLayout() {
    const cards = [...document.querySelectorAll('.compare-grid>.compare-card')];
    if (!cards.length) return;
    const rows = ['.compare-top', ':scope>h4', '.compare-meta', '.compare-brief',
      '.compare-reason-row:nth-child(1)', '.compare-reason-row:nth-child(2)',
      '.compare-price>span', '.compare-price>strong', '.official-price', '.compare-cost-visual', '.compare-price',
      '.product-specs>div:nth-child(1)', '.product-specs>div:nth-child(2)', '.lens-actions>.text-button'];
    const groups = rows.map(selector => cards.map(card => card.querySelector(selector)).filter(Boolean));
    for (const group of groups) for (const node of group) node.style.removeProperty('min-height');
    if (innerWidth <= 700 || cards.length < 2 || +document.body.dataset.currentStep !== 4) return;
    for (const group of groups) {
      const height = Math.max(0, ...group.map(node => node.getBoundingClientRect().height));
      for (const node of group) node.style.minHeight = height + 'px';
    }
  }
  function syncEditorialLayout() {
    const figure = $('.editorial-image');
    if (!figure) return;
    const editorial = $('.editorial');
    const variable = '--editorial-image-height';
    const step = +document.body.dataset.currentStep;
    if (innerWidth <= 1000 || !(step === 1 || step === 2 || step === 3)) {
      if (figure.style.getPropertyValue(variable)) figure.style.removeProperty(variable);
      editorial?.style.removeProperty('--editorial-sticky-top');
      return;
    }
    const shell = $('.flow-shell');
    const copy = $('.editorial-copy');
    if (!shell || !copy) return;
    const width = figure.getBoundingClientRect().width;
    const flowHeight = shell.getBoundingClientRect().height;
    if (!width || !flowHeight) return;
    // 优先保证左栏底端与右栏对齐：下限只做极端保护，不能用固定比例把图片撑高。
    const minimum = Math.max(150, width / 4);
    // 编辑提示与识别区也计入表单高度；仅限制超长文档预览，普通表单始终对齐。
    const maximum = Math.max(minimum, 1600);
    const copyHeight = copy.getBoundingClientRect().height;
    const target = flowHeight - copyHeight;
    const height = Math.round(Math.min(maximum, Math.max(minimum, target))) + 'px';
    if (figure.style.getPropertyValue(variable) !== height) figure.style.setProperty(variable, height);
    const headerHeight = $('.site-header')?.getBoundingClientRect().height || 100;
    const stickyTop = Math.round(Math.min(headerHeight + 20, innerHeight - copyHeight - parseFloat(height) - 24)) + 'px';
    if (editorial?.style.getPropertyValue('--editorial-sticky-top') !== stickyTop) editorial?.style.setProperty('--editorial-sticky-top', stickyTop);
  }
  function toast(text) {
    const node = $('#feedbackToast');
    clearTimeout(toastTimer); toastAnimation?.cancel();
    node.querySelector('span').textContent = text; node.hidden = false;
    toastAnimation = animate(node,[{opacity:0,transform:'translate(-50%, 9px)'},{opacity:1,transform:'translate(-50%, 0)'}],{duration:motion.feedback});
    toastTimer = setTimeout(() => {
      toastAnimation = animate(node,[{opacity:1},{opacity:0,transform:'translate(-50%, 5px)'}],{duration:220});
      if (toastAnimation) toastAnimation.finished.then(() => {node.hidden=true;},()=>{}); else node.hidden=true;
    }, 2800);
  }
  function beforeStep(n) {
    generation++;
    document.querySelectorAll('.stage-ghost').forEach(el => el.remove());
    const previous = +document.body.dataset.currentStep;
    const current = document.querySelector('.step-panel:not([hidden])');
    if (previous === n || !current || previous === 4 || n === 4 || reduced.matches) return {previous};
    const clone = current.cloneNode(true);
    clone.classList.add('stage-ghost'); clone.hidden = false; clone.setAttribute('aria-hidden','true'); clone.inert = true;
    clone.removeAttribute('id'); clone.removeAttribute('data-panel');
    clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    clone.querySelectorAll('[data-group]').forEach(el => el.removeAttribute('data-group'));
    return {previous, clone};
  }
  function afterStep(n, snapshot) {
    const previous = snapshot?.previous ?? 1;
    document.body.dataset.currentStep = n;
    $('#stepCount').innerHTML = `0${n} <i>/ 04</i>`;
    $('#flowCaption').textContent = n === 4 ? '你的配镜方案已整理好' : '你的配镜方案';
    if (n !== 4) {
      const [a,b,description,eyebrow] = titles[n];
      $('#editorialTitle').replaceChildren();
      for (const text of [a,b]) {const line=document.createElement('span');line.textContent=text;$('#editorialTitle').appendChild(line);}
      $('#editorialDescription').textContent = description;
      $('#hero .eyebrow').textContent = eyebrow;
    }
    syncEditorialImage(n); scheduleEditorialLayout();warmNextImage(n);
    decorateDisclosures(); syncBudgets();
    if (previous === n) return;
    const panel = document.querySelector(`[data-panel="${n}"]`);
    if (snapshot?.clone) {
      $('#stage').appendChild(snapshot.clone);
      const outgoing=animate(snapshot.clone,[{opacity:1,transform:'translateX(0)'},{opacity:0,transform:`translateX(${n>previous?-12:12}px)`}],{duration:motion.close});
      if(outgoing) outgoing.finished.then(()=>snapshot.clone.remove(),()=>snapshot.clone.remove()); else snapshot.clone.remove();
    }
    animate(panel,[{opacity:0,transform:`translate(${n>previous?12:-12}px, 8px)`},{opacity:1,transform:'translate(0, 0)'}],{duration:motion.step,delay:snapshot?.clone?60:0});
    if(n!==4) animate($('.editorial-copy'),[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:motion.step});
    if(n===4) {
      panel.querySelectorAll('.result-title,.result-overview,.candidate-section .section-label,.compare-card').forEach((node,i)=>animate(node,[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:motion.step,delay:Math.min(i*55,220)}));
    }
    const shell = $('.flow-shell');
    const rect = shell.getBoundingClientRect();
    panel.querySelector('h2')?.focus({preventScroll:true});
    const currentGeneration=generation;
    if(n===1 || n===4 || rect.top<120 || innerWidth<=1000) requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(currentGeneration!==generation)return;
      const headerHeight=$('.site-header').getBoundingClientRect().height;
      const top=n===1?0:Math.max(0,shell.getBoundingClientRect().top+scrollY-headerHeight-20);
      window.scrollTo({top,behavior:reduced.matches?'instant':'smooth'});
    }));
  }
  function decorateDisclosures() {
    document.querySelectorAll('details').forEach(details=>{
      if(decorated.has(details)) return;
      const summary=details.querySelector(':scope > summary'); if(!summary)return;
      decorated.add(details);
      const inner=document.createElement('div');inner.className='fold-inner';
      const content=document.createElement('div');content.className='fold-inner-content';
      [...details.childNodes].filter(node=>node!==summary).forEach(node=>content.appendChild(node));
      inner.appendChild(content);details.appendChild(inner);
      const state={open:details.open,animation:null,inner};disclosures.set(details,state);
      summary.addEventListener('click',event=>{
        event.preventDefault();
        const height=inner.getBoundingClientRect().height,opacity=getComputedStyle(inner).opacity;
        state.animation?.cancel();state.open=!state.open;details.open=true;
        inner.inert=!state.open;
        const target=state.open?content.getBoundingClientRect().height:0;
        state.animation=animate(inner,[{height:height+'px',opacity},{height:target+'px',opacity:state.open?1:0}],{duration:motion.fold});
        const animation=state.animation;
        const finish=()=>{if(state.animation!==animation)return;details.open=state.open;state.animation=null;scheduleEditorialLayout();};
        if(animation)animation.finished.then(finish,()=>{});else finish();
      });
    });
  }
  function openDisclosure(details) {
    const state=disclosures.get(details);
    if(state){
      state.open=true;const animation=state.animation;state.animation=null;animation?.cancel();
      state.inner.inert=false;
    }
    details.open=true;scheduleEditorialLayout();
  }
  function syncBudgets() {
    document.querySelectorAll('[data-budget]').forEach(button=>{
      const selected=$('#budget').value===button.dataset.budget;
      button.classList.toggle('is-on',selected);button.setAttribute('aria-pressed',String(selected));
    });
  }
  // 所有可见选择框共用一个组件；原 select 保留表单值和既有 change 事件。
  let selectSequence=0,activeSelect=null;
  const selectWidgets=new Set(),selectBindings=new WeakMap();
  function selectionFeedback(node) {
    if(node)animate(node,[{opacity:.65},{opacity:1}],{duration:motion.feedback});
  }
  function updateContent(node,html) {
    if(!node||contentCache.get(node)===html)return;
    const previous=activeAnimations.get(node);previous?.cancel();
    node.innerHTML=html;contentCache.set(node,html);
    // Height/overflow keyframes change margin collapsing and briefly remove space
    // above the clicked control. Content updates only fade; disclosure height is separate.
    animate(node,[{opacity:.82},{opacity:1}],{duration:motion.feedback});
  }
  function closeSelect(widget=activeSelect,focus=false) {
    if(!widget||!widget.open)return;
    const current=getComputedStyle(widget.menu),opacity=current.opacity,transform=current.transform;
    widget.open=false;widget.trigger.setAttribute('aria-expanded','false');widget.trigger.removeAttribute('aria-activedescendant');
    widget.wrapper.classList.remove('is-open');widget.animation?.cancel();
    if(activeSelect===widget)activeSelect=null;
    const direction=widget.menu.style.bottom==='auto'?-1:1;
    const animation=animate(widget.menu,[{opacity,transform},{opacity:0,transform:`translateY(${direction*7}px) scale(.985)`}],{duration:motion.close});
    widget.animation=animation;
    if(animation)animation.finished.then(()=>{if(!widget.open)widget.menu.hidden=true;},()=>{});else widget.menu.hidden=true;
    if(focus)widget.trigger.focus({preventScroll:true});
  }
  function enhanceSelects(root=document) {
    for(const widget of selectWidgets)if(!widget.select.isConnected){closeSelect(widget);widget.menu.remove();selectWidgets.delete(widget);}
    for(const select of root.querySelectorAll('select:not([hidden])')){
      if(select.closest('.stage-ghost'))continue;
      if(selectBindings.has(select)){selectBindings.get(select).sync();continue;}
      const label=select.getAttribute('aria-label')||select.closest('label')?.querySelector('.label,.sr-only')?.textContent.trim()||'请选择';
      const id='choice-'+(++selectSequence),wrapper=document.createElement('span'),trigger=document.createElement('button'),value=document.createElement('span'),menu=document.createElement('div');
      wrapper.className='select-control';trigger.type='button';trigger.className='select-trigger';value.className='select-value';
      trigger.setAttribute('role','combobox');trigger.setAttribute('aria-label',label);trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',id);
      if(select.hasAttribute('aria-describedby'))trigger.setAttribute('aria-describedby',select.getAttribute('aria-describedby'));
      trigger.appendChild(value);trigger.insertAdjacentHTML('beforeend','<svg class="select-chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      menu.id=id;menu.className='select-menu';menu.hidden=true;menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label);
      select.before(wrapper);wrapper.append(select,trigger);select.classList.add('select-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');document.body.appendChild(menu);
      const widget={select,wrapper,trigger,value,menu,open:false,active:-1,rows:[],animation:null,search:'',searchAt:0};
      const options=()=>Array.from(select.options);
      widget.sync=()=>{
        const text=select.selectedOptions[0]?.textContent||'请选择';
        if(value.textContent!==text)value.textContent=text;
        if(trigger.disabled!==select.disabled)trigger.disabled=select.disabled;
        const invalid=select.getAttribute('aria-invalid');
        if(invalid&&trigger.getAttribute('aria-invalid')!==invalid)trigger.setAttribute('aria-invalid',invalid);
        else if(!invalid&&trigger.hasAttribute('aria-invalid'))trigger.removeAttribute('aria-invalid');
      };
      const activate=index=>{
        widget.active=index;
        widget.rows.forEach((row,i)=>row.classList.toggle('is-active',i===index));
        if(index>=0){
          const row=widget.rows[index];trigger.setAttribute('aria-activedescendant',row.id);
          // 只滚动菜单自身；scrollIntoView 会在窄屏上连带滚动整页。
          if(row.offsetTop<menu.scrollTop)menu.scrollTop=row.offsetTop;
          else if(row.offsetTop+row.offsetHeight>menu.scrollTop+menu.clientHeight)menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight;
        }
      };
      const choose=index=>{
        const option=options()[index];if(!option||option.disabled)return;
        const changed=select.value!==option.value;select.value=option.value;
        widget.rows.forEach((row,i)=>row.setAttribute('aria-selected',String(i===index)));
        if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));selectionFeedback(value);}
        widget.sync();closeSelect(widget,true);
      };
      widget.position=()=>{
        const rect=trigger.getBoundingClientRect(),roomBelow=innerHeight-rect.bottom-16,roomAbove=rect.top-16;
        if(rect.bottom<0||rect.top>innerHeight){closeSelect(widget);return;}
        const above=roomBelow<180&&roomAbove>roomBelow,maxHeight=Math.max(100,Math.min(310,above?roomAbove:roomBelow));
        menu.style.width=Math.min(rect.width,document.documentElement.clientWidth-24)+'px';menu.style.maxHeight=maxHeight+'px';
        menu.style.left=Math.max(12,Math.min(rect.left,document.documentElement.clientWidth-rect.width-12))+'px';
        menu.style.top=above?'auto':rect.bottom+8+'px';menu.style.bottom=above?innerHeight-rect.top+8+'px':'auto';
        menu.style.transformOrigin=above?'bottom center':'top center';
      };
      const open=()=>{
        if(select.disabled||widget.open)return;
        closeSelect();widget.animation?.cancel();menu.replaceChildren();widget.rows=[];
        options().forEach((option,index)=>{
          const row=document.createElement('div'),text=document.createElement('span');row.id=id+'-'+index;row.className='select-option';row.setAttribute('role','option');
          row.setAttribute('aria-selected',String(option.selected));row.setAttribute('aria-disabled',String(option.disabled));text.textContent=option.textContent;row.appendChild(text);
          row.addEventListener('mousedown',event=>event.preventDefault());row.addEventListener('pointermove',()=>{if(!option.disabled)activate(index);});row.addEventListener('click',()=>choose(index));
          menu.appendChild(row);widget.rows.push(row);
        });
        widget.position();menu.hidden=false;widget.open=true;activeSelect=widget;
        wrapper.classList.add('is-open');trigger.setAttribute('aria-expanded','true');
        activate(select.selectedIndex>=0?select.selectedIndex:options().findIndex(option=>!option.disabled));
        const direction=menu.style.bottom==='auto'?-1:1;
        widget.animation=animate(menu,[{opacity:0,transform:`translateY(${direction*9}px) scale(.975)`},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:motion.menu});
      };
      trigger.addEventListener('click',()=>widget.open?closeSelect(widget):open());
      trigger.addEventListener('keydown',event=>{
        if(event.isComposing)return;
        if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
          event.preventDefault();const wasOpen=widget.open;open();const available=options().map((option,i)=>option.disabled?-1:i).filter(i=>i>=0);if(!available.length)return;
          if(event.key==='Home')activate(available[0]);else if(event.key==='End')activate(available.at(-1));
          else if(wasOpen){const current=available.indexOf(widget.active),offset=event.key==='ArrowDown'?1:-1;activate(available[(current+offset+available.length)%available.length]);}
        }else if(event.key==='Enter'||event.key===' '){event.preventDefault();if(widget.open)choose(widget.active);else open();}
        else if(event.key==='Escape'){event.preventDefault();closeSelect(widget,true);}
        else if(event.key==='Tab')closeSelect(widget);
        else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
          const now=Date.now();widget.search=now-widget.searchAt>700?event.key:widget.search+event.key;widget.searchAt=now;open();
          const found=options().findIndex(option=>!option.disabled&&option.textContent.toLowerCase().startsWith(widget.search.toLowerCase()));if(found>=0)activate(found);
        }
      });
      select.addEventListener('change',widget.sync);selectBindings.set(select,widget);selectWidgets.add(widget);widget.sync();
    }
  }
  document.addEventListener('pointerdown',event=>{if(activeSelect&&!activeSelect.wrapper.contains(event.target)&&!activeSelect.menu.contains(event.target))closeSelect();});
  document.addEventListener('focusin',event=>{if(activeSelect&&!activeSelect.wrapper.contains(event.target)&&!activeSelect.menu.contains(event.target))closeSelect();});
  document.addEventListener('scroll',event=>{if(activeSelect&&!activeSelect.menu.contains(event.target))activeSelect.position();},{capture:true,passive:true});
  window.addEventListener('resize',()=>closeSelect(),{passive:true});
  function refreshFeedback() {
    decorateDisclosures();
    enhanceSelects();
    const ai=$('#aiState');
    const busy=!!ai && ai.textContent.includes('解释中');
    ai?.classList.toggle('is-busy',busy);
    $('#btnExplain')?.classList.toggle('is-loading',busy);
    $('#btnSend')?.classList.toggle('is-loading',busy);
    const upload=$('#uploadStatus');
    const recognizing=!!upload && upload.textContent.includes('正在识别');
    upload?.classList.toggle('is-busy',recognizing);
    $('#btnRecognize')?.classList.toggle('is-loading',recognizing);
  }
  document.addEventListener('click',event=>{
    const chip=event.target.closest('.chips button,.segmented button,[data-budget]');
    if(chip){selectionFeedback(chip);syncBudgets();}
    const choice=event.target.closest('[data-frame-color],[data-frame-style],[data-question],.sign-btn,.text-button,.link-button');
    if(choice&&!choice.disabled)selectionFeedback(choice);
  });
  $('#budget').addEventListener('input',syncBudgets);
  new MutationObserver(records=>{
    refreshFeedback();
    scheduleEditorialLayout();
    for(const record of records)if(record.type==='attributes'&&record.attributeName==='aria-invalid'&&record.target.getAttribute('aria-invalid')==='true') {
      animate(record.target.closest('.field'),[{transform:'translateX(0)'},{transform:'translateX(-3px)'},{transform:'translateX(3px)'},{transform:'translateX(0)'}],{duration:180,easing:'ease-out'});
    }
    for(const record of records)if(record.type==='attributes'&&record.attributeName==='hidden'&&!record.target.hidden&&['minorFields','dilateField','addField','framePrefField','imageConfirm','ocrCandidate'].includes(record.target.id)) {
      const node=record.target;
      const height=node.getBoundingClientRect().height;
      animate(node,[{height:'0px',opacity:0,overflow:'hidden'},{height:height+'px',opacity:1,overflow:'hidden'}],{duration:motion.fold});
    }
    for(const record of records)if(record.type==='childList')for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('.msg,.ocr-preview,.review-notice'))selectionFeedback(node);
  }).observe($('#stage'),{subtree:true,childList:true,attributes:true,attributeFilter:['aria-invalid','hidden','disabled']});
  if (typeof ResizeObserver === 'function') {
    const editorialObserver = new ResizeObserver(scheduleEditorialLayout);
    for (const selector of ['.flow-shell','.editorial-copy']) {
      const node = $(selector); if (node) editorialObserver.observe(node);
    }
  }
  window.addEventListener('resize',scheduleEditorialLayout,{passive:true});
  reduced.addEventListener?.('change',()=>{if(reduced.matches)document.getAnimations().forEach(animation=>{try{animation.finish();}catch{animation.cancel();}});});
  window.addEventListener('scroll',()=>$('.site-header').classList.toggle('is-scrolled',scrollY>12),{passive:true});
  window.EyeUI={beforeStep,afterStep,toast,refreshFeedback,syncBudgets,enhanceSelects,selectionFeedback,updateContent,preloadImage,swapFramePhoto,showPreflight,guideTarget,openDisclosure};
  decorateDisclosures();
  enhanceSelects();
  preloadImage(editorialScenes.family.src).catch(()=>{});warmNextImage(1);
  scheduleEditorialLayout();
  requestAnimationFrame(()=>{
    [$('.header-inner'),$('.editorial-copy'),$('.editorial-image'),$('.flow-shell')].forEach((node,i)=>animate(node,[{opacity:0,transform:'translateY(17px)'},{opacity:1,transform:'translateY(0)'}],{duration:motion.enter,delay:i*70}));
  });
})();
