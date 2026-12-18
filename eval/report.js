import { KnowledgeBase } from "../src/knowledge.js";
import { createBaseline } from "./baseline.js";
import { documents, queries, validationQueries, paraphrases } from "./course-cases.js";

const baseline = createBaseline(documents);
const knowledge = new KnowledgeBase(documents);
const escape = value => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const link = query => `<a href="?q=${encodeURIComponent(query)}#compare">${escape(query)}</a>`;
const percent = value => (value * 100).toFixed(1) + "%";

function metrics(name, split) {
  const versions = split.hybrid
    ? [["BM25", split.bm25], ["向量", split.vector], ["混合", split.hybrid]]
    : [["旧版", split.baseline], ["BM25", split.current]];
  const current = versions.at(-1)[1];
  const row = (label, key, format = percent) => {
    const best = Math.max(...versions.map(([, scores]) => scores[key]));
    const cells = versions.map(([, scores]) =>
      `<td class="${scores[key] === best ? "up" : ""}">${format(scores[key])}</td>`);
    return `<tr><th scope="row">${label}</th>${cells.join("")}</tr>`;
  };
  return `<section><h2>${name} · ${current.positives + current.negatives} 题</h2>
    <table><thead><tr><th>指标</th>${versions.map(([label]) => `<th>${label}</th>`).join("")}</tr></thead><tbody>
    ${row("首条文档命中", "hitAt1")}${row("首条包含依据", "evidenceAt1")}
    ${row("前三条召回", "recallAt3")}${row("MRR@3", "mrrAt3", n => n.toFixed(4))}
    ${row("无关题返回空结果", "rejectionRate")}</tbody></table>
    <small>有答案 ${current.positives} 题 · 无答案 ${current.negatives} 题</small></section>`;
}

function excerpts(label, hits) {
  return `<section><h2>${label}</h2>${hits.map((hit, i) =>
    `<article><strong>${i + 1}. ${escape(hit.title)}</strong>
    ${Number.isInteger(hit.chunkIndex) ? `<small> · 片段 ${hit.chunkIndex + 1}</small>` : ""}
    ${Number.isFinite(hit.cosine) ? `<small> · 余弦 ${hit.cosine.toFixed(3)}</small>` : ""}
    <p>${escape(hit.snippet)}</p></article>`).join("") || "<p>未匹配到资料</p>"}</section>`;
}

export function renderReport({ retrieval, passed, total }, input, comparison) {
  const query = input || "LRU 用什么数据结构实现";
  const sample = [...queries, ...validationQueries, ...paraphrases].find(item => item.query === query);
  const expected = sample && Object.values(sample.evidence).join("、");
  const sets = comparison
    ? [["改述题", retrieval.challenge], ["历史验证集", retrieval.validation], ["开发集", retrieval.development]]
    : [["验证集", retrieval.validation], ["开发集", retrieval.development]];
  const failures = sets.flatMap(([, set]) => (set.hybrid ?? set.current).failures);
  const examples = comparison
    ? ["什么结构适合检查成对的括号", "队列中最早加入的那个要从哪一端拿走", "手机应用缓存如何清理"]
    : ["LRU 用什么数据结构实现", "如何更新显卡驱动", "BFS 无权图最短路径"];
  const results = comparison
    ? [["BM25 关键词", comparison.bm25], ["BGE 向量", comparison.vector], ["混合检索", comparison.hybrid]]
    : [["旧版 · 整篇匹配", baseline(query)], ["BM25 · 分段检索", knowledge.search(query, { limit: 3 })]];
  const grid = comparison ? "triple" : "pair";
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>LearnLoop · 检索评测</title>
  <style>
    *{box-sizing:border-box}body{margin:0;background:#f4f7f7;color:#19363a;font:16px/1.6 "Microsoft YaHei",sans-serif}
    main{max-width:66rem;margin:auto;padding:2rem 1rem 4rem;overflow-wrap:anywhere}
    header,form{display:flex;align-items:center;justify-content:space-between;gap:.7rem}
    header{border-bottom:1px solid #c9d8d7;padding-bottom:1rem;color:#175a54}
    a,.up{color:#12685a}a{text-underline-offset:.2em}.down{color:#a54322}
    h1{font-size:1.8rem;margin:1.3rem 0 .3rem}h2{font-size:1.1rem;margin:0 0 .5rem}
    p{margin:.4rem 0}small,p{color:#4d6865}
    .pair,.triple{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin:1rem 0}
    .triple{grid-template-columns:repeat(3,minmax(0,1fr))}.triple section{padding:.85rem}
    .triple table{font-size:.85rem}.triple th:first-child{width:33%}.up{font-weight:650}
    summary{cursor:pointer;color:#175a54}details{margin-top:1rem}
    section{padding:1.2rem;background:white;border:1px solid #d1dddd;border-radius:.85rem}
    table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin-bottom:.6rem}
    th,td{padding:.35rem 0;text-align:right;border-bottom:1px solid #e2eceb}
    th:first-child{text-align:left}tbody th{font-weight:400}
    input,button{font:inherit;border-radius:.5rem;padding:.6rem .8rem;border:1px solid #9dbdb7}
    input{flex:1;min-width:0}button{background:#175a54;color:white;cursor:pointer}
    article{border-top:1px solid #e2eceb;padding-top:.6rem}#compare{margin-top:1.5rem;scroll-margin:1rem}
    @media(max-width:980px){.triple{grid-template-columns:1fr}}
    @media(max-width:720px){.pair{grid-template-columns:1fr}section{padding:.8rem}main{padding:.9rem}}
  </style><main>
  <header><strong>LearnLoop · 离线评测</strong><a href="/chat">体验辅导对话 →</a></header>
  <h1>课程检索效果</h1>
  <p>${retrieval.documents} 份自建讲义 · 教学场景通过 ${passed}/${total} · 演示会话仅在本次服务运行期间保留</p>
  <div class="${grid}">${sets.map(([name, split]) => metrics(name, split)).join("")}</div>
  <p>${comparison ? "改述题未参与调参，另两组用于回归测试。纯向量最低余弦为 0.60，混合检索对仅一个片段反复出现的词放宽门槛。" : "两组题使用相同讲义，验证题未参与 BM25 调参。"}绿色表示该行最高值。</p>
  <details><summary>${comparison ? "混合检索" : "BM25"}未通过 ${failures.length} 题，点击查看</summary>
  ${failures.map(f => `<p>${link(f.query)} · ${escape(f.issue)}</p>`).join("")}</details>
  <h2 id="compare">对比同一问题的检索结果</h2>
  <form action="/evaluation#compare"><input name="q" aria-label="检索问题" value="${escape(query)}" required><button>检索对比</button></form>
  <p>试一试　${examples.map(link).join(" · ")}</p>
  ${sample ? `<p><strong>标注依据</strong>　${escape(expected || "应返回空结果")}</p>` : ""}
  <div class="${grid}">${results.map(([name, hits]) => excerpts(name, hits)).join("")}</div>
  </main></html>`;
}
