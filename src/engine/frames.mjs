import {n,round2,numberFilled,ageBand} from './profile.mjs';
import {frameReferenceRanges, budgetWindow} from './pricing.mjs';
import {frameColors,frameShapes} from './frame-assets.mjs';
import {R} from './sources.mjs';
export function planFrames(p, context) {
  const {trace,alerts,refs,use,age,group,isMinor,R_,L_,seR,seL,aniso,maxAbs,worseEyeSe,seWorst,maxPos,cylMax,hasMyopia,hasHyperopia,isHyperopic,sphPosMax,missingPrescription,vaMin,vaFloor,progression,months,idxRow,recIndex,altIndex,indexReason,design,designLabel,designReasons,nearIssue,surface,addValue,addEstimated,progressiveSpec,lensMaterial,coating,coatingNotes}=context;
    const budget = n(p.budget);
    const pref = p.framePref; // 未选择保持中性；style 为金属款式，texture 为板材质感。
    const sports = (p.scenes || []).includes('sport');
    const pd = n(p.pd) || 0;
    const ageStage = ageBand(age)+'岁，'+(age<6?'先照顾柔软接触与稳定承托':age<9?'留意低头稳定与鼻梁承托':age<13?'兼顾上课久戴与活动稳定':age<16?'兼顾成长变化与外观偏好':'结合实际脸宽与自主外观选择');
    const singlePd = numberFilled(p.pdRight)&&numberFilled(p.pdLeft);
    const fittingGeometry = pd&&numberFilled(p.frameA)&&numberFilled(p.frameDBL) ? {
      source:'user-supplied-target-frame',frameA:p.frameA,frameDBL:p.frameDBL,framePd:round2(p.frameA+p.frameDBL),totalPd:pd,
      symmetricApproximation:!singlePd,
      rightDecentration:round2((p.frameA+p.frameDBL)/2-(singlePd?p.pdRight:pd/2)),
      leftDecentration:round2((p.frameA+p.frameDBL)/2-(singlePd?p.pdLeft:pd/2)),
      note:'仅为所填目标框的水平定位参考；仍须现场核对单眼瞳距、瞳高、框形及厂家加工条件，不表示该示意框已适配。'
    } : null;
    const budgetRange = budgetWindow(budget);
    let tier = budget >= 3000 ? '高端' : budget >= 1500 ? '进阶层' : budget >= 600 ? '主流' : '基础';
    // 费用段是预算分配，不是具体镜架的商品报价。
    const lensBudget = budget;
    let frameBudget = null;
    const framePriceReferences = [];
    // One fixed reference range per material; budget and lens choice never change it.

    const frameFitChecklist = [
      { title: '鼻梁与脸宽', check: '鼻梁有稳定承托；正面宽度合适，镜腿不外张、不夹太阳穴。' },
      { title: '低头与耳后', check: '低头、转头后位置稳定；耳后弯点贴合，没有明显压痕或疼痛。' },
      { title: '睫毛与镜片定位', check: '不碰睫毛、脸颊；选定实物框后再测单眼瞳距、瞳高，核对镜片装配要求。' },
    ];
    const frameQuoteChecklist = [
      '核对镜片系列、折射率、镜架材质和加工验配费用。',
      `整副优先对照 ${budgetRange.min}–${budgetRange.max} 元，适配且更省的方案也可比较；确认包含项目与最终实付。`,
      '确认调校、维修和更换配件的售后安排。',
    ];
    const highMyopiaFitting = hasMyopia && maxAbs >= 6;
    const higherIndexTarget = Math.max(recIndex, altIndex);
    const indexComparisonLabel = [...new Set([recIndex, altIndex])].map((x) => x.toFixed(2)).join(' / ');
    // 每条提示都由已填写事实触发；只复用上面的既有分档，不增加筛查阈值。
    const fittingFacts = [];
    const fittingFact = (when, key, priority, text, target = 'both') => { if (when) fittingFacts.push({ key, priority, text, target }); };
    fittingFact(aniso >= 2, 'binocular-review', 110, '双眼度数差异明显，先完成专业复核，再确认镜片与配框。');
    fittingFact(aniso >= 1 && aniso < 2, 'binocular-fitting', 93, '双眼度数有差异，试戴时核对双眼清晰度与适应情况。');
    fittingFact(progression !== null && progression >= .5, 'history', 95, '历史度数变化较快，带上旧验光和眼轴记录复核，再确认配镜方案。');
    fittingFact(p.metalAllergy, 'allergy', 96, pref === 'style' ? '偏好金属外观但有接触过敏史，先试非金属框并核对接触部位。' : '有金属接触过敏史，先试非金属框并核对铰链、鼻托接触部位。', 'frame');
    fittingFact(highMyopiaFitting, 'myopic-thickness', 92, `近视度数较高，可比较较高折射率 ${indexComparisonLabel} 的厚度；配适合脸宽的小全框，再看整副重量。`);
    fittingFact(isHyperopic && sphPosMax >= 2, 'hyperopic-thickness', 92, `远视镜片要看中心厚度，可比较 ${indexComparisonLabel} 与实际镜框搭配后的重量。`);
    fittingFact(design === '离焦', 'defocus-fitting', 91, '已选择专业离焦方案，按该设计核对框高、瞳高和稳定佩戴位置。');
    fittingFact(cylMax >= 1.5, 'astigmatic-stability', 90, '散光较高，镜架低头转头时要稳；加工与复核时核对散光轴位。');
    fittingFact(sports, 'sport-fitting', 88, '日常眼镜与运动防护分开选；篮球、足球等项目另配可配度数的运动护目镜。');
    fittingFact(!pd, 'missing-pd', 87, '瞳距尚未填写，选框后现场测量单眼瞳距与瞳高，再确认装配位置。');
    fittingFact(pd > 0, 'pd-confirmed', 55, `已填总瞳距 ${pd} mm，选框后仍要复核单眼瞳距与瞳高。`);
    fittingFact(!!fittingGeometry,'target-geometry',89,fittingGeometry ? `你填写的目标框 ${p.frameA}□${p.frameDBL}，几何中心距 ${fittingGeometry.framePd} mm；${singlePd?`右/左水平移心参考 ${fittingGeometry.rightDecentration}/${fittingGeometry.leftDecentration} mm`:`按左右对称假设，每侧水平移心参考 ${fittingGeometry.rightDecentration} mm（左右对称示例）`}。`:'');
    fittingFact(true,'age-stage',46,ageStage+'；试戴时比较尺寸与贴合。','frame');
    const examinationConfirmed = p.dilated === 'yes' || p.professionalConfirmed;
    fittingFact(p.firstPair, 'first-pair', examinationConfirmed ? 82 : 105, examinationConfirmed ? '首次配镜，按已确认处方试戴，留意看远、看近和佩戴适应。' : '首次配镜尚未确认最终处方，先完成专业确认。');
    fittingFact(progression !== null && progression < .5, 'history-review', 52, '已有历史验光记录，带上前后处方，确认本次调整与复查安排。');
    fittingFact(group === 'preschool', 'young-fit', 84, '年龄较小，先照顾鼻梁承托、柔软接触面和耳后稳定性。', 'frame');
    fittingFact((p.scenes || []).some((scene) => ['study', 'reading', 'screen'].includes(scene)), 'daily-near', 60,
      (p.scenes || []).includes('screen') ? '有上课或屏幕用眼，试戴时比较看远与看近清晰度，低头时镜架保持稳定。' : '日常上课或阅读较多，比较久戴舒适度与低头时的稳定性。');
    fittingFact((p.scenes || []).includes('outdoor'), 'outdoor', 58, '户外较多，结合实际光照比较遮阳配件，装上后再试重量与稳定性。');
    fittingFact(pref === 'light', 'light-pref', 45, '偏好轻便，要连同镜片比较整副重量和鼻梁受力。', 'frame');
    fittingFact(pref === 'cheap', 'budget-pref', 45, '偏好实惠，先把费用用在贴合、必要配置和调校上。', 'frame');
    fittingFact(pref === 'style' && !p.metalAllergy, 'style-pref', 45, sports ? '偏好金属外观，当前先照顾活动时的稳定贴合。' : '偏好金属外观，先比较可调鼻托与耳后承托。', 'frame');
    fittingFact(group === 'teen', 'teen-fit', 30, '青少年先按实际脸宽试尺寸，再比较装片后的佩戴感。', 'frame');
    fittingFact(group === 'child', 'child-fit', 30, '儿童尺寸先看鼻梁承托与耳后贴合，再定具体款式。', 'frame');
    fittingFacts.sort((a, b) => b.priority - a.priority);
    const personalizedFittingNotes = fittingFacts.slice(0, 4).map((x) => x.text);
    const fittingTitles = {
      'binocular-review': '双眼配合', 'binocular-fitting': '双眼配合', history: '历史与复查',
      allergy: '接触材质', 'myopic-thickness': '厚度与重量', 'hyperopic-thickness': '中心厚度',
      'defocus-fitting': '离焦装配', 'astigmatic-stability': '散光轴位', 'sport-fitting': '运动与稳定',
      'missing-pd': '瞳距与定位', 'pd-confirmed': '瞳距与定位', 'young-fit': '小龄贴合',
      'first-pair': '首次适应', 'history-review': '历史与复查', 'daily-near': '日常用眼', outdoor: '户外搭配',
      'light-pref': '整副轻便', 'budget-pref': '实惠取舍', 'style-pref': '外观与承托',
      'teen-fit': '青少年尺寸', 'child-fit': '儿童贴合',
      'target-geometry':'目标框与瞳距','age-stage':'成长阶段',
    };
    const personalizedFittingChecks = fittingFacts.slice(0, 4).map((x) => ({ title: fittingTitles[x.key], check: x.text }));
    const definitions = [
      { key: 'tr90', material: '轻量塑料 / TR90', title: '轻量塑料全框，兼顾贴合与稳定', image: 'frame-tr90.webp',
        why: ['日常活动较方便，先比较儿童尺寸和鼻梁承托。'],
        tradeoff: '比板材更偏轻量；鼻托可调范围要看具体结构。', fitChecks: ['低头转头时保持稳定', '核对鼻梁与耳后承托'] },
      { key: 'titanium', material: '纯钛', title: '纯钛全框，便于比较鼻托调节', image: 'frame-titanium.webp',
        why: ['可调鼻托便于比较鼻梁承托，装片后再试镜腿与耳后贴合。'],
        tradeoff: '比轻量塑料框更便于细调鼻托，基础花费通常更高。', fitChecks: ['核对纯钛标识与接触部位', '比较鼻托调节与耳后承托'] },
      { key: 'acetate', material: '板材', title: '板材全框，比较外观与鼻梁贴合', image: 'frame-acetate.webp',
        why: ['板材全框轮廓较鲜明，先比较鼻梁贴合和整副重量。'],
        tradeoff: '比轻量塑料框更突出轮廓与质感，需留意整副重量。', fitChecks: ['检查鼻梁是否贴合', '比较装片后的重量与稳定性'] },
      { key: 'soft-contact', material: '硅胶', title: '硅胶软框，先照顾小龄儿童贴合', image: 'frame-tr90.webp',
        why: ['先试柔软的鼻梁与耳后接触部位。'],
        tradeoff: '核对框体及鼻托、镜腿接触部位的实际材质，再试承托与视野。', fitChecks: ['核对框体材质与柔软接触部位', '低头转头时保持稳定'] },
    ];
    for (const item of definitions) {
      item.typicalPriceRange = {...frameReferenceRanges[item.key],basis:'按材质固定的选购参考区间，具体实物报价到店核对'};
    }
    const palette = ['classic', 'soft'].includes(p.palette) ? p.palette : p.gender === 'girl' ? 'soft' : 'classic';
    // 此处比较日常处方镜；体育偏好不等于把日常钛架认定为运动护具或一律禁用。
    let rankedFrames = definitions.filter((x) => !((p.metalAllergy || group === 'preschool') && x.key === 'titanium')
      && (group === 'preschool' || x.key !== 'soft-contact')).map((x) => {
      const item = { ...x, why: x.why.slice(), fitChecks: x.fitChecks.slice() };
      if(p.faceWidth!=='unknown')item.fitChecks.push(({narrow:'自估脸宽偏窄，试戴时检查侧边余量',standard:'自估脸宽标准，仍以实物试戴为准',wide:'自估脸宽偏宽，留意镜腿外张与太阳穴压力'})[p.faceWidth]);
      if(p.oldFrameA&&p.oldFrameDBL)item.fitChecks.push(`旧镜标记 ${p.oldFrameA}□${p.oldFrameDBL}${p.oldTemple?' / '+p.oldTemple:''}，仅作旧镜尺寸对照，不代表新镜实测尺寸`);
      if(p.appearancePriority==='high')item.why.push('你较看重外观，可在贴合合格的框型和配色中由孩子选择。');
      item.why.push(ageStage+'，最终尺寸与装片后感受以试戴确认。');
      if(fittingGeometry)item.why.push(`所填目标框 ${p.frameA}□${p.frameDBL} 的几何中心距为 ${fittingGeometry.framePd} mm；${singlePd?'按单眼数据，右/左水平移心参考 '+fittingGeometry.rightDecentration+'/'+fittingGeometry.leftDecentration+' mm':'按左右对称假设，每侧水平移心参考 '+fittingGeometry.rightDecentration+' mm（左右对称示例）'}。`);
      const colorKey = item.key === 'soft-contact' ? 'silicone' : item.key;
      item.colors = frameColors[colorKey].map(([key,label,swatch],index)=>({key,label,swatch,index}));
      const color = item.colors[palette === 'soft' ? 2 : ['tr90','silicone'].includes(colorKey) ? 1 : 0];
      Object.assign(item,{color:color.key,colorLabel:color.label,colorSwatch:color.swatch,colorIndex:color.index});
      item.palette = palette;
      // 三类原商品图保留；硅胶采用用户新批准的十二张独立完整图，不做拼图裁切或运行时着色。
      item.variants = frameShapes[colorKey].map(([key,label])=>({key,label,atlasIndex:null,
        image:colorKey==='silicone'?`frame-silicone-${key}-navy-ui46.webp`:`frame-${colorKey}-${key}-colors-ui18.webp`,
        imageVariants:colorKey==='silicone'?item.colors.map(c=>`frame-silicone-${key}-${c.key}-ui46.webp`):null}));
      item.shape = item.variants.some(v=>v.key===p.frameShape) ? p.frameShape : group==='preschool'||highMyopiaFitting||p.faceShape==='angular'?'round':p.faceShape==='oval'?'boston':'angular';
      const variant = item.variants.find((v) => v.key === item.shape);
      item.image = variant.image;
      item.imageVariants = variant.imageVariants;
      item.atlasIndex = variant.atlasIndex;
      item.shapeLabel = variant.label;
      item.shapeAdvice = item.variants.some(v=>v.key===p.frameShape) ? `按你喜欢的${item.shapeLabel}先试戴。` : highMyopiaFitting ? '先试尺寸合适的较小圆全框，减少角部延伸；再按实测框形、瞳距与加工结果比较厚度。' : '三种简洁框型可按喜好切换。';
      item.colorAdvice = `${['classic', 'soft'].includes(p.palette) ? '按你选择的' : '这次先试'}${palette === 'soft' ? '柔和浅色' : '经典深色'}，以${item.colorLabel}作配色示意；试戴后可换成孩子更喜欢的颜色。`;

      if (sports) {
        item.why.unshift('体育活动较多，先看日常佩戴的稳固贴合；碰撞运动另配护目镜。');
      }
      if (p.metalAllergy) {
        item.why.unshift('有金属接触过敏史，先试非金属框，并核对铰链与鼻托接触材质。');
      }
      if (pref === 'cheap') {
        item.why.push('偏好实惠，先比较贴合、基础做工和售后。');
      } else if (pref === 'style' && !p.metalAllergy) {
        if (item.key === 'titanium') item.why.unshift('你偏好金属款式，先试细框外观与鼻托调节。');
      } else if (pref === 'texture') {
        if (item.key === 'acetate') item.why.unshift('你偏好板材质感，先比较轮廓、鼻梁贴合与装片后的重量。');
      } else if (pref === 'light' && age >= 10 && !sports && item.key === 'titanium') {
        item.why.unshift('你偏好轻便，可与塑料框一起比较装片后的重量与受力。');
      }
      if (maxAbs >= 6) {
        item.why.unshift('当前度数较高，先试适合脸宽的小全框；较大的镜片通常更厚重，按实际加工结果比较。');
        item.fitChecks.push('比较适合脸宽的小全框与大框装片后的厚度、重量和鼻梁受力');
      }
      if (isHyperopic && sphPosMax >= 2) {
        item.why.unshift('远视镜片要比较中心厚度，试戴时留意镜眼距离与鼻梁受力。');
        item.fitChecks.push('按远视正球镜度数比较中心厚度、镜眼距离和装片后受力');
      }
      if (cylMax >= 1.5) {
        item.why.push('散光较高，镜架稳定有助于保持已确认的装配位置。');
        item.fitChecks.push('低头转头不明显滑移，验配时核对散光轴位');
      }
      item.fitChecks.push(!pd ? '选定实物框后测单眼瞳距和瞳高，再定装配位置' : `带已填总瞳距 ${pd} mm，选框后复核单眼瞳距和瞳高`);
      if (aniso >= 1) item.fitChecks.push('试戴时分别核对两眼清晰度与双眼适应情况');
      if (design === '离焦') {
        item.why.push('已有离焦方案，框高与稳定佩戴位置要符合该设计要求。');
        item.fitChecks.push('按选定镜片设计核对框高、瞳高和佩戴位置');
      }
      return { ...item, roughPriceRange: { ...item.typicalPriceRange },
        allocationRange: { ...item.typicalPriceRange },
        priceMin: null, priceMax: null, priceLabel: '', sourceNote: '',
        referenceOnly: true, requiresQuote: true };
    });
    const preferredKey={style:'titanium',texture:'acetate',cheap:'tr90',light:'tr90'}[pref];
    const defaultKeys=age<6?['soft-contact','tr90','acetate']:age<13||sports?['tr90','titanium','acetate']:['titanium','tr90','acetate'];
    rankedFrames.sort((a,b)=>Number(b.key===preferredKey)-Number(a.key===preferredKey)||defaultKeys.indexOf(a.key)-defaultKeys.indexOf(b.key));
    rankedFrames.forEach((frame,i)=>{frame.score=rankedFrames.length-i;frame.rankReasons=[frame.key===preferredKey?'explicit-preference':'age-and-activity',p.metalAllergy?'contact-allergy':'no-contact-restriction'];});

    const frameShape = maxAbs >= 6 ? '适合脸宽的较小全框' : '儿童尺寸全框，按脸宽与鼻梁试戴';
    // 年龄、双眼PD均不足以反推出镜圈宽、镜腿长或整副克数。
    const lensWidthMin = null;
    const lensWidthMax = null;
    const framePdRange = null;
    use(R.frameMat); use(R.frameSize); use(R.frameFit);


 return {budget,pref,sports,pd,ageStage,singlePd,fittingGeometry,budgetRange,tier,lensBudget,frameBudget,framePriceReferences,frameFitChecklist,frameQuoteChecklist,highMyopiaFitting,higherIndexTarget,indexComparisonLabel,fittingFacts,fittingFact,personalizedFittingNotes,fittingTitles,personalizedFittingChecks,definitions,palette,rankedFrames,frameShape,lensWidthMin,lensWidthMax,framePdRange};
}
