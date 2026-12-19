import {n,round2,fmtD,numberFilled,se,ageGroup,INDEX_TABLE,INDEX_UP,needsFirstPairExamination,firstPairExaminationIssue} from './profile.mjs';
import {R} from './sources.mjs';
export function assessClinical(p) {
    const trace = [];
    const alerts = [];
    const refs = new Map();
    const use = (r) => { refs.set(r.doc + '|' + r.heading, r); return r; };

    const age = n(p.age);
    const group = ageGroup(age);
    const isMinor = age < 18;
    const R_ = p.right;
    const L_ = p.left;
    const seR = se(R_);
    const seL = se(L_);
    const aniso = round2(Math.abs(seR - seL));
    const maxAbs = Math.max(Math.abs(seR), Math.abs(seL));
    const worseEyeSe = Math.abs(seR) >= Math.abs(seL) ? seR : seL;
    /* 商品匹配的度数下限判据：取更差眼 SE（负得更多），用于判断某折射率档是否仍覆盖 */
    const seWorst = Math.min(seR, seL, 0);
    const maxPos = Math.max(seR, seL);
    const cylMax = Math.max(Math.abs(R_.cyl), Math.abs(L_.cyl));
    const hasMyopia = seR <= -0.50 || seL <= -0.50;
    const hasHyperopia = seR > 0.25 || seL > 0.25;
    const isHyperopic = hasHyperopia && !hasMyopia;
    /* 远视的厚度由正球镜决定，不能用等效球镜（散光会抵消一部分） */
    const sphPosMax = Math.max(R_.sph, L_.sph);

    trace.push({
      step: '换算等效球镜',
      formula: 'SE = 球镜 + 柱镜 ÷ 2',
      detail: `右眼 ${fmtD(R_.sph)} / ${fmtD(R_.cyl)} → SE ${fmtD(seR)}；左眼 ${fmtD(L_.sph)} / ${fmtD(L_.cyl)} → SE ${fmtD(seL)}`,
      output: `双眼等效球镜差 ${aniso.toFixed(2)}D`,
      ref: use(R.se),
    });

    /* ================= 1. 安全筛查（先于任何推荐） ================= */
    if (needsFirstPairExamination(p)) {
      const issue=firstPairExaminationIssue();
      const [title,...action]=issue.message.split('：');
      alerts.push({level:'red',kind:'first-pair-examination',blocksRecommendation:true,title,
        detail:p.dilated==='no'?'本次未散瞳。':'本次散瞳情况尚未确认。',action:action.join('：'),ref:use(R.child)});
    }
    const missingPrescription = [];
    if (L_.original.cyl === null) missingPrescription.push('左眼柱镜 C');
    if (R_.original.cyl === null) missingPrescription.push('右眼柱镜 C');
    if (missingPrescription.length) {
      alerts.push({
        level: 'amber',
        kind: 'missing-prescription',
        blocksRecommendation: true,
        title: '处方字段尚未填全',
        detail: `${missingPrescription.join('、')}未填写。`,
        action: '请核对完整处方后补充；处方明确无散光时，柱镜填 0，再比较具体商品。',
        ref: use(R.rx),
      });
    }
    if (p.professionalConfirmed !== true) {
      alerts.push({
        level: 'red',
        kind: 'prescription-confirmation',
        blocksRecommendation: true,
        title: '处方尚未记录专业确认',
        detail: '请核对原单上的左右眼数据，并记录是否已获专业确认。',
        action: '先请眼科或视光专业人员确认最终处方；核对原单后记录专业确认，再比较具体商品。',
        ref: use(R.child),
      });
    }

    if ((group === 'preschool' || group === 'child') && hasMyopia) {
        alerts.push({
          level: 'amber',
          title: '已出现近视度数，需结合专业检查复查',
          detail: `较负一眼的等效球镜为 ${fmtD(Math.min(seR,seL))}，需结合既往记录和眼轴检查判断变化。`,
          action: '按医生安排复查，日常增加户外活动、规律远眺。近视管理方案需结合完整检查选择。',
          ref: use(R.reserve),
        });
    }

    if (aniso >= 2.0) {
      alerts.push({
        level: 'red',
        title: `双眼等效球镜相差 ${aniso.toFixed(2)}D，先做专业复核`,
        blocksRecommendation: true,
        detail: '两眼镜片放大率不同，容易头晕、双眼融合困难；儿童可能发展为单眼抑制或弱视。',
        action: '请眼科医生结合双眼视力、散光和眼位确定矫正方案与随访安排。',
        ref: use(R.danger),
      });
    } else if (aniso >= 1.0) {
      alerts.push({
        level: 'amber',
        title: `双眼屈光参差 ${aniso.toFixed(2)}D`,
        detail: '两眼所需度数不同，应结合各眼视力与佩戴感受核对。',
        action: '配镜时确保双眼矫正视力平衡，复查时告知验光师这一情况。',
        ref: use(R.danger),
      });
    }

    if (isMinor && cylMax >= 1.5) {
      alerts.push({
        level: 'amber',
        title: `散光 ${cylMax.toFixed(2)}D 偏高`,
        detail: '需要连同视力记录和轴位核对，不能只按球镜选择配置。',
        action: '由专业人员确定散光矫正量，试戴时核对清晰度与镜架稳定性。',
        ref: use(R.danger),
      });
    }

    const vaMin = Math.min(...[R_.va, L_.va].filter((v) => v !== null && Number.isFinite(v)));
    const vaFloor = isMinor ? (age <= 5 ? 0.5 : 0.7) : 0.8;
    if (Number.isFinite(vaMin) && vaMin < vaFloor) {
      alerts.push({
        level: p.vaType === 'best' ? 'red' : 'amber',
        blocksRecommendation: p.vaType === 'best',
        title: `视力记录 ${vaMin}，请核对测量类型`,
        detail: '请区分裸眼、戴旧镜与最佳矫正视力，再结合年龄与检查记录比较。',
        action: p.vaType === 'best' ? '请先由专业人员评估这份最佳矫正视力记录，再确认配镜方案。' : '请区分裸眼、戴旧镜与最佳矫正视力；若戴镜仍模糊，先做专业检查。',
        ref: use(R.danger),
      });
    }

    if (Math.min(seR, seL) <= -6.0) {
      alerts.push({
        level: 'amber',
        title: '高度近视，需关注眼底',
        detail: `较负一眼等效球镜 ${fmtD(Math.min(seR, seL))}，建议结合眼底检查核对。`,
        action: '与眼科医生确认眼底检查和运动安排；若突然出现闪光、飞蚊明显增多或视野遮挡，及时就医。',
        ref: use(R.danger),
      });
    }

    if (group === 'preschool' && hasMyopia) {
      alerts.push({
        level: 'red',
        kind: 'early-myopia',
        title: '学龄前发现近视，需专科评估',
        blocksRecommendation: false,
        detail: '学龄前出现近视，应由儿童眼科结合完整检查明确情况。',
        action: '请儿童眼科确认处方与复查安排；本页可继续比较符合资料条件的搭配和价格。',
        ref: use(R.danger),
      });
    }

    /* 进展速度 */
    let progression = null;
    const months = n(p.lastExamMonths);
    if (isMinor && months > 0 && months < 3) trace.push({step:'历史数据适用范围',formula:'不足3个月不作年化推断',detail:`当前间隔 ${months} 个月，仅保留原始记录，建议交由专业人员比较`,output:'不计算年化变化',ref:use(R.child)});
    if (isMinor && hasMyopia && months >= 3 && (numberFilled(p.lastSphR) || numberFilled(p.lastSphL))) {
      const changes = [[p.right.original.sph, p.lastSphR], [p.left.original.sph, p.lastSphL]]
        .filter(([now, before]) => numberFilled(before) && before <= 0 && now <= 0).map(([now, before]) => before - now);
      progression = changes.length ? round2(Math.max(...changes) / (months / 12)) : null;
      if (progression !== null) {
      trace.push({
        step: '计算年化进展',
        formula: '同一眼（上次球镜 − 本次球镜）÷ 间隔年数',
        detail: `间隔 ${months} 个月，仅比较有有效历史的同一眼；缺少历史柱镜，球镜变化不能代替完整屈光进展`,
        output: `球镜年化变化参考 ${progression.toFixed(2)}D/年`,
        ref: use(R.child),
      });
      if (progression >= 1.0) {
        alerts.push({
          level: 'red',
          title: `球镜年化变化 ${progression.toFixed(2)}D，进展偏快`,
          blocksRecommendation: true,
          detail: '这是球镜记录的年化差值，缺少历史柱镜与眼轴，需核对测量条件。',
          action: '先由儿童眼科复核完整变化，再讨论近视管理方案。',
          ref: use(R.danger),
        });
      } else if (progression >= 0.5) {
        alerts.push({
          level: 'amber',
          title: `球镜年化变化 ${progression.toFixed(2)}D`,
          detail: '仅凭球镜变化不能决定离焦或其他治疗方案。',
          action: '复查时带上两次完整记录，讨论是否需要近视管理。',
          ref: use(R.child),
        });
      }
      }
    }

    /* ================= 2. 镜片折射率 ================= */
    let idxRow;
    let recIndex;
    let altIndex;
    let indexReason;
    if (isHyperopic && sphPosMax >= 2.0) {
      if (sphPosMax >= 4.0) { recIndex = 1.67; altIndex = 1.6; indexReason = `远视球镜 ${fmtD(sphPosMax)}，中心厚度随度数快速增加，1.67 可控制中心厚度`; }
      else { recIndex = 1.6; altIndex = 1.56; indexReason = `远视球镜 ${fmtD(sphPosMax)}，先比较 1.60 与 1.56 的实际厚度、材料及装配条件`; }
      idxRow = { label: '远视' };
    } else {
      idxRow = INDEX_TABLE.find((r) => maxAbs <= r.max);
      recIndex = idxRow.main;
      altIndex = idxRow.alt;
      indexReason = `较大绝对值等效球镜 ${fmtD(worseEyeSe)}，按本工具参考分档取 ${recIndex.toFixed(2)}；最终厚度需结合镜架与厂家设计确认`;
    }

    if (cylMax >= 2.0 && recIndex < 1.74) {
      const up = INDEX_UP[recIndex];
      indexReason += `；散光 ${cylMax.toFixed(2)}D 使边缘厚度分布不均，上调一档至 ${up.toFixed(2)}`;
      recIndex = up;
      if (altIndex < up) altIndex = up;
    }

    if (isMinor && maxAbs <= 4.0 && p.scenes && (p.scenes.includes('sport') || group !== 'teen')) {
      indexReason += '；儿童优先抗冲击材料，1.59 PC 在安全性与厚度之间更合适';
    }

    trace.push({
      step: '选择折射率',
      formula: '按等效球镜分档 → 散光加成 → 年龄与材料修正',
      detail: indexReason,
      output: `建议 ${recIndex.toFixed(2)}，备选 ${altIndex.toFixed(2)}`,
      ref: use(R.index),
    });

    /* ================= 3. 镜片设计 ================= */
    let design;
    let designLabel;
    const designReasons = [];
    const nearIssue = (p.symptoms || []).includes('near-fatigue') || (p.scenes || []).includes('reading');

    if (hasMyopia && p.prescribedDesign === 'defocus') {
      design = '离焦'; designLabel = '多点离焦（近视防控）';
      designReasons.push('按填写的专业离焦方案比较候选，不由网站根据球镜变化自动决定特殊镜片');
      designReasons.push('佩戴时间、瞳高与设计适用条件按专业处方和具体产品要求核对');
      use(R.child);
    } else {
      design = '单光'; designLabel = '常规单光';
      if (isMinor && progression === null) {
        designReasons.push('本次按常规单光比较，复查时结合历史度数和眼轴记录');
      } else {
        designReasons.push(isMinor ? '本次比较常规单光；近视管理按已获得的专业建议选择' : '本次比较常规单光设计');
      }
    }

    let surface = '球面';
    if (maxAbs >= 8.0 || cylMax >= 2.5) {
      surface = '双非球面';
      designReasons.push('度数或散光很高，双非球面可进一步减薄并扩大清晰视野');
    } else if (maxAbs >= 2.0) {
      surface = '非球面';
      designReasons.push(`度数已达 ${fmtD(worseEyeSe)}，非球面可减少边缘像差与变形`);
    }
    if (surface !== '球面') use(R.design);

    if (isMinor && p.prescribedDesign === 'defocus' && !hasMyopia) alerts.push({level:'amber',blocksRecommendation:true,title:'当前资料超出本工具的离焦初筛范围',detail:'请核对已填写的度数与专业建议是否一致。',action:'请向开具方案的专业人员核对后再选具体商品。',ref:use(R.child)});
    if ((p.symptoms || []).includes('near-fatigue')) alerts.push({level:'amber',title:'看近不适需单独核对',detail:'记录看近不适出现的时段和持续时间。',action:'请结合验光、双眼视功能与日常用眼情况专业评估。',ref:use(R.scenes)});
    if ((p.symptoms || []).includes('headache')) alerts.push({level:'amber',title:'戴镜头痛需复核',detail:'记录头痛出现的时段和戴镜状态。',action:'请复核度数、散光轴位、瞳距与镜架佩戴状态；持续不适时做专业检查。',ref:use(R.scenes)});
    if (p.metalAllergy) alerts.push({level:'amber',title:'核对接触部位材质',detail:'已填写戴金属镜架过敏史。',action:'优先试戴非金属框体，并核对铰链、鼻托等接触部位的材质。',ref:use(R.frameMat)});

    trace.push({
      step: '确定镜片设计',
      formula: '年龄分层 → 进展速度 → 场景 → 度数',
      detail: designReasons.join('；'),
      output: `${designLabel} · ${surface}`,
      ref: use(R.design),
    });

    /* This application accepts ages 3–17; ADD never routes to an adult progressive plan. */
    const addValue = null;
    const addEstimated = false;
    const progressiveSpec = null;

    /* ================= 4. 材料与镀膜 ================= */
    const lensMaterial = isMinor || (p.scenes || []).includes('sport') ? 'PC' : '树脂';
    if (lensMaterial === 'PC') use(R.material);

    const coating = ['加硬膜', '减反射膜'];
    const coatingNotes = [];
    if (n(p.budget) >= 500) coating.push('防水防油污膜');
    if ((p.scenes || []).includes('screen')) coatingNotes.push('屏幕场景不自动增加防蓝光配置；先留意休息、眨眼、距离与照明');
    if ((p.scenes || []).includes('outdoor')) coatingNotes.push('户外为主可比较变色功能，具体变色条件与车内表现按型号核对');
    use(R.coat);

    trace.push({
      step: '配置镀膜与材料',
      formula: '安全优先 → 预算 → 场景',
      detail: [`镜片材料 ${lensMaterial}（${isMinor ? '儿童抗冲击优先' : '常规使用'}）`, `镀膜 ${coating.join(' + ')}`].join('；'),
      output: coating.join(' + '),
      ref: use(R.material),
    });


  const comparisonOnly = false;
  const canCompare = !alerts.some(a=>a.blocksRecommendation && !a.allowsComparison);
  return {comparisonOnly,canCompare,trace,alerts,refs,use,age,group,isMinor,R_,L_,seR,seL,aniso,maxAbs,worseEyeSe,seWorst,maxPos,cylMax,hasMyopia,hasHyperopia,isHyperopic,sphPosMax,missingPrescription,vaMin,vaFloor,progression,months,idxRow,recIndex,altIndex,indexReason,design,designLabel,designReasons,nearIssue,surface,addValue,addEstimated,progressiveSpec,lensMaterial,coating,coatingNotes};
}
