/**
 * 知识库检索（BM25）
 * ------------------------------------------------------------
 * 中文按「二元词 + 单字」切分，英文/数字按词切分。
 * 标题词权重加倍：命中标题通常比命中正文更能说明主题相关。
 * 检索结果附带出处，用于在界面上标注依据。
 */
(function (global) {
  'use strict';

  const K1 = 1.2;
  const B = 0.75;

  function tokenize(text) {
    const out = [];
    const lower = String(text || '').toLowerCase();

    const latin = lower.match(/[a-z0-9]+(?:\.[0-9]+)?/g);
    if (latin) out.push(...latin);

    const cjkRuns = lower.match(/[\u4e00-\u9fa5]+/g);
    if (cjkRuns) {
      for (const run of cjkRuns) {
        for (let i = 0; i < run.length; i++) {
          if (run.length === 1) { out.push(run[i]); continue; }
          if (i < run.length - 1) out.push(run.slice(i, i + 2));
          if (run.length <= 3) out.push(run[i]);
        }
      }
    }
    return out;
  }

  function build(chunks) {
    const docs = chunks.map((c) => {
      const bodyTokens = tokenize(c.text);
      const titleTokens = tokenize(c.title + ' ' + c.heading);
      const tf = Object.create(null);
      for (const t of bodyTokens) tf[t] = (tf[t] || 0) + 1;
      for (const t of titleTokens) tf[t] = (tf[t] || 0) + 2;
      let len = 0;
      for (const k in tf) len += tf[k];
      return { chunk: c, tf, len, tokens: new Set(Object.keys(tf)) };
    });

    const df = Object.create(null);
    for (const d of docs) for (const t of d.tokens) df[t] = (df[t] || 0) + 1;

    const N = docs.length;
    const avgLen = docs.reduce((s, d) => s + d.len, 0) / Math.max(N, 1);

    return { docs, df, N, avgLen };
  }

  function search(index, query, topK = 4) {
    const qTokens = Array.from(new Set(tokenize(query)));
    if (!qTokens.length) return [];

    const scored = index.docs.map((d) => {
      let score = 0;
      let hit = 0;
      for (const t of qTokens) {
        const f = d.tf[t];
        if (!f) continue;
        hit += 1;
        const df = index.df[t] || 0;
        const idf = Math.log(1 + (index.N - df + 0.5) / (df + 0.5));
        score += idf * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.len) / index.avgLen)));
      }
      // 覆盖率加成：命中的查询词越多，主题越相关
      const coverage = hit / qTokens.length;
      return { ...d.chunk, score: score * (0.6 + 0.8 * coverage), coverage, hits: hit };
    });

    return scored
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .filter((x) => x.score > 0.6);
  }

  /* 把规则引擎的出处（文档 + 章节）解析成具体片段，附在结果里 */
  function resolveRefs(allChunks, refIds) {
    const out = [];
    for (const id of refIds) {
      const [doc, heading] = id.split('#');
      const hit = allChunks.find((c) => c.docId === doc && c.heading === heading);
      if (hit) out.push(hit);
    }
    return out;
  }

  /* 问题和商品分别检索，避免长型号挤掉问题真正需要的知识。 */
  function retrieve(index, question, { products = [], refIds = [], chunks = [], limit = 6 } = {}) {
    const q = String(question || '镜片选择').slice(0, 1200);
    const direct = search(index, q, 3);
    const boundary = /机器|电脑验光|直接.*配镜/.test(q) ? '电脑验光单不能直接拿去配镜'
      : /治好|治愈|恢复|逆转|停止增长/.test(q) ? '近视 延缓与治愈'
      : /来源|哪里来|依据|价格.*计算/.test(q) ? '价格口径与核验 官方价 门店报价 推算' : '';
    const productQuery = products.slice(0, 3).map(x => x.displayName || x.name).join(' ');
    const lists = [direct, boundary ? search(index, boundary, 1) : [], productQuery ? search(index, productQuery, 1) : [], resolveRefs(chunks, refIds)];
    const seen = new Set(), result = [];
    for (const list of lists) for (const chunk of list) {
      const id = chunk.id || chunk.docId + '#' + chunk.heading;
      if (!seen.has(id)) { seen.add(id); result.push(chunk); }
      if (result.length >= limit) return result;
    }
    return result;
  }

  global.KB = { build, search, resolveRefs, tokenize, retrieve };
})(window);
