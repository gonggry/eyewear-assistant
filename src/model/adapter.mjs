import {validatePrescription} from './ocr.mjs';
export function createModelAdapter(global){
  let cloud = null;

  async function initCloud() {
    if (cloud) return cloud;
    const cfg = global.APP_CONFIG.cloud;
    if (!cfg?.endpoint || !cfg?.publishableKey) {
      const err = new Error('开源版未配置模型服务，请手动填写或查看本地说明。');
      err.sdkUnavailable = true;
      throw err;
    }
    let sdk = global.WorkBuddyCloud;
    if (!sdk) {
      try { sdk = await global.loadCloudSdk(); }
      catch (err) { err.sdkUnavailable = true; throw err; }
    }
    if (!sdk) { const err = new Error('方案解读服务暂未就绪'); err.sdkUnavailable = true; throw err; }
    cloud = sdk.createWorkBuddyCloud({
      endpoint: cfg.endpoint,
      oauthRelayBaseUrl: cfg.oauthRelayBaseUrl,
      publishableKey: cfg.publishableKey,
    });
    return cloud;
  }

  function modelId() {
    return global.APP_CONFIG.model;
  }

  function friendlyError(err) {
    if (err && err.sdkUnavailable) return '方案解读暂未就绪，配镜方案仍可查看。';
    const code = (err && err.error && err.error.code) || (err && err.code) || '';
    const raw = (err && err.error && err.error.message) || (err && err.message) || '未知错误';
    /* 已自动换过模型仍失败时说清楚，避免用户误以为只是某一个模型的问题 */
    if (String(code).startsWith('quota_')) {
      return '方案解读暂时繁忙，请稍后重试。';
    }
    if (String(code).startsWith('auth_')) return '方案解读暂时无法连接，请稍后重试。';
    if (String(code).startsWith('gateway_') || String(code).startsWith('model_')) return '方案解读暂时不可用，请点重试。';
    if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return '网络请求失败，请检查网络后重试。';
    return /AI|模型|规则引擎|system|API|token|key|quota|gateway|backend/i.test(raw) || !/[\u4e00-\u9fff]/.test(raw) ? '服务暂未完成，请稍后重试。' : String(raw).slice(0, 150);
  }

  /* 内置通道（支持识图），按指定模型发起流式请求 */
  async function* streamCloud(messages, opts = {}, model) {
    const c = await initCloud();
    const iterable = await c.llm.chat.completions.create({
      model: model || modelId(),
      messages,
      stream: true,
      temperature: opts.temperature ?? 0.6,
      signal: opts.signal,
    });
    for await (const chunk of iterable) {
      if (chunk.error) { const e = new Error('解释服务返回错误，请稍后重试'); e.code = chunk.error.code || 'gateway_error'; throw e; }
      if (['length','content_filter'].includes(chunk.choices?.[0]?.finish_reason)) { const e = new Error('方案解读尚未完整返回，请重试或缩短问题'); e.code = 'output_incomplete'; throw e; }
      const delta = chunk.choices?.[0]?.delta;
      if (delta?.content) yield delta.content;
    }
  }

  /* 依次尝试的模型：首选 + config 中的降级列表，去重 */
  function modelChain() {
    const cfg = global.APP_CONFIG || {};
    const list = [{ model: cfg.model, label: cfg.modelLabel || cfg.model }];
    (cfg.fallbackModels || []).forEach((f) => {
      if (f && f.model && !list.some((x) => x.model === f.model)) list.push(f);
    });
    return list;
  }

  /* 记录本次实际生效的模型，供界面显示 */
  let activeModel = null;

  async function* stream(messages, opts = {}) {
    if (!messages.length || messages[0].role !== 'system') {
      throw new Error('内部错误：请求缺少 system 提示词。');
    }

    // Each model attempt owns a private buffer; only a complete answer is committed.
    const chain = modelChain();
    let lastErr = null;
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (opts.signal?.aborted) controller.abort();
    opts.signal?.addEventListener('abort', abort, { once: true });
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60000);
    function guarded(promise) {
      return new Promise((resolve, reject) => {
        const cancel = () => { const e = new Error(opts.signal?.aborted ? '请求已取消' : '方案解读响应超时，请重试'); e.code = opts.signal?.aborted ? 'cancelled' : 'timeout'; reject(e); };
        if (controller.signal.aborted) { cancel(); return; }
        controller.signal.addEventListener('abort', cancel, {once:true});
        Promise.resolve(promise).then(resolve, reject).finally(() => controller.signal.removeEventListener('abort', cancel));
      });
    }

    const maxChars = opts.maxChars ?? 2400;
    try { for (let i = 0; i < chain.length; i++) {
      const item = chain[i];
      let started = false,buffer='',chars=0;
      let it;
      try {
        it = streamCloud(messages, { ...opts, signal: controller.signal }, item.model);
        while (true) {
          const next = await guarded(it.next());
          if (next.done) {
            if (!started) throw new Error('方案解读暂未返回内容，请重试');
            yield buffer; return;
          }
          if (!next.value) continue;
          started = true;
          activeModel = item;
          chars += String(next.value).length;
          if (chars > maxChars) { const e = new Error('解释超过长度限制，请缩小问题后重试'); e.code = 'output_limit'; throw e; }
          buffer+=next.value;
        }
      } catch (err) {
        lastErr = err;
        if (it) Promise.resolve(it.return()).catch(() => {});
        if (controller.signal.aborted) throw err;
      }
    }
    if (lastErr && chain.length > 1) lastErr.triedModels = chain.length;
    throw lastErr || new Error('方案解读暂时不可用，请稍后重试。');
    } finally {
      clearTimeout(timer);
      controller.abort();
      opts.signal?.removeEventListener('abort', abort);
    }
  }

  async function complete(messages, opts = {}) {
    let text = '';
    for await (const piece of stream(messages, opts)) text += piece;
    return text;
  }

  const VISION_PROMPT = `你是验光单识别器。请从图片中提取验光数据，只输出 JSON，不要输出任何解释文字。

JSON 结构：
{
  "ok": 是否成功读出图片并提取到屈光数据（true 或 false）,
  "isPrescription": 图片是否属于验光类单据（true 或 false）,
  "right": { "sph": 数值或null, "cyl": 数值或null, "axis": 数值或null, "va": 数值或null },
  "left":  { "sph": 数值或null, "cyl": 数值或null, "axis": 数值或null, "va": 数值或null },
  "pd": 数值或null,
  "pdRight": 数值或null,
  "pdLeft": 数值或null,
  "age": 数值或null,
  "recordType": "machine / prescription / unknown",
  "examDate": "日期字符串或null",
  "uncertain": ["不确定的字段名，用中文"],
  "note": "一句话说明识别情况"
}

提取规则：
- 单据类型判定：电脑验光单（含 REF.DATA 屈光测量区）、眼镜店打印小票、医院验光或眼压报告单、手写配镜处方，都属于验光类单据，isPrescription 一律填 true。只有与屈光检查无关的图片（人物、风景、商品、价目表）才填 false。
- isPrescription 只描述单据类型，不是质量门槛。不要因为「这不是最终配镜处方」「还要专业复核」「只是机器读数」而填 false；机器验光单同样要正常提取数据并令 isPrescription 为 true。
- 先区分电脑验光的 REF.DATA（屈光测量）区域与 KRT.DATA / KER / KRT（角膜曲率）区域。只从屈光测量区提取球镜、柱镜和轴位，角膜曲率、角膜散光或曲率半径不能当作配镜球镜或柱镜。
- 电脑验光单每只眼有多次读数时，取 REF.DATA 中该眼明确标出的最后一组或加粗的最终记录，优先采用有最终标记的记录。不要自行把重复读数求平均，也不要把前次读数与最终记录混在一起；无法确定最终记录时填 null，并在 uncertain 说明。
- 球镜 S/SPH：负值为近视，正值为远视，保留两位小数（例如 -2.50）。
- S.E / SE 是等效球镜，不能代替原始 S/SPH 球镜；原始球镜不清楚就填 null，不从 S.E 反推。
- 柱镜 C/CYL：通常为负值，保留两位小数。
- 轴位 A/AXIS：0 至 180 的整数，没有散光时为 null。
- 视力 VA：如 1.0、0.8、4.9，五分记录法请换算为小数记录（4.9 约等于 0.8，5.0 约等于 1.0）并在 uncertain 中注明已换算。
- 没有明确视力记录时，right.va 和 left.va 必须填 null，不能根据球镜、柱镜、机器单或常识猜为 1.0。
- 瞳距 PD：单位毫米。若给的是单眼瞳距，分别填入 pdRight/pdLeft。
- 「+」「-」符号必须准确识别，看不清就填 null 并写入 uncertain。
- 手写体或模糊不清的数值一律填 null，不要猜测。
- 图片无法辨认或完全没有屈光数据时，ok 填 false；图片不属于验光类单据时，isPrescription 填 false。两者各自独立判断，不要因为其中一个为 false 就让另一个也为 false。
- note 只写单据类型与识别区域，例如“电脑验光记录，已读取REF.DATA屈光测量区”。不添加免责声明、配镜资格判断或“不能替代最终处方”等尾句。单据类型不清楚时写“验光记录”，具体看不清的字段放进uncertain。
- 不要输出 Markdown 代码块，不要输出 JSON 以外的任何字符。`;

  async function extractPrescription(dataUrl, opts = {}) {
    const msgs = [
      { role: 'system', content: '你是严谨的验光单结构化识别器，只输出合法 JSON。看不清的数值必须填 null，严禁猜测。' },
      {
        role: 'user',
        content: [
          { type: 'text', text: VISION_PROMPT },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ];
    const text = await complete(msgs, { ...opts, temperature: 0, maxChars: 12000 });
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end < 0) throw new Error('未能从图片中读出验光数据，请换一张更清晰的照片，或改用手动填写。');
    return validatePrescription(JSON.parse(cleaned.slice(start, end + 1)));
  }


return {stream,complete,extractPrescription,validatePrescription,friendlyError,modelLabel:()=>activeModel?.label||global.APP_CONFIG.modelLabel||global.APP_CONFIG.model};
}
