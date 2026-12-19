/* Generated from src/model. Do not edit. */
(() => {
  // src/model/ocr.mjs
  function validatePrescription(r) {
    if (!r || typeof r !== "object") throw new Error("\u8BC6\u522B\u7ED3\u679C\u7ED3\u6784\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u624B\u52A8\u586B\u5199\u6216\u91CD\u8BD5");
    if (r.ok === false) throw new Error("\u8FD9\u5F20\u56FE\u91CC\u6CA1\u6709\u8BFB\u51FA\u9A8C\u5149\u6570\u636E\uFF0C\u8BF7\u6362\u4E00\u5F20\u66F4\u6E05\u6670\u7684\u9A8C\u5149\u5355\uFF0C\u6216\u624B\u52A8\u586B\u5199");
    const range = (v, min, max, integer = false) => v === null || v === void 0 || typeof v === "number" && Number.isFinite(v) && v >= min && v <= max && (!integer || Number.isInteger(v));
    const eyes = [r.right, r.left];
    const readable = eyes.some((eye) => eye && typeof eye === "object" && ["sph", "cyl", "axis", "va"].some((k) => typeof eye[k] === "number" && Number.isFinite(eye[k])));
    if (!readable) {
      throw new Error(r.isPrescription === false ? "\u8FD9\u5F20\u56FE\u4E0D\u50CF\u662F\u9A8C\u5149\u5355\uFF0C\u8BF7\u6362\u4E00\u5F20\u9A8C\u5149\u5355\u7167\u7247\uFF0C\u6216\u624B\u52A8\u586B\u5199" : "\u6CA1\u8BFB\u51FA\u6E05\u6670\u7684\u9A8C\u5149\u6570\u636E\uFF0C\u8BF7\u6362\u4E00\u5F20\u66F4\u6E05\u6670\u7684\u7167\u7247\uFF0C\u6216\u624B\u52A8\u586B\u5199");
    }
    for (const eye of eyes) {
      if (!eye || typeof eye !== "object" || !range(eye.sph, -40, 40) || !range(eye.cyl, -15, 15) || !range(eye.axis, 0, 180, true) || !range(eye.va, 0, 2)) throw new Error("\u8BC6\u522B\u5B57\u6BB5\u8D85\u51FA\u652F\u6301\u8303\u56F4\uFF0C\u8BF7\u6838\u5BF9\u539F\u56FE\u5E76\u624B\u52A8\u586B\u5199");
    }
    if (r.right.sph == null && r.left.sph == null) throw new Error("\u672A\u8BC6\u522B\u51FA\u7403\u955C\u5EA6\u6570\uFF0C\u8BF7\u6838\u5BF9\u539F\u56FE\u540E\u624B\u52A8\u586B\u5199");
    if (![r.pd, r.pdRight, r.pdLeft].every((v, i) => range(v, i ? 15 : 40, i ? 45 : 80))) throw new Error("\u8BC6\u522B\u7684\u77B3\u8DDD\u5F02\u5E38\uFF0C\u8BF7\u624B\u52A8\u6838\u5BF9");
    if (!range(r.age, 3, 17, true)) throw new Error("\u672C\u5DE5\u5177\u4EC5\u652F\u63013\u81F317\u5C81\u513F\u7AE5\u9752\u5C11\u5E74\uFF0C\u8BF7\u6838\u5BF9\u56FE\u7247\u4E2D\u7684\u5E74\u9F84");
    if (r.pdRight != null && r.pdLeft != null && !range(r.pdRight + r.pdLeft, 40, 80)) throw new Error("\u5355\u773C\u77B3\u8DDD\u5408\u8BA1\u5F02\u5E38\uFF0C\u8BF7\u624B\u52A8\u6838\u5BF9");
    if (r.note != null && typeof r.note !== "string") throw new Error("\u8BC6\u522B\u8BF4\u660E\u683C\u5F0F\u5F02\u5E38");
    return { ...r, uncertain: Array.isArray(r.uncertain) ? r.uncertain.filter((x) => typeof x === "string").slice(0, 12) : [] };
  }

  // src/model/adapter.mjs
  function createModelAdapter(global) {
    let cloud = null;
    async function initCloud() {
      if (cloud) return cloud;
      const cfg = global.APP_CONFIG.cloud;
      if (!cfg?.endpoint || !cfg?.publishableKey) {
        const err = new Error("\u5F00\u6E90\u7248\u672A\u914D\u7F6E\u6A21\u578B\u670D\u52A1\uFF0C\u8BF7\u624B\u52A8\u586B\u5199\u6216\u67E5\u770B\u672C\u5730\u8BF4\u660E\u3002");
        err.sdkUnavailable = true;
        throw err;
      }
      let sdk = global.WorkBuddyCloud;
      if (!sdk) {
        try {
          sdk = await global.loadCloudSdk();
        } catch (err) {
          err.sdkUnavailable = true;
          throw err;
        }
      }
      if (!sdk) {
        const err = new Error("\u65B9\u6848\u89E3\u8BFB\u670D\u52A1\u6682\u672A\u5C31\u7EEA");
        err.sdkUnavailable = true;
        throw err;
      }
      cloud = sdk.createWorkBuddyCloud({
        endpoint: cfg.endpoint,
        oauthRelayBaseUrl: cfg.oauthRelayBaseUrl,
        publishableKey: cfg.publishableKey
      });
      return cloud;
    }
    function modelId() {
      return global.APP_CONFIG.model;
    }
    function friendlyError(err) {
      if (err && err.sdkUnavailable) return "\u65B9\u6848\u89E3\u8BFB\u6682\u672A\u5C31\u7EEA\uFF0C\u914D\u955C\u65B9\u6848\u4ECD\u53EF\u67E5\u770B\u3002";
      const code = err && err.error && err.error.code || err && err.code || "";
      const raw = err && err.error && err.error.message || err && err.message || "\u672A\u77E5\u9519\u8BEF";
      if (String(code).startsWith("quota_")) {
        return "\u65B9\u6848\u89E3\u8BFB\u6682\u65F6\u7E41\u5FD9\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
      }
      if (String(code).startsWith("auth_")) return "\u65B9\u6848\u89E3\u8BFB\u6682\u65F6\u65E0\u6CD5\u8FDE\u63A5\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
      if (String(code).startsWith("gateway_") || String(code).startsWith("model_")) return "\u65B9\u6848\u89E3\u8BFB\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u70B9\u91CD\u8BD5\u3002";
      if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return "\u7F51\u7EDC\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002";
      return /AI|模型|规则引擎|system|API|token|key|quota|gateway|backend/i.test(raw) || !/[\u4e00-\u9fff]/.test(raw) ? "\u670D\u52A1\u6682\u672A\u5B8C\u6210\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" : String(raw).slice(0, 150);
    }
    async function* streamCloud(messages, opts = {}, model) {
      const c = await initCloud();
      const iterable = await c.llm.chat.completions.create({
        model: model || modelId(),
        messages,
        stream: true,
        temperature: opts.temperature ?? 0.6,
        signal: opts.signal
      });
      for await (const chunk of iterable) {
        if (chunk.error) {
          const e = new Error("\u89E3\u91CA\u670D\u52A1\u8FD4\u56DE\u9519\u8BEF\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
          e.code = chunk.error.code || "gateway_error";
          throw e;
        }
        if (["length", "content_filter"].includes(chunk.choices?.[0]?.finish_reason)) {
          const e = new Error("\u65B9\u6848\u89E3\u8BFB\u5C1A\u672A\u5B8C\u6574\u8FD4\u56DE\uFF0C\u8BF7\u91CD\u8BD5\u6216\u7F29\u77ED\u95EE\u9898");
          e.code = "output_incomplete";
          throw e;
        }
        const delta = chunk.choices?.[0]?.delta;
        if (delta?.content) yield delta.content;
      }
    }
    function modelChain() {
      const cfg = global.APP_CONFIG || {};
      const list = [{ model: cfg.model, label: cfg.modelLabel || cfg.model }];
      (cfg.fallbackModels || []).forEach((f) => {
        if (f && f.model && !list.some((x) => x.model === f.model)) list.push(f);
      });
      return list;
    }
    let activeModel = null;
    async function* stream(messages, opts = {}) {
      if (!messages.length || messages[0].role !== "system") {
        throw new Error("\u5185\u90E8\u9519\u8BEF\uFF1A\u8BF7\u6C42\u7F3A\u5C11 system \u63D0\u793A\u8BCD\u3002");
      }
      const chain = modelChain();
      let lastErr = null;
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (opts.signal?.aborted) controller.abort();
      opts.signal?.addEventListener("abort", abort, { once: true });
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 6e4);
      function guarded(promise) {
        return new Promise((resolve, reject) => {
          const cancel = () => {
            const e = new Error(opts.signal?.aborted ? "\u8BF7\u6C42\u5DF2\u53D6\u6D88" : "\u65B9\u6848\u89E3\u8BFB\u54CD\u5E94\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5");
            e.code = opts.signal?.aborted ? "cancelled" : "timeout";
            reject(e);
          };
          if (controller.signal.aborted) {
            cancel();
            return;
          }
          controller.signal.addEventListener("abort", cancel, { once: true });
          Promise.resolve(promise).then(resolve, reject).finally(() => controller.signal.removeEventListener("abort", cancel));
        });
      }
      const maxChars = opts.maxChars ?? 2400;
      try {
        for (let i = 0; i < chain.length; i++) {
          const item = chain[i];
          let started = false, buffer = "", chars = 0;
          let it;
          try {
            it = streamCloud(messages, { ...opts, signal: controller.signal }, item.model);
            while (true) {
              const next = await guarded(it.next());
              if (next.done) {
                if (!started) throw new Error("\u65B9\u6848\u89E3\u8BFB\u6682\u672A\u8FD4\u56DE\u5185\u5BB9\uFF0C\u8BF7\u91CD\u8BD5");
                yield buffer;
                return;
              }
              if (!next.value) continue;
              started = true;
              activeModel = item;
              chars += String(next.value).length;
              if (chars > maxChars) {
                const e = new Error("\u89E3\u91CA\u8D85\u8FC7\u957F\u5EA6\u9650\u5236\uFF0C\u8BF7\u7F29\u5C0F\u95EE\u9898\u540E\u91CD\u8BD5");
                e.code = "output_limit";
                throw e;
              }
              buffer += next.value;
            }
          } catch (err) {
            lastErr = err;
            if (it) Promise.resolve(it.return()).catch(() => {
            });
            if (controller.signal.aborted) throw err;
          }
        }
        if (lastErr && chain.length > 1) lastErr.triedModels = chain.length;
        throw lastErr || new Error("\u65B9\u6848\u89E3\u8BFB\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002");
      } finally {
        clearTimeout(timer);
        controller.abort();
        opts.signal?.removeEventListener("abort", abort);
      }
    }
    async function complete(messages, opts = {}) {
      let text = "";
      for await (const piece of stream(messages, opts)) text += piece;
      return text;
    }
    const VISION_PROMPT = `\u4F60\u662F\u9A8C\u5149\u5355\u8BC6\u522B\u5668\u3002\u8BF7\u4ECE\u56FE\u7247\u4E2D\u63D0\u53D6\u9A8C\u5149\u6570\u636E\uFF0C\u53EA\u8F93\u51FA JSON\uFF0C\u4E0D\u8981\u8F93\u51FA\u4EFB\u4F55\u89E3\u91CA\u6587\u5B57\u3002

JSON \u7ED3\u6784\uFF1A
{
  "ok": \u662F\u5426\u6210\u529F\u8BFB\u51FA\u56FE\u7247\u5E76\u63D0\u53D6\u5230\u5C48\u5149\u6570\u636E\uFF08true \u6216 false\uFF09,
  "isPrescription": \u56FE\u7247\u662F\u5426\u5C5E\u4E8E\u9A8C\u5149\u7C7B\u5355\u636E\uFF08true \u6216 false\uFF09,
  "right": { "sph": \u6570\u503C\u6216null, "cyl": \u6570\u503C\u6216null, "axis": \u6570\u503C\u6216null, "va": \u6570\u503C\u6216null },
  "left":  { "sph": \u6570\u503C\u6216null, "cyl": \u6570\u503C\u6216null, "axis": \u6570\u503C\u6216null, "va": \u6570\u503C\u6216null },
  "pd": \u6570\u503C\u6216null,
  "pdRight": \u6570\u503C\u6216null,
  "pdLeft": \u6570\u503C\u6216null,
  "age": \u6570\u503C\u6216null,
  "recordType": "machine / prescription / unknown",
  "examDate": "\u65E5\u671F\u5B57\u7B26\u4E32\u6216null",
  "uncertain": ["\u4E0D\u786E\u5B9A\u7684\u5B57\u6BB5\u540D\uFF0C\u7528\u4E2D\u6587"],
  "note": "\u4E00\u53E5\u8BDD\u8BF4\u660E\u8BC6\u522B\u60C5\u51B5"
}

\u63D0\u53D6\u89C4\u5219\uFF1A
- \u5355\u636E\u7C7B\u578B\u5224\u5B9A\uFF1A\u7535\u8111\u9A8C\u5149\u5355\uFF08\u542B REF.DATA \u5C48\u5149\u6D4B\u91CF\u533A\uFF09\u3001\u773C\u955C\u5E97\u6253\u5370\u5C0F\u7968\u3001\u533B\u9662\u9A8C\u5149\u6216\u773C\u538B\u62A5\u544A\u5355\u3001\u624B\u5199\u914D\u955C\u5904\u65B9\uFF0C\u90FD\u5C5E\u4E8E\u9A8C\u5149\u7C7B\u5355\u636E\uFF0CisPrescription \u4E00\u5F8B\u586B true\u3002\u53EA\u6709\u4E0E\u5C48\u5149\u68C0\u67E5\u65E0\u5173\u7684\u56FE\u7247\uFF08\u4EBA\u7269\u3001\u98CE\u666F\u3001\u5546\u54C1\u3001\u4EF7\u76EE\u8868\uFF09\u624D\u586B false\u3002
- isPrescription \u53EA\u63CF\u8FF0\u5355\u636E\u7C7B\u578B\uFF0C\u4E0D\u662F\u8D28\u91CF\u95E8\u69DB\u3002\u4E0D\u8981\u56E0\u4E3A\u300C\u8FD9\u4E0D\u662F\u6700\u7EC8\u914D\u955C\u5904\u65B9\u300D\u300C\u8FD8\u8981\u4E13\u4E1A\u590D\u6838\u300D\u300C\u53EA\u662F\u673A\u5668\u8BFB\u6570\u300D\u800C\u586B false\uFF1B\u673A\u5668\u9A8C\u5149\u5355\u540C\u6837\u8981\u6B63\u5E38\u63D0\u53D6\u6570\u636E\u5E76\u4EE4 isPrescription \u4E3A true\u3002
- \u5148\u533A\u5206\u7535\u8111\u9A8C\u5149\u7684 REF.DATA\uFF08\u5C48\u5149\u6D4B\u91CF\uFF09\u533A\u57DF\u4E0E KRT.DATA / KER / KRT\uFF08\u89D2\u819C\u66F2\u7387\uFF09\u533A\u57DF\u3002\u53EA\u4ECE\u5C48\u5149\u6D4B\u91CF\u533A\u63D0\u53D6\u7403\u955C\u3001\u67F1\u955C\u548C\u8F74\u4F4D\uFF0C\u89D2\u819C\u66F2\u7387\u3001\u89D2\u819C\u6563\u5149\u6216\u66F2\u7387\u534A\u5F84\u4E0D\u80FD\u5F53\u4F5C\u914D\u955C\u7403\u955C\u6216\u67F1\u955C\u3002
- \u7535\u8111\u9A8C\u5149\u5355\u6BCF\u53EA\u773C\u6709\u591A\u6B21\u8BFB\u6570\u65F6\uFF0C\u53D6 REF.DATA \u4E2D\u8BE5\u773C\u660E\u786E\u6807\u51FA\u7684\u6700\u540E\u4E00\u7EC4\u6216\u52A0\u7C97\u7684\u6700\u7EC8\u8BB0\u5F55\uFF0C\u4F18\u5148\u91C7\u7528\u6709\u6700\u7EC8\u6807\u8BB0\u7684\u8BB0\u5F55\u3002\u4E0D\u8981\u81EA\u884C\u628A\u91CD\u590D\u8BFB\u6570\u6C42\u5E73\u5747\uFF0C\u4E5F\u4E0D\u8981\u628A\u524D\u6B21\u8BFB\u6570\u4E0E\u6700\u7EC8\u8BB0\u5F55\u6DF7\u5728\u4E00\u8D77\uFF1B\u65E0\u6CD5\u786E\u5B9A\u6700\u7EC8\u8BB0\u5F55\u65F6\u586B null\uFF0C\u5E76\u5728 uncertain \u8BF4\u660E\u3002
- \u7403\u955C S/SPH\uFF1A\u8D1F\u503C\u4E3A\u8FD1\u89C6\uFF0C\u6B63\u503C\u4E3A\u8FDC\u89C6\uFF0C\u4FDD\u7559\u4E24\u4F4D\u5C0F\u6570\uFF08\u4F8B\u5982 -2.50\uFF09\u3002
- S.E / SE \u662F\u7B49\u6548\u7403\u955C\uFF0C\u4E0D\u80FD\u4EE3\u66FF\u539F\u59CB S/SPH \u7403\u955C\uFF1B\u539F\u59CB\u7403\u955C\u4E0D\u6E05\u695A\u5C31\u586B null\uFF0C\u4E0D\u4ECE S.E \u53CD\u63A8\u3002
- \u67F1\u955C C/CYL\uFF1A\u901A\u5E38\u4E3A\u8D1F\u503C\uFF0C\u4FDD\u7559\u4E24\u4F4D\u5C0F\u6570\u3002
- \u8F74\u4F4D A/AXIS\uFF1A0 \u81F3 180 \u7684\u6574\u6570\uFF0C\u6CA1\u6709\u6563\u5149\u65F6\u4E3A null\u3002
- \u89C6\u529B VA\uFF1A\u5982 1.0\u30010.8\u30014.9\uFF0C\u4E94\u5206\u8BB0\u5F55\u6CD5\u8BF7\u6362\u7B97\u4E3A\u5C0F\u6570\u8BB0\u5F55\uFF084.9 \u7EA6\u7B49\u4E8E 0.8\uFF0C5.0 \u7EA6\u7B49\u4E8E 1.0\uFF09\u5E76\u5728 uncertain \u4E2D\u6CE8\u660E\u5DF2\u6362\u7B97\u3002
- \u6CA1\u6709\u660E\u786E\u89C6\u529B\u8BB0\u5F55\u65F6\uFF0Cright.va \u548C left.va \u5FC5\u987B\u586B null\uFF0C\u4E0D\u80FD\u6839\u636E\u7403\u955C\u3001\u67F1\u955C\u3001\u673A\u5668\u5355\u6216\u5E38\u8BC6\u731C\u4E3A 1.0\u3002
- \u77B3\u8DDD PD\uFF1A\u5355\u4F4D\u6BEB\u7C73\u3002\u82E5\u7ED9\u7684\u662F\u5355\u773C\u77B3\u8DDD\uFF0C\u5206\u522B\u586B\u5165 pdRight/pdLeft\u3002
- \u300C+\u300D\u300C-\u300D\u7B26\u53F7\u5FC5\u987B\u51C6\u786E\u8BC6\u522B\uFF0C\u770B\u4E0D\u6E05\u5C31\u586B null \u5E76\u5199\u5165 uncertain\u3002
- \u624B\u5199\u4F53\u6216\u6A21\u7CCA\u4E0D\u6E05\u7684\u6570\u503C\u4E00\u5F8B\u586B null\uFF0C\u4E0D\u8981\u731C\u6D4B\u3002
- \u56FE\u7247\u65E0\u6CD5\u8FA8\u8BA4\u6216\u5B8C\u5168\u6CA1\u6709\u5C48\u5149\u6570\u636E\u65F6\uFF0Cok \u586B false\uFF1B\u56FE\u7247\u4E0D\u5C5E\u4E8E\u9A8C\u5149\u7C7B\u5355\u636E\u65F6\uFF0CisPrescription \u586B false\u3002\u4E24\u8005\u5404\u81EA\u72EC\u7ACB\u5224\u65AD\uFF0C\u4E0D\u8981\u56E0\u4E3A\u5176\u4E2D\u4E00\u4E2A\u4E3A false \u5C31\u8BA9\u53E6\u4E00\u4E2A\u4E5F\u4E3A false\u3002
- note \u53EA\u5199\u5355\u636E\u7C7B\u578B\u4E0E\u8BC6\u522B\u533A\u57DF\uFF0C\u4F8B\u5982\u201C\u7535\u8111\u9A8C\u5149\u8BB0\u5F55\uFF0C\u5DF2\u8BFB\u53D6REF.DATA\u5C48\u5149\u6D4B\u91CF\u533A\u201D\u3002\u4E0D\u6DFB\u52A0\u514D\u8D23\u58F0\u660E\u3001\u914D\u955C\u8D44\u683C\u5224\u65AD\u6216\u201C\u4E0D\u80FD\u66FF\u4EE3\u6700\u7EC8\u5904\u65B9\u201D\u7B49\u5C3E\u53E5\u3002\u5355\u636E\u7C7B\u578B\u4E0D\u6E05\u695A\u65F6\u5199\u201C\u9A8C\u5149\u8BB0\u5F55\u201D\uFF0C\u5177\u4F53\u770B\u4E0D\u6E05\u7684\u5B57\u6BB5\u653E\u8FDBuncertain\u3002
- \u4E0D\u8981\u8F93\u51FA Markdown \u4EE3\u7801\u5757\uFF0C\u4E0D\u8981\u8F93\u51FA JSON \u4EE5\u5916\u7684\u4EFB\u4F55\u5B57\u7B26\u3002`;
    async function extractPrescription(dataUrl, opts = {}) {
      const msgs = [
        { role: "system", content: "\u4F60\u662F\u4E25\u8C28\u7684\u9A8C\u5149\u5355\u7ED3\u6784\u5316\u8BC6\u522B\u5668\uFF0C\u53EA\u8F93\u51FA\u5408\u6CD5 JSON\u3002\u770B\u4E0D\u6E05\u7684\u6570\u503C\u5FC5\u987B\u586B null\uFF0C\u4E25\u7981\u731C\u6D4B\u3002" },
        {
          role: "user",
          content: [
            { type: "text", text: VISION_PROMPT },
            { type: "image_url", image_url: { url: dataUrl } }
          ]
        }
      ];
      const text = await complete(msgs, { ...opts, temperature: 0, maxChars: 12e3 });
      const cleaned = text.replace(/```json/gi, "").replace(/```/g, "").trim();
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start < 0 || end < 0) throw new Error("\u672A\u80FD\u4ECE\u56FE\u7247\u4E2D\u8BFB\u51FA\u9A8C\u5149\u6570\u636E\uFF0C\u8BF7\u6362\u4E00\u5F20\u66F4\u6E05\u6670\u7684\u7167\u7247\uFF0C\u6216\u6539\u7528\u624B\u52A8\u586B\u5199\u3002");
      return validatePrescription(JSON.parse(cleaned.slice(start, end + 1)));
    }
    return { stream, complete, extractPrescription, validatePrescription, friendlyError, modelLabel: () => activeModel?.label || global.APP_CONFIG.modelLabel || global.APP_CONFIG.model };
  }

  // src/model-browser.mjs
  window.LLM = createModelAdapter(window);
})();
