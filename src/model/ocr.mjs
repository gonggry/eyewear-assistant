export function validatePrescription(r) {
    if (!r || typeof r !== 'object') throw new Error('识别结果结构不完整，请手动填写或重试');
    if (r.ok === false) throw new Error('这张图里没有读出验光数据，请换一张更清晰的验光单，或手动填写');
    const range = (v, min, max, integer = false) => v === null || v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!integer || Number.isInteger(v)));
    const eyes = [r.right, r.left];
    /* isPrescription 不作为放行门槛，只用来区分「不是验光单」与「图不清楚」两种失败：
       模型曾把电脑验光单 REF.DATA 判为非最终处方而返回 false，数值全对却被整体拒绝。 */
    const readable = eyes.some((eye) => eye && typeof eye === 'object'
      && ['sph','cyl','axis','va'].some((k) => typeof eye[k] === 'number' && Number.isFinite(eye[k])));
    if (!readable) {
      throw new Error(r.isPrescription === false
        ? '这张图不像是验光单，请换一张验光单照片，或手动填写'
        : '没读出清晰的验光数据，请换一张更清晰的照片，或手动填写');
    }
    for (const eye of eyes) {
      if (!eye || typeof eye !== 'object' || !range(eye.sph,-40,40) || !range(eye.cyl,-15,15) || !range(eye.axis,0,180,true) || !range(eye.va,0,2)) throw new Error('识别字段超出支持范围，请核对原图并手动填写');
    }
    if (r.right.sph == null && r.left.sph == null) throw new Error('未识别出球镜度数，请核对原图后手动填写');
    if (![r.pd,r.pdRight,r.pdLeft].every((v,i) => range(v,i ? 15 : 40,i ? 45 : 80))) throw new Error('识别的瞳距异常，请手动核对');
    if (!range(r.age,3,17,true)) throw new Error('本工具仅支持3至17岁儿童青少年，请核对图片中的年龄');
    if (r.pdRight != null && r.pdLeft != null && !range(r.pdRight+r.pdLeft,40,80)) throw new Error('单眼瞳距合计异常，请手动核对');
    if (r.note != null && typeof r.note !== 'string') throw new Error('识别说明格式异常');
    return { ...r, uncertain: Array.isArray(r.uncertain) ? r.uncertain.filter((x) => typeof x === 'string').slice(0,12) : [] };
  }
