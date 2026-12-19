export const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const round2 = (v) => Math.round(v * 100) / 100;
export const fmtD = (v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
export const numberFilled = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

// Tool admission policy: a confirmation checkbox cannot waive this requirement.
export const needsFirstPairExamination = (p) => p.firstPair === true && p.dilated !== 'yes';
export const firstPairExaminationIssue = () => ({id:'dilateField',message:'首次配镜尚未确认散瞳验光：未散瞳或不清楚时，本工具暂不生成个性化搭配。请先到儿童眼科评估，按医生安排完成检查，再核对散瞳情况及用于配镜的最终验光数据。'});

export function parseNumber(v) {
    if (v == null || String(v).trim() === '') return null;
    const s = String(v).trim().replace(/[−－]/g, '-');
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) && Number.isFinite(Number(s)) ? Number(s) : NaN;
  }

  /* A zero prescription is data; an empty or malformed prescription is not. */
export function validate(p) {
    const errors = [];
    const check = (v, id, label, min, max, required = false, integer = false) => {
      const x = parseNumber(v);
      if (x === null) { if (required) errors.push({ id, message: `请填写${label}` }); return; }
      if (!Number.isFinite(x) || x < min || x > max || (integer && !Number.isInteger(x))) {
        errors.push({ id, message: `${label}需为${min}至${max}${integer ? '的整数' : '之间的有效数字'}` });
      }
    };
    check(p.age, 'age', '年龄', 3, 17, true, true);
    if (Number(p.age) >= 3 && Number(p.age) < 18 && typeof p.firstPair !== 'boolean') errors.push({id:'firstPairLabel',message:'请选择是否首次配镜'});
    check(p.pd, 'pd', '瞳距（mm）', 40, 80);
    check(p.pdRight, 'pdRight', '右眼远用瞳距（mm）', 15, 45);
    check(p.pdLeft, 'pdLeft', '左眼远用瞳距（mm）', 15, 45);
    if(!numberFilled(p.pd)&&numberFilled(p.pdRight)&&numberFilled(p.pdLeft))check(Number(p.pdRight)+Number(p.pdLeft),'pd','左右远用瞳距之和（mm）',40,80);
    check(p.frameA, 'frameA', '目标镜架镜圈宽（mm）', 20, 80);
    check(p.frameDBL, 'frameDBL', '目标镜架鼻梁距（mm）', 5, 35);
    check(p.oldFrameA,'oldFrameA','旧镜镜圈宽（mm）',20,80);
    check(p.oldFrameDBL,'oldFrameDBL','旧镜鼻梁距（mm）',5,35);
    check(p.oldTemple,'oldTemple','旧镜镜腿长（mm）',80,180);
    if(numberFilled(p.oldFrameA)!==numberFilled(p.oldFrameDBL))errors.push({id:numberFilled(p.oldFrameA)?'oldFrameDBL':'oldFrameA',message:'旧镜镜圈宽和鼻梁距请一起填写，不清楚可留空'});
    if (numberFilled(p.pdRight) !== numberFilled(p.pdLeft)) errors.push({id:numberFilled(p.pdRight)?'pdLeft':'pdRight',message:'单眼瞳距请左右一起填写；不清楚可留空'});
    if (numberFilled(p.pdRight) && numberFilled(p.pdLeft) && numberFilled(p.pd) && Math.abs(Number(p.pdRight)+Number(p.pdLeft)-Number(p.pd))>.5) errors.push({id:'pd',message:'总瞳距与左右单眼瞳距之和不一致，请核对是否为同一次远用测量'});
    if (numberFilled(p.frameA) !== numberFilled(p.frameDBL)) errors.push({id:numberFilled(p.frameA)?'frameDBL':'frameA',message:'目标镜架的镜圈宽与鼻梁距请一起填写；不清楚可留空'});
    check(p.budget, 'budget', '整副预算（元）', 100, 20000, true);
    check(p.add, 'add', '下加光 ADD', 0.5, 3.5);
    for (const [eye, key, label] of [[p.left || {}, 'l', '左眼'], [p.right || {}, 'r', '右眼']]) {
      check(eye.sph, key + 'Sph', label + '球镜', -40, 40, true);
      check(eye.cyl, key + 'Cyl', label + '柱镜', -15, 15);
      check(eye.axis, key + 'Axis', label + '轴位', 0, 180, Math.abs(parseNumber(eye.cyl) || 0) > 0, true);
      check(eye.va, key + 'Va', label + '小数视力', 0, 2);
    }
    check(p.lastExamMonths, 'lastMonths', '验光间隔（月）', 1, 60, false, true);
    check(p.lastSphR, 'lastSphR', '上次右眼球镜', -40, 40);
    check(p.lastSphL, 'lastSphL', '上次左眼球镜', -40, 40);
    if ((numberFilled(p.lastSphR) || numberFilled(p.lastSphL)) && !numberFilled(p.lastExamMonths)) {
      errors.push({ id: 'lastMonths', message: '填写历史度数时，请补充距上次验光月数' });
    }
    if (numberFilled(p.lastExamMonths) && !numberFilled(p.lastSphR) && !numberFilled(p.lastSphL)) errors.push({id:'lastSphL',message:'请至少补充一眼历史球镜，或清空验光间隔'});
    return errors;
  }

export function normalizeEye(eye) {
    const raw = { sph: parseNumber(eye.sph), cyl: parseNumber(eye.cyl), axis: parseNumber(eye.axis), va: parseNumber(eye.va) };
    const out = { ...raw, sph: raw.sph, cyl: raw.cyl ?? 0, axis: raw.axis ?? 0, original: raw };
    if (out.cyl > 0) {
      out.sph = round2(out.sph + out.cyl);
      out.cyl = -out.cyl;
      out.axis = (out.axis + 90) % 180 || 180;
    } else if (out.cyl && out.axis === 0) out.axis = 180;
    return out;
  }

export function normalize(p) {
    return { ...p, age: parseNumber(p.age), budget: parseNumber(p.budget), pd: parseNumber(p.pd) ?? (numberFilled(p.pdRight)&&numberFilled(p.pdLeft)?round2(Number(p.pdRight)+Number(p.pdLeft)):null),
      pdRight:parseNumber(p.pdRight),pdLeft:parseNumber(p.pdLeft),frameA:parseNumber(p.frameA),frameDBL:parseNumber(p.frameDBL),
      framePref: ['light','style','texture','cheap'].includes(p.framePref) ? p.framePref : null,
      add: parseNumber(p.add), lastExamMonths: parseNumber(p.lastExamMonths),
      lastSphR: parseNumber(p.lastSphR), lastSphL: parseNumber(p.lastSphL),
      ageBand:ageBand(Number(p.age)),
      faceShape:['round','angular','oval'].includes(p.faceShape)?p.faceShape:'unknown',
      faceWidth:['narrow','standard','wide'].includes(p.faceWidth)?p.faceWidth:'unknown',
      appearancePriority:['low','balanced','high'].includes(p.appearancePriority)?p.appearancePriority:'balanced',
      oldFrameA:parseNumber(p.oldFrameA),oldFrameDBL:parseNumber(p.oldFrameDBL),oldTemple:parseNumber(p.oldTemple),
      scenes:[...new Set(p.scenes||[])], symptoms:[...new Set(p.symptoms||[])],
      right: normalizeEye(p.right), left: normalizeEye(p.left) };
  }

export function ageBand(age) {return age<6?'3–5':age<9?'6–8':age<13?'9–12':age<16?'13–15':'16–17';}

// Confirmation is bound to the original examination fields, never to budget or styling.
export function prescriptionRevision(p) {
  return JSON.stringify([p.age,p.right,p.left,p.pd,p.pdRight,p.pdLeft,p.vaType,p.recordType,p.add],(_,v)=>v===undefined?null:v);
}

export function se(eye) {
    return round2(n(eye.sph) + n(eye.cyl) / 2);
  }

export function ageGroup(age) {
    if (age < 6) return 'preschool';
    if (age < 13) return 'child';
    if (age < 18) return 'teen';
    if (age < 40) return 'adult';
    return 'presbyopia';
  }

export const INDEX_TABLE = [
    { max: 2.0, main: 1.5, alt: 1.56, label: '低度' },
    { max: 4.0, main: 1.56, alt: 1.6, label: '轻中度' },
    { max: 6.0, main: 1.6, alt: 1.67, label: '中度' },
    { max: 9.0, main: 1.67, alt: 1.74, label: '高度' },
    { max: Infinity, main: 1.74, alt: 1.74, label: '超高度' },
  ];
export const INDEX_UP = { 1.5: 1.56, 1.56: 1.6, 1.59: 1.6, 1.6: 1.67, 1.67: 1.74, 1.74: 1.74 };
