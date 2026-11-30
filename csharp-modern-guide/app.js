/* 深入解析 C#（第4版）· 现代重编在线阅读版 —— 站点脚本（原创） */
"use strict";

/* ---------------- 章节清单 ---------------- */
const MANIFEST = [
  { id: "ch00", part: "导读",    title: "导读：换个姿势读懂这本书", desc: "原书为什么难懂、本指南如何重排、学习路线建议" },
  { id: "ch01", part: "导读",    title: "C# 演化全景图", desc: "1.0 → 14 的二十年时间线，每个版本解决什么问题" },

  { id: "ch02", part: "第一部分 · 类型系统", title: "类型系统基石", desc: "值类型/引用类型、栈与堆、装箱拆箱、相等性" },
  { id: "ch03", part: "第一部分 · 类型系统", title: "泛型：从 C# 2 到泛型数学", desc: "约束、协变逆变、default、INumber<T> 泛型数学" },
  { id: "ch04", part: "第一部分 · 类型系统", title: "可空性三部曲", desc: "Nullable<T> → ??/?. → 可空引用类型 → required" },
  { id: "ch05", part: "第一部分 · 类型系统", title: "元组、解构与 record", desc: "ValueTuple、with/init、record struct、集合表达式" },

  { id: "ch06", part: "第二部分 · 函数式根基", title: "委托进化史", desc: "命名方法 → 匿名方法 → lambda → 表达式树 → 现代 lambda" },
  { id: "ch07", part: "第二部分 · 函数式根基", title: "迭代器与延迟执行", desc: "yield 状态机、LINQ 延迟语义、IAsyncEnumerable" },
  { id: "ch08", part: "第二部分 · 函数式根基", title: "LINQ 深度解析", desc: "查询 vs 方法语法、IQueryable、异步 LINQ、取舍" },

  { id: "ch09", part: "第三部分 · 动态与异步", title: "dynamic 与 DLR", desc: "适用场景、性能代价、现代替代方案" },
  { id: "ch10", part: "第三部分 · 动态与异步", title: "async/await 实战", desc: "TAP、ValueTask、取消、超时、并发编排" },
  { id: "ch11", part: "第三部分 · 动态与异步", title: "async/await 编译器原理", desc: "状态机图解、SynchronizationContext、异步流" },

  { id: "ch12", part: "第四部分 · 语法革命", title: "C# 6/7 简化语法全家桶", desc: "表达式主体、内插字符串、out 变量、局部函数…" },
  { id: "ch13", part: "第四部分 · 语法革命", title: "模式匹配全解", desc: "is 模式 → switch 表达式 → 列表模式，以及取舍" },
  { id: "ch14", part: "第四部分 · 语法革命", title: "ref 家族与高性能写法", desc: "ref return → Span<T>/Memory<T> → params Collections" },

  { id: "ch15", part: "第五部分 · 程序形态与扩展", title: "程序的最小形态", desc: "顶级语句、目标类型 new、协变返回、文件范围命名空间、全局 using" },
  { id: "ch16", part: "第五部分 · 程序形态与扩展", title: "主构造函数与初始化契约", desc: "C# 12 主构造函数详解、required/init/field 联动、DI 模式与坑" },
  { id: "ch17", part: "第五部分 · 程序形态与扩展", title: "扩展机制进化", desc: "扩展方法 → 默认接口方法（C# 8）→ extension 成员（C# 14）" },
  { id: "ch18", part: "第六部分 · 编译期与低层", title: "源生成器时代的语言配合", desc: "反射的替代、partial 演化线、file 类型、泛型特性、官方生态" },
  { id: "ch19", part: "第六部分 · 编译期与低层", title: "低层与并发特性集", desc: "Lock、索引与范围、UTF-8 字符串、checked、静态 lambda 等精确工具" },
  { id: "ch20", part: "第七部分 · 实践与附录", title: "C# 8→14 全景索引", desc: "逐版地图：每个特性一句话 + 对应详解章节" },
  { id: "ch21", part: "第七部分 · 实践与附录", title: "现代 C# 写作风格指南", desc: "决策表、遗留代码迁移清单、常见反模式" },
  { id: "ch22", part: "第七部分 · 实践与附录", title: "附录：特性速查总表", desc: "C# 1→14 特性矩阵 + 原书章节对照索引" },
];

/* ---------------- C# 关键字 ---------------- */
const CSHARP_KEYWORDS = new Set(("abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double " +
  "else enum event explicit extern false finally fixed float for foreach get goto if implicit in init int interface internal is lock long namespace new " +
  "null object operator out override params partial private protected public readonly record ref return sbyte sealed set short sizeof stackalloc static " +
  "string struct switch this throw true try typeof uint ulong unsafe ushort using var virtual void volatile when where while yield nint nuint global " +
  "file required scoped dynamic nameof nameof value alias nameof").split(" "));

/* ---------------- C# 语法高亮（轻量自制） ---------------- */
function highlightCSharp(src) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const rest = src.slice(i);
    // 注释
    if (rest.startsWith("//")) {
      let end = src.indexOf("\n", i); if (end === -1) end = n;
      out += `<span class="tok-com">${esc(src.slice(i, end))}</span>`;
      i = end; continue;
    }
    if (rest.startsWith("/*")) {
      let end = src.indexOf("*/", i + 2); end = end === -1 ? n : end + 2;
      out += `<span class="tok-com">${esc(src.slice(i, end))}</span>`;
      i = end; continue;
    }
    // 预处理指令
    if (src[i] === "#" && (i === 0 || src[i-1] === "\n")) {
      let end = src.indexOf("\n", i); if (end === -1) end = n;
      out += `<span class="tok-com">${esc(src.slice(i, end))}</span>`;
      i = end; continue;
    }
    // 字符串：原始 """、逐字 @"、内插 $"、普通 "
    const rawStr = rest.match(/^"""[\s\S]*?"""|^[$@]{0,2}"(?:[^"\\\n]|\\[\s\S])*"?/);
    if (rawStr && rawStr[0].includes('"')) {
      out += `<span class="tok-str">${esc(rawStr[0])}</span>`;
      i += rawStr[0].length; continue;
    }
    // 字符
    const chr = rest.match(/^'(?:(?:\\[\s\S])|[^'\\])'?/);
    if (chr) {
      out += `<span class="tok-str">${esc(chr[0])}</span>`;
      i += chr[0].length; continue;
    }
    // 数字
    const num = rest.match(/^\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?[fFdDmMuUlL]*/);
    if (num) {
      out += `<span class="tok-num">${esc(num[0])}</span>`;
      i += num[0].length; continue;
    }
    // 标识符 / 关键字 / 类型
    const ident = rest.match(/^[A-Za-z_@][\w]*/);
    if (ident) {
      const word = ident[0];
      if (word.startsWith("@")) {
        out += `<span class="tok-kw">${esc(word)}</span>`;
      } else if (CSHARP_KEYWORDS.has(word)) {
        out += `<span class="tok-kw">${esc(word)}</span>`;
      } else if (/^[A-Z]/.test(word)) {
        out += `<span class="tok-type">${esc(word)}</span>`;
      } else {
        out += esc(word);
      }
      i += word.length; continue;
    }
    out += esc(src[i]);
    i++;
  }
  return out;
}

/* ---------------- 工具 ---------------- */
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/* 复制文本：优先 Clipboard API，降级 execCommand（兼容 file:// 等受限上下文） */
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const ok = document.execCommand("copy");
      ok ? resolve() : reject(new Error("copy failed"));
    } catch (err) {
      reject(err);
    } finally {
      ta.remove();
    }
  });
}

/* ---------------- 侧栏 ---------------- */
function buildSidebar() {
  const sb = document.getElementById("sidebar");
  if (!sb) return;
  const page = document.body.dataset.page;
  sb.innerHTML = "";
  const brand = el("div", "brand");
  brand.innerHTML = `<div class="t1">深入解析 C#</div>
    <div class="t2">现代重编版 <b>· C# 1.0 → 14</b> 在线阅读指南</div>`;
  sb.appendChild(brand);

  let lastPart = null;
  for (const ch of MANIFEST) {
    if (ch.part !== lastPart) {
      sb.appendChild(el("div", "nav-part", ch.part));
      lastPart = ch.part;
    }
    const a = el("a", "nav-link" + (ch.id === page ? " active" : ""), "");
    const num = ch.id.replace("ch", "");
    a.innerHTML = `<span class="no">${num.padStart(2, "0")}</span><span>${ch.title}</span>`;
    a.href = ch.id === "ch00" ? "index.html" : `${ch.id}.html`;
    sb.appendChild(a);
  }
}

/* ---------------- 顶栏 ---------------- */
function buildTopbar() {
  const page = document.body.dataset.page;
  const idx = MANIFEST.findIndex(c => c.id === page);
  let bar = document.getElementById("topbar");
  if (!bar) {
    // 章节页面可能未写顶栏节点：自动注入，避免搜索/主题切换失效
    bar = el("div", "", "");
    bar.id = "topbar";
    const main = document.querySelector("main");
    (main ? main.parentNode : document.body).insertBefore(bar, main || null);
  }

  const menuBtn = el("button", "icon-btn", "☰");
  menuBtn.id = "menu-btn";
  menuBtn.addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });
  bar.appendChild(menuBtn);

  const crumb = el("div", "", "");
  crumb.id = "crumb";
  if (idx >= 0) {
    crumb.textContent = `${MANIFEST[idx].part} · ${MANIFEST[idx].title}`;
  } else {
    crumb.textContent = "首页 · 学习路线";
  }
  bar.appendChild(crumb);

  const search = document.createElement("input");
  search.type = "search";
  search.id = "searchbox";
  search.placeholder = "搜索本指南…";
  search.autocomplete = "off";
  bar.appendChild(search);

  const results = el("div", "", "");
  results.id = "search-results";
  bar.appendChild(results);
  setupSearch(search, results);

  const themeBtn = el("button", "icon-btn", "🌓");
  themeBtn.title = "切换亮/暗主题";
  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = cur;
    localStorage.setItem("theme", cur);
  });
  bar.appendChild(themeBtn);
}

/* ---------------- 搜索 ---------------- */
let searchIndex = null;
function loadSearchIndex() {
  // 纯离线（file://）兼容：索引以 JS 全局变量形式提供，缺失时动态注入 <script> 加载
  if (searchIndex) return Promise.resolve(searchIndex);
  if (window.SEARCH_INDEX) { searchIndex = window.SEARCH_INDEX; return Promise.resolve(searchIndex); }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "search-index.js";
    s.onload = () => { searchIndex = window.SEARCH_INDEX || []; resolve(searchIndex); };
    s.onerror = () => reject(new Error("search index not found"));
    document.head.appendChild(s);
  });
}

function setupSearch(input, results) {
  let timer = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const q = input.value.trim();
      if (q.length < 2) { results.style.display = "none"; return; }
      const idx = await loadSearchIndex();
      const lower = q.toLowerCase();
      const hits = [];
      for (const entry of idx) {
        const text = entry.text;
        const pos = text.toLowerCase().indexOf(lower);
        if (pos >= 0) {
          const start = Math.max(0, pos - 40);
          const snippet = (start > 0 ? "…" : "") + text.slice(start, pos + 80) + "…";
          hits.push({ title: `${entry.no} · ${entry.title}`, snippet, file: entry.file, query: q });
          if (hits.length >= 12) break;
        }
      }
      results.innerHTML = "";
      if (hits.length === 0) {
        results.innerHTML = `<div class="none">没有找到「${q}」相关内容</div>`;
      } else {
        for (const h of hits) {
          const a = el("a", "hit", "");
          a.href = `${h.file}?q=${encodeURIComponent(h.query)}`;
          const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
          const sn = h.snippet.replace(re, m => `<mark>${m}</mark>`);
          a.innerHTML = `<div class="h-title">${h.title}</div><div class="h-snippet">${sn}</div>`;
          results.appendChild(a);
        }
      }
      results.style.display = "block";
    }, 220);
  });
  document.addEventListener("click", (e) => {
    if (!results.contains(e.target) && e.target !== input) results.style.display = "none";
  });
}

function highlightQueryOnLoad() {
  const q = new URLSearchParams(location.search).get("q");
  if (!q || q.length < 2) return;
  const walker = document.createTreeWalker(document.querySelector("article"), NodeFilter.SHOW_TEXT);
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  const nodes = [];
  while (walker.nextNode()) {
    if (re.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    re.lastIndex = 0;
  }
  for (const node of nodes) {
    const span = document.createElement("span");
    span.innerHTML = node.nodeValue.replace(re, m => `<mark style="background:rgba(251,191,36,.45);border-radius:2px">${m}</mark>`);
    node.parentNode.replaceChild(span, node);
  }
  const first = document.querySelector("mark");
  if (first) first.scrollIntoView({ block: "center" });
}

/* ---------------- 代码块：高亮 + 复制 ---------------- */
function enhanceCodeBlocks() {
  document.querySelectorAll(".codeblock").forEach(block => {
    const pre = block.querySelector("pre");
    const code = pre && pre.querySelector("code");
    if (code && !code.dataset.hl) {
      code.innerHTML = highlightCSharp(code.textContent);
      code.dataset.hl = "1";
    }
    const head = block.querySelector(".cb-head");
    if (head && !head.querySelector(".copy-btn")) {
      const btn = el("button", "copy-btn", "复制");
      btn.addEventListener("click", async () => {
        try {
          await copyText(code ? code.textContent : pre.textContent);
          btn.textContent = "已复制 ✓";
          btn.classList.add("ok");
          setTimeout(() => { btn.textContent = "复制"; btn.classList.remove("ok"); }, 1600);
        } catch {
          btn.textContent = "复制失败";
        }
      });
      head.appendChild(btn);
    }
  });
  // 未包 .codeblock 的裸 pre>code
  document.querySelectorAll("pre > code:not([data-hl])").forEach(code => {
    code.innerHTML = highlightCSharp(code.textContent);
    code.dataset.hl = "1";
  });
}

/* ---------------- 阅读进度 ---------------- */
function setupProgress() {
  const prog = document.getElementById("progress");
  if (!prog) return;
  const bar = prog.querySelector(".bar");
  const onScroll = () => {
    const doc = document.documentElement;
    const total = doc.scrollHeight - doc.clientHeight;
    const p = total > 0 ? (doc.scrollTop / total) * 100 : 0;
    bar.style.width = p + "%";
  };
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---------------- 上一页 / 下一页 ---------------- */
function buildPager() {
  const page = document.body.dataset.page;
  const idx = MANIFEST.findIndex(c => c.id === page);
  if (idx === -1) return;
  const container = document.querySelector("article");
  if (!container) return;
  const pager = el("div", "pager");
  const prev = MANIFEST[idx - 1];
  const next = MANIFEST[idx + 1];
  if (prev) {
    const a = el("a", "", "");
    a.href = prev.id === "ch00" ? "index.html" : `${prev.id}.html`;
    a.innerHTML = `<span class="dir">← 上一章</span><span class="ttl">${prev.title}</span>`;
    pager.appendChild(a);
  }
  if (next) {
    const a = el("a", "next", "");
    a.href = `${next.id}.html`;
    a.innerHTML = `<span class="dir">下一章 →</span><span class="ttl">${next.title}</span>`;
    pager.appendChild(a);
  }
  container.appendChild(pager);
}

/* ---------------- 章节自测 ---------------- */
function buildQuiz() {
  const page = document.body.dataset.page;
  const questions = (window.QUIZ || {})[page];
  const article = document.querySelector("article");
  if (!questions || !questions.length || !article) return;

  const section = el("section", "quiz");
  section.id = "quiz";
  section.appendChild(el("h2", "", "🧪 本章自测"));
  section.appendChild(el("p", "muted", "先自己作答再看解析：选择题点选即判分，简答题点「显示答案」对照自评。做完可点「重做本节」清空重来。"));

  const scoreText = el("span", "", "");
  const resetBtn = el("button", "q-reset", "重做本节");
  const scoreBar = el("div", "quiz-score", "");
  scoreBar.appendChild(scoreText);
  scoreBar.appendChild(resetBtn);
  section.appendChild(scoreBar);

  const storageKey = "quiz-" + page;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storageKey) || "{}"); } catch { saved = {}; }

  let totalChoice = 0;
  for (const q of questions) if (q.type === "choice") totalChoice++;

  const recalc = () => {
    let answered = 0, correct = 0;
    questions.forEach((qq, k) => {
      const v = saved[k];
      if (v === undefined || v === null) return;
      answered++;
      if (qq.type === "choice" && v === qq.answer) correct++;
    });
    scoreText.innerHTML = `已答 <b>${answered}</b> / ${questions.length} · 选择题答对 <b>${correct}</b> / ${totalChoice}`;
  };

  const persist = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch { /* 忽略隐私模式 */ }
  };

  questions.forEach((q, qi) => {
    const card = el("div", "quiz-q");
    card.appendChild(el("div", "q-title", `<span class="q-no">${qi + 1}</span>${q.q}`));

    if (q.type === "choice") {
      const opts = el("div", "q-options");
      const chosen = typeof saved[qi] === "number" ? saved[qi] : null;
      q.options.forEach((opt, oi) => {
        const btn = el("button", "q-opt", `<span class="q-tag">${"ABCD"[oi] || "?"}</span><span>${opt}</span>`);
        if (chosen !== null) {
          btn.disabled = true;
          if (oi === q.answer) btn.classList.add("correct");
          if (oi === chosen && chosen !== q.answer) btn.classList.add("wrong");
        } else {
          btn.addEventListener("click", () => {
            saved[qi] = oi;
            persist();
            opts.querySelectorAll(".q-opt").forEach(b => { b.disabled = true; });
            const buttons = [...opts.querySelectorAll(".q-opt")];
            buttons[q.answer].classList.add("correct");
            if (oi !== q.answer) btn.classList.add("wrong");
            ex.classList.add("show");
            recalc();
          });
        }
        opts.appendChild(btn);
      });
      card.appendChild(opts);
      const ex = el("div", "q-explain", `<b>解析</b> ${q.explain}`);
      if (chosen !== null) ex.classList.add("show");
      card.appendChild(ex);
    } else {
      const shown = saved[qi] === "shown";
      const btn = el("button", "q-reveal-btn", shown ? "收起答案" : "显示答案");
      const ans = el("div", "q-answer", `<b>参考答案</b> ${q.answer}`);
      if (shown) ans.classList.add("show");
      btn.addEventListener("click", () => {
        const nowShown = ans.classList.toggle("show");
        btn.textContent = nowShown ? "收起答案" : "显示答案";
        if (nowShown) saved[qi] = "shown"; else delete saved[qi];
        persist();
        recalc();
      });
      card.appendChild(btn);
      card.appendChild(ans);
    }
    section.appendChild(card);
  });

  recalc();
  resetBtn.addEventListener("click", () => {
    try { localStorage.removeItem(storageKey); } catch { /* 忽略 */ }
    section.remove();
    buildQuiz();
  });
  article.appendChild(section);
}

/* ---------------- 启动 ---------------- */
document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem("theme");
  if (saved) document.documentElement.dataset.theme = saved;
  else if (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) {
    document.documentElement.dataset.theme = "dark";
  }
  buildSidebar();
  buildTopbar();
  buildQuiz();
  buildPager();
  enhanceCodeBlocks();
  setupProgress();
  highlightQueryOnLoad();
});
