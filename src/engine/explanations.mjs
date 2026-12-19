import {n,round2,fmtD,numberFilled} from './profile.mjs';
import {R} from './sources.mjs';
export function explain(p, context, frames, matches) {
 const {trace,alerts,refs,use,age,group,isMinor,R_,L_,seR,seL,aniso,maxAbs,worseEyeSe,seWorst,maxPos,cylMax,hasMyopia,hasHyperopia,isHyperopic,sphPosMax,missingPrescription,vaMin,vaFloor,progression,months,idxRow,recIndex,altIndex,indexReason,design,designLabel,designReasons,nearIssue,surface,addValue,addEstimated,progressiveSpec,lensMaterial,coating,coatingNotes}=context;
 const {budget,pref,sports,pd,ageStage,singlePd,fittingGeometry,budgetRange,tier,lensBudget,frameBudget,framePriceReferences,frameFitChecklist,frameQuoteChecklist,highMyopiaFitting,higherIndexTarget,indexComparisonLabel,fittingFacts,fittingFact,personalizedFittingNotes,fittingTitles,personalizedFittingChecks,definitions,palette,rankedFrames,frameShape,lensWidthMin,lensWidthMax,framePdRange}=frames;
 const {lensResult,lensTiers,lensMatches,frameRecommendations,frameMaterial,frameAlt,frameReasons,frameOptions,framePriceRange,frameBudgetAdvice,frameDecisionNote,frameSpec,frameMatches,recommendedLens,referenceLens,budgetUpgrades,visibleLenses,recommendedTier,costEstimate,minimumFeasiblePlan}=matches;
    /* ================= 8. 到店问题清单 ================= */
    const questionCandidates = [];
    const ask = (topic, priority, text) => questionCandidates.push({ topic, priority, text });
    if (missingPrescription.length) ask('prescription', 110, '验光单中缺少的散光数值能否补齐？如果没有散光，处方上应怎样明确记录？');
    if (group === 'preschool' && hasMyopia) ask('early-myopia', 105, '孩子这么小就出现近视，需要做哪些检查来明确原因和后续安排？');
    if (Number.isFinite(vaMin) && vaMin < vaFloor && p.vaType === 'best') ask('vision', 103, '为什么戴合适度数后视力仍未达到预期，还需要检查哪些原因？');
    if (aniso >= 2) ask('binocular', 100, '两眼度数差较大，会怎样影响一起看东西，矫正时需要怎样处理？');
    else if (aniso >= 1) ask('binocular', 79, '两眼度数有差别，是否需要检查双眼配合，配镜时怎样兼顾两眼清晰度？');
    if (p.firstPair && p.dilated !== 'yes') ask('cycloplegia', 98, '第一次配镜是否需要散瞳验光，最终配镜度数应以哪份处方为准？');
    else if (p.dilated !== 'yes') ask('cycloplegia', group === 'preschool' ? 92 : 64, '这次是否需要结合散瞳验光复核度数，现有处方是否可以直接用于配镜？');
    if (hasMyopia && progression !== null && progression >= 1) ask('progression', 96, '这段时间近视度数增长较快，需要进一步检查什么，现有防控安排要怎样调整？');
    else if (hasMyopia && progression !== null && progression >= .5) ask('progression', 90, '结合两次验光记录，孩子的近视进展是否偏快，需要调整哪些防控措施？');
    if (design === '离焦') ask('defocus', 88, '这款离焦镜片适合孩子的度数和散光吗，每天怎样佩戴、何时复查效果？');
    if (Math.min(seR, seL) <= -6) ask('fundus', 86, '目前的近视度数需要怎样检查眼底，复查频率和运动安排有什么要调整的？');
    if ((p.symptoms || []).includes('headache')) ask('symptoms', 84, '戴镜后头痛与度数、散光方向或镜架位置是否有关，需要怎样复查？');
    if (cylMax >= 1.5) ask('astigmatism', 82, '这次散光矫正后，两眼视力分别能达到多少，散光方向和镜片加工需要注意什么？');
    if ((p.symptoms || []).includes('near-fatigue')) ask('near-vision', 76, '孩子看近容易酸胀，除了度数，还需要检查两眼配合和用眼距离吗？');
    if (hasMyopia) {
      if (progression === null) ask('tracking', 72, numberFilled(p.lastExamMonths)
        ? '这些旧验光记录够不够判断近视变化，还需要补充哪些记录和眼轴检查？'
        : '这次能否记录眼轴长度，之后复查应比较哪些指标、间隔多久合适？');
      else if (progression < .5) ask('tracking', 70, '按现有两次验光记录，后续多久复查一次，是否要同时追踪眼轴变化？');
    } else if (isHyperopic && (group === 'preschool' || sphPosMax >= 2)) {
      ask('hyperopia', 85, '结合孩子的年龄、远视度数和实际视力，是否需要戴镜，处方应怎样确定？');
    } else if (age < 13) {
      const reserveFloor = group === 'preschool' ? (age <= 3 ? 2 : 1.5) : 1;
      ask('reserve', 72, Math.min(seR, seL) < reserveFloor
        ? '目前的远视储备与年龄是否相称，接下来需要追踪哪些指标、多久复查？'
        : '目前远视度数是否符合这个年龄的发育情况，之后多久检查一次视力与度数？');
    } else ask('vision', 61, '目前看远和看近的视力是否符合日常需要，这份度数是否需要配镜矫正？');
    ask('adaptation', 55, p.firstPair
      ? '第一次戴镜怎样安排试戴与复查，家长应观察哪些清晰度和适应情况？'
      : '这次处方与旧眼镜相比改动多少，试戴时应观察哪些适应情况？');
    ask('follow-up', 45, hasMyopia ? '之后复查需要带哪些旧验光单和眼轴记录，才能看清近视变化？' : '之后复查应记录哪些视力与度数数据，方便判断发育变化？');
    const complexQuestions = alerts.some((a) => a.blocksRecommendation) || aniso >= 1 || cylMax >= 1.5 || (progression !== null && progression >= .5) || design === '离焦' || (p.symptoms || []).length > 0;
    const questionTopics = new Set();
    const doctorQuestions = questionCandidates.sort((a, b) => b.priority - a.priority).filter((q) => { if (questionTopics.has(q.topic)) return false; questionTopics.add(q.topic); return true; }).slice(0, complexQuestions ? 3 : 2).map((q) => q.text);
    use(R.danger);

    const isFunctional = design !== '单光';
    const storeScript = [
      referenceLens
        ? `请核对 ${referenceLens.index.toFixed(2)} 折射率、${referenceLens.material}材料、${referenceLens.design}及${designLabel}是否适合完整处方，再按具体型号报价。`
        : `请结合完整处方核对${designLabel}与${lensMaterial}材料的适用条件，现场确认具体型号及真实折射率后再报价。`,
      pd > 0 ? `我的瞳距是 ${pd}mm，请把镜框几何中心距和单眼移心量写在订单上。` : '请测量我的瞳距，并把单眼瞳距写在订单上。',
      isFunctional
        ? '请现场测量瞳高并记录在订单上，这副是功能性镜片。'
        : (isMinor ? '请确认镜架尺寸适合孩子脸型，并把调整后的鼻托与镜腿状态演示给我看。' : '请确认镜片是否含加硬膜与减反射膜。'),
      `请把镜片、镜架、加工费分开报价，整副优先比较 ${budgetRange.min} 至 ${budgetRange.max} 元，适配且更省也可比较，上限 ${budgetRange.max} 元。`,
      '如果戴着头晕，多少天内可以免费复检、重配？请写在单据上。',
    ];
    const rxText = (eye) => `S ${fmtD(eye.sph)} / C ${eye.original.cyl === null ? '未填' : fmtD(eye.cyl)} / A ${eye.original.cyl===0 ? '—（无散光时轴位不适用）' : eye.original.axis === null ? '未填' : eye.axis+'°'}`;
    storeScript.unshift(`请核对完整处方（统一负柱镜表示）：左眼 ${rxText(L_)}，右眼 ${rxText(R_)}；按原单补齐其余字段。`);
    use(R.script);

    /* ================= 9. 完整性 ================= */
    const missing = [];
    if (!pd) missing.push('瞳距');
    if (!R_.va && !L_.va) missing.push('矫正视力');
    if (isMinor && p.lastExamMonths === null) missing.push('上次验光时间与度数');
    if (!budget) missing.push('预算');
    if (!p.scenes || !p.scenes.length) missing.push('主要使用场景');

    const completeness = Math.round(((9 - Math.min(missing.length, 8)) / 9) * 100);

    /* ================= 10. 结论摘要 ================= */
    const needsReview = alerts.some((a) => a.blocksRecommendation && !a.allowsComparison && a.kind !== 'missing-prescription');
    const needsAdd = design === '渐进' && addValue === null;
    const needsData = missingPrescription.length > 0 || needsAdd;
    const status = needsReview ? 'professional-review' : needsData ? 'needs-data' : context.comparisonOnly ? 'comparison' : 'reference';
    const canCompare = status === 'reference' || status === 'comparison';
    const comparisonOnly = status === 'comparison';
    const personLabel = group === 'preschool' ? '学龄前' : group === 'child' ? '儿童' : group === 'teen' ? '青少年' : '成人';
    const rxLabel = hasMyopia && hasHyperopia ? '双眼屈光类型不同' : isHyperopic ? '远视参考' : hasMyopia ? '近视参考' : '验光数据参考';
    const headline = `${personLabel} · ${comparisonOnly ? '选购比较参考' : needsReview ? '先确认专业方案' : missingPrescription.length ? '补充完整处方后再比较型号' : needsAdd ? '补充 ADD 后再选渐进型号' : rxLabel}`;
    const selectedLens = canCompare ? referenceLens : null;
    const displayIndex = selectedLens ? selectedLens.index : recIndex;
    const displayIndexReason = selectedLens ? `${selectedLens.why.find((x) => x.startsWith('折射率')) || '按适配商品参数选择'}；本次商品实际为 ${selectedLens.index.toFixed(2)} ${selectedLens.material}，具体厚度需结合镜架与厂家设计确认` : indexReason;
    const displayDesignReasons = selectedLens && selectedLens.design !== surface
      ? designReasons.filter((x) => !/非球面/.test(x)).concat(`当前适配商品的面型为${selectedLens.design}；需按完整处方和具体镜架核对实际表现`)
      : designReasons;

    /* 近视管理（离焦）是儿童近视防控中证据较强的方案，但不能由网站自动指定型号。 */
    const myopiaControl = (isMinor && hasMyopia) ? {
      discussed: design === '离焦',
      title: design === '离焦' ? (comparisonOnly ? '离焦配置资料，待专业确认' : '已按专业建议比较离焦方案') : '可与医生讨论近视管理（多点离焦）镜片',
      detail: '近视管理镜片是否适合孩子，要结合年龄、近视进展和检查结果判断。',
      action: design === '离焦'
        ? '按已确认的处方选配，并与专业人员约定眼轴检查和复查安排。'
        : '带上散瞳验光、眼轴和既往记录，与专业人员讨论；若已建议离焦，可在第一步选择相应镜片类型。',
    } : null;

    return {
      profile: { age, group, isMinor, hasMyopia, isHyperopic, seR, seL, aniso, maxAbs, maxPos, cylMax, pd, budget, tier, progression, vaType:p.vaType || 'unknown', vaRight:R_.va, vaLeft:L_.va, cylProvided: R_.original.cyl !== null && L_.original.cyl !== null, dilated: p.dilated || 'unknown', firstPair: !!p.firstPair, lastExamMonths: p.lastExamMonths ?? null, recordType:p.recordType||'unknown', professionalConfirmed:!!p.professionalConfirmed, recordImported:!!p.recordImported },
      personalization:{ageStage,confirmedLensMaterial:p.confirmedLensMaterial||'unknown',fittingGeometry,scenes:(p.scenes||[]).slice(),framePreference:pref},
      myopiaControl,
      sportsPlan: sports ? {
        separateFromDaily: true,
        title: '运动时，另配防护搭配',
        lens: '篮球、足球及球拍类运动：按处方验配 PC 运动护目镜。',
        frame: '按具体运动项目选择成套护具，核对儿童尺寸、视野、固定方式与适用防护要求。',
        note: '碰撞运动使用成套运动护目镜；游泳等项目选择相应护具。',
        quote: '运动护具单独询价，不计入上面的日常整副合计。',
        source: 'https://www.nei.nih.gov/eye-health-information/healthy-vision/nei-for-kids/protective-eyewear',
      } : null,
      personalizedFittingNotes,
      personalizedFittingChecks,
      headline,
      status,
      missingPrescription,
      canRecommend: canCompare && !comparisonOnly,
      canCompare, comparisonOnly,
      alerts: alerts.sort((a, b) => ({ red: 0, amber: 1, info: 2 }[a.level] - { red: 0, amber: 1, info: 2 }[b.level])),
      lens: {
        index: displayIndex,
        displayIndex,
        ruleIndex: recIndex,
        ruleIndexReason: indexReason,
        indexAlt: altIndex,
        indexReason: displayIndexReason,
        design,
        designLabel,
        surface: selectedLens ? selectedLens.design : surface,
        material: selectedLens ? selectedLens.material : lensMaterial,
        coating,
        coatingNotes,
        reasons: displayDesignReasons,
        budgetShare: lensBudget,
        matches: canCompare ? lensMatches : [],
        displayCandidates: canCompare ? visibleLenses : [],
        upgrades: canCompare ? budgetUpgrades : [],
        allMatches: canCompare ? lensResult.all : [],
        dailyWithSportProtection: canCompare && !!selectedLens?.dailyWithSportProtection,
        tiers: canCompare ? lensTiers : [],
        recommendedTier: canCompare && recommendedTier ? recommendedTier.key : null,
        recommended: canCompare ? recommendedLens : null,
        noMatchReason: lensResult.reason,
        officialOnly: canCompare ? (lensResult.officialOnly || []) : [],
        configurationReferences:canCompare ? (lensResult.configurationReferences||[]) : [],
        budgetAlternatives:canCompare ? (lensResult.budgetAlternatives||[]) : [],
      },
      frame: {
        material: frameMaterial,
        personalizedFittingNotes,
        personalizedFittingChecks,
        materialAlt: frameAlt,
        materialOptions: frameOptions,
        shape: frameShape,
        lensWidthMin,
        lensWidthMax,
        framePdRange,
        templeRange: null,
        weightMax: null,
        nosePad: isMinor ? '可调硅胶鼻托' : '按脸型选择',
        reasons: frameReasons,
        budgetShare: frameBudget,
        matches: canCompare ? frameMatches : [],
        recommendations: frameRecommendations,
        fitChecklist: frameFitChecklist,
        quoteChecklist: frameQuoteChecklist,
        priceReferences: framePriceReferences,
        budgetAdvice: frameBudgetAdvice,
        decisionNote: frameDecisionNote,
        dimensionStatus: fittingGeometry ? 'user-dimensions-reference' : 'needs-fitting',
        fittingGeometry,
        spec: frameSpec,
        tier: null,
        tierNote: '',
        tierAdvice: frameDecisionNote,
        tiers: [],
        hasProductData: canCompare && frameMatches.length > 0,
        priceRange: framePriceRange,
        matchReasons: frameReasons.slice(),
        priorityReason: frameReasons[0] || '优先比较贴合与稳定',
        comparisonNotes: frameRecommendations.map((x) => x.tradeoff),
        confirmationReason: p.metalAllergy ? '核对铰链与鼻托等接触部位材质' : '',
      },
      /* 渐进片专用：下加光与装配硬指标（通道 / 框高 / 瞳高 / 框型 / 鼻托） */
      progressive: progressiveSpec
        ? { add: addValue, addEstimated, spec: progressiveSpec }
        : null,
      plans: canCompare ? lensTiers : [],
      recommended: canCompare ? recommendedLens : null,
      budgetPlan: { budget, min: budgetRange.min, max: budgetRange.max, range: budgetRange, flexibility: 0.10, lensBudget, lensPriceFloor: null, lensPriceFloorIsPreference: true, allocationIsPreference: true, frameBudget, tier, referenceOnly: true, requiresQuote: true, withinBudgetCap: canCompare && !!costEstimate?.withinBudgetCap, status: canCompare ? costEstimate ? costEstimate.budgetStatus : recommendedLens ? 'quote' : 'unavailable' : 'unavailable', budgetCost: canCompare ? costEstimate : null, costEstimate: canCompare ? costEstimate : null, minimumFeasiblePlan: canCompare ? minimumFeasiblePlan : null },
      doctorQuestions,
      storeScript: canCompare && !comparisonOnly ? storeScript : [],
      completeness,
      missing,
      trace,
      refs: Array.from(refs.values()),
      kbRefIds: Array.from(refs.values()).map((r) => `${r.doc}#${r.heading}`),
    };
  }
