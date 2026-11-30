/* ============================================================
 * Kratos 教程 HTML 版 · 构建脚本
 * 读取 ../[NN-*.md] → 转换为交互式单文件 HTML（图片 base64 内嵌）
 * 用法: node build.js
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const hljs = require('highlight.js');

const ROOT = path.resolve(__dirname, '..');

/* ---------------- 章节清单 ---------------- */
const FILES = [
  ['00', 'README.md', '目录 · 导览'],
  ['01', '01-认识Kratos.md', '认识 Kratos'],
  ['02', '02-快速开始.md', '快速开始'],
  ['03', '03-工程结构与分层.md', '工程结构与分层'],
  ['04', '04-API定义与Protobuf.md', 'API 定义与 Protobuf'],
  ['05', '05-核心架构与生命周期.md', '核心架构与生命周期'],
  ['06', '06-传输层HTTP与gRPC.md', '传输层 HTTP 与 gRPC'],
  ['07', '07-中间件.md', '中间件'],
  ['08', '08-配置管理.md', '配置管理'],
  ['09', '09-依赖注入Wire.md', '依赖注入 Wire'],
  ['10', '10-注册发现与负载均衡.md', '注册发现与负载均衡'],
  ['11', '11-数据访问层.md', '数据访问层'],
  ['12', '12-错误处理.md', '错误处理'],
  ['13', '13-可观测性.md', '可观测性'],
  ['14', '14-认证鉴权.md', '认证鉴权'],
  ['15', '15-测试.md', '测试'],
  ['16', '16-部署与DevOps.md', '部署与 DevOps'],
  ['17', '17-工程取舍与框架对比.md', '工程取舍与框架对比'],
  ['18', '18-最佳实践与避坑指南.md', '最佳实践与避坑'],
  ['19', '19-实战用户中心.md', '实战：用户中心']
];

/* ---------------- 图表标题（与 assets/NN-K.png 对应） ---------------- */
const FIGS = {
  '00': ['学习路线图（决策树）'],
  '01': ['Kratos 框架全景图（核心 / contrib / 基础设施）', 'v1→v2→v3 版本演进时间线'],
  '02': ['两种创建项目路径的选择'],
  '03': ['分层依赖方向图', '错误与正确的依赖方向对比', '数据流：DTO → DO → PO'],
  '04': ['Code-First vs API-First', '代码生成流水线', 'API 演进兼容性决策树'],
  '05': ['App.Run 启动时序', 'App.Stop 优雅停机时序', '生成绑定的请求处理链'],
  '06': ['JSON 编解码协商（json vs protojson）', 'HTTP 请求处理完整时序', '双协议选择决策'],
  '07': ['中间件洋葱模型与执行顺序'],
  '08': ['多配置源覆盖优先级', '环境变量占位符解析链', '生产引导流程'],
  '09': ['Wire 三要素关系', 'wire_gen.go 生成与提交流程', '四种生成错误诊断', 'Wire 与组件协作总览'],
  '10': ['服务注册与发现全景', 'Selector 负载均衡工作方式'],
  '11': ['data 层职责与错误映射'],
  '12': ['裸 error vs Kratos 错误模型', '错误分层传播与协议转换'],
  '13': ['可观测性三支柱与关联纽带', '生产接入组装模板'],
  '14': ['JWT 认证全景时序（登录 + 受保护请求）'],
  '15': ['分层测试金字塔'],
  '16': ['CI → 构建 → 镜像 → K8s 部署全景', 'K8s 滚动更新与优雅停机时序'],
  '17': ['Protobuf-First 适用性决策', '框架选型决策树'],
  '18': ['避坑地图（六类 15 坑思维导图）'],
  '19': ['用户中心请求流转总图', '登录→带 Token 访问完整时序', '实战十二步全流程']
};

/* ---------------- 交互组件（注入到指定图表之后） ---------------- */
function componentJourney() {
  return `
<div class="widget" id="w-journey">
  <div class="widget-head">
    <span class="widget-tag">交互演示</span>
    <h3>🚌 一次请求的分层旅程</h3>
    <p class="wdesc">点击播放，跟随数据包穿越 Kratos 的每一层——去程是“请求”，回程是“响应”。注意 biz 层与 data 层的职责边界。</p>
  </div>
  <div class="widget-body">
    <div class="jr-stage" id="jr-stage">
      <div class="jr-node" data-i="0"><b>客户端</b><i>HTTP / gRPC</i></div>
      <div class="jr-link"></div>
      <div class="jr-node" data-i="1"><b>生成绑定</b><i>DTO · operation</i></div>
      <div class="jr-link"></div>
      <div class="jr-node" data-i="2"><b>service</b><i>DTO ↔ DO</i></div>
      <div class="jr-link"></div>
      <div class="jr-node" data-i="3"><b>biz</b><i>用例 · 核心</i></div>
      <div class="jr-link"></div>
      <div class="jr-node" data-i="4"><b>data</b><i>仓储 · PO</i></div>
      <div class="jr-link"></div>
      <div class="jr-node store" data-i="5"><b>MySQL</b><i>持久化</i></div>
      <div class="jr-dot" id="jr-dot"></div>
    </div>
    <div class="wstep" id="jr-step"></div>
    <div class="wlog" id="jr-log"></div>
  </div>
  <div class="widget-ctrl">
    <button class="btn" id="jr-play" type="button">▶ 播放</button>
    <button class="btn ghost" id="jr-stepbtn" type="button">⏭ 单步</button>
    <button class="btn ghost" id="jr-reset" type="button">↺ 重置</button>
  </div>
</div>`;
}

function componentPipeline() {
  return `
<div class="widget css-anim" id="w-pipeline">
  <div class="widget-head">
    <span class="widget-tag">自动演示</span>
    <h3>🏭 代码生成流水线（自动循环）</h3>
    <p class="wdesc">一份 proto 源文件，经 <code style="background:none;border:none;padding:0;color:var(--brand2)">make api</code> 同时产出四类生成物——悬停卡片可暂停动画。</p>
  </div>
  <div class="widget-body pl-wrap">
    <div class="pl-line"></div>
    <div class="pl-dot"></div>
    <div class="pl-track">
      <div class="pl-node" style="--d:0s"><b>编写 proto</b><i>api/todo/v1</i></div>
      <div class="pl-node" style="--d:.9s"><b>buf generate</b><i>make api</i></div>
      <div class="pl-node" style="--d:1.8s"><b>protoc-gen-go</b><i>*.pb.go</i></div>
      <div class="pl-node" style="--d:2.7s"><b>go-grpc</b><i>*_grpc.pb.go</i></div>
      <div class="pl-node" style="--d:3.6s"><b>kratos HTTP</b><i>*_http.pb.go</i></div>
      <div class="pl-node" style="--d:4.5s"><b>OpenAPI</b><i>openapi.yaml</i></div>
      <div class="pl-node final" style="--d:5.4s"><b>提交代码</b><i>源 + 生成物</i></div>
    </div>
  </div>
</div>`;
}

function componentLifecycle() {
  return `
<div class="widget" id="w-lifecycle">
  <div class="widget-head">
    <span class="widget-tag">交互演示</span>
    <h3>🎬 kratos.App 生命周期步进器</h3>
    <p class="wdesc">对照第 5 章两张时序图，逐阶段观察 App 从构造到优雅退出的全过程（点击任意阶段可跳转）。</p>
  </div>
  <div class="widget-body" style="padding-bottom:0">
    <div class="lc-track" id="lc-track"></div>
    <div class="lc-detail" id="lc-detail">点击 <b>▶ 播放</b> 观看 kratos.App 从启动到优雅退出的完整生命周期</div>
  </div>
  <div class="widget-ctrl">
    <button class="btn" id="lc-play" type="button">▶ 播放</button>
    <button class="btn ghost" id="lc-reset" type="button">↺ 重置</button>
    <span id="lc-step" style="align-self:center;color:var(--muted);font-size:12.5px"></span>
  </div>
</div>`;
}

function componentOnion() {
  return `
<div class="widget" id="w-onion">
  <div class="widget-head">
    <span class="widget-tag">交互演示</span>
    <h3>🧅 中间件洋葱模型</h3>
    <p class="wdesc">请求（🔴）穿过五层中间件到达中心的 handler，再反向穿出——这就是 HTTP 与 gRPC 共用同一套中间件的秘密。</p>
  </div>
  <div class="widget-body">
    <div class="on-stage" id="on-stage">
      <div class="on-ring" style="--s:360px"><span>metadata.Server</span></div>
      <div class="on-ring" style="--s:298px"><span>tracing.Server</span></div>
      <div class="on-ring" style="--s:238px"><span>logging.Server</span></div>
      <div class="on-ring" style="--s:180px"><span>recovery.Recovery</span></div>
      <div class="on-ring" style="--s:126px"><span>validate.Validator</span></div>
      <div class="on-core" id="on-core">handler<br><i>service 方法</i></div>
      <div class="on-dot" id="on-dot"></div>
    </div>
    <div class="wstep" id="on-step"></div>
    <div class="wlog" id="on-log"></div>
  </div>
  <div class="widget-ctrl">
    <button class="btn" id="on-play" type="button">▶ 播放</button>
    <button class="btn ghost" id="on-stepbtn" type="button">⏭ 单步</button>
    <button class="btn ghost" id="on-reset" type="button">↺ 重置</button>
  </div>
</div>`;
}

/* 注入点：图表编号 → 组件 */
const AFTER_FIG = {
  '03-3': componentJourney(),
  '04-2': componentPipeline(),
  '05-1': componentLifecycle(),
  '07-1': componentOnion()
};

/* ---------------- 工具 ---------------- */
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function stripTags(s) { return s.replace(/<[^>]*>/g, ''); }
function slug(text, used) {
  let s = text.toLowerCase().replace(/[^\w\u4e00-\u9fa5-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  s = 'h-' + s;
  let base = s, k = 2;
  while (used.has(s)) { s = base + '-' + k; k++; }
  used.add(s);
  return s;
}
function b64(file) {
  return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
}

/* ---------------- marked 配置 ---------------- */
let curNum = '00';
let figCounter = 1;
marked.use({
  gfm: true,
  renderer: {
    code(code, infostring) {
      const lang = (infostring || '').trim().split(/\s+/)[0] || '';
      if (lang === 'mermaid') {
        const key = curNum + '-' + figCounter;
        figCounter++;
        return '<div class="mmd-slot" data-fig="' + key + '"></div>';
      }
      let body;
      if (lang && hljs.getLanguage(lang)) {
        body = hljs.highlight(code, { language: lang }).value;
      } else {
        body = esc(code);
      }
      const label = lang || 'text';
      return '<div class="codeblock"><div class="codehead"><span class="dots"><i></i><i></i><i></i></span>' +
        '<span class="clang">' + esc(label) + '</span>' +
        '<button class="copybtn" type="button">复制</button></div>' +
        '<pre><code class="hljs">' + body + '</code></pre></div>';
    }
  }
});

/* ---------------- 单章转换 ---------------- */
function convertChapter(num, file) {
  curNum = num;
  figCounter = 1;
  const md = fs.readFileSync(path.join(ROOT, file), 'utf8');
  let html = marked.parse(md);

  /* 图表槽位 → figure（含 base64 图片），并在指定图表后注入交互组件 */
  html = html.replace(/<div class="mmd-slot" data-fig="(\d{2}-\d{1,2})"><\/div>/g, function (m, key) {
    const fig = figureHTML(key);
    const extra = AFTER_FIG[key] ? AFTER_FIG[key] : '';
    return fig + extra;
  });

  /* 标题 id（供 scrollspy / 搜索 / 锚点） */
  const used = new Set();
  html = html.replace(/<h([1-4])>([\s\S]*?)<\/h\1>/g, function (m, lv, inner) {
    const id = slug(stripTags(inner), used);
    return '<h' + lv + ' id="' + id + '">' + inner + '</h' + lv + '>';
  });

  /* 站内链接 → 章节锚点 */
  html = html.replace(/href="\.\/(\d{2})-[^"]*\.md"/g, function (m, d) { return 'href="#ch' + d + '"'; });
  html = html.replace(/href="\.\/README\.md"/g, 'href="#ch00"');
  html = html.replace(/href="\.\/figures\.md"/g, 'href="#figures-app"');

  /* 外链新窗口 */
  html = html.replace(/<a href="(https?:\/\/[^"]+)">/g, '<a href="$1" target="_blank" rel="noopener noreferrer">');

  /* callout 配色 */
  html = html.replace(/<blockquote>\s*<p>([^<]{0,8})/g, function (m, head) {
    let cls = 'co-plain';
    if (head.indexOf('💡') >= 0) cls = 'co-tip';
    else if (head.indexOf('⚠️') >= 0 || head.indexOf('⚠') >= 0) cls = 'co-warn';
    else if (head.indexOf('📌') >= 0) cls = 'co-note';
    else if (head.indexOf('✅') >= 0) cls = 'co-ok';
    else if (head.indexOf('❌') >= 0) cls = 'co-bad';
    return '<blockquote class="' + cls + '"><p>' + head;
  });

  /* 任务清单 checkbox 可交互 */
  html = html.replace(/<input checked="" disabled="" type="checkbox">/g, '<input checked type="checkbox">');
  html = html.replace(/<input disabled="" type="checkbox">/g, '<input type="checkbox">');

  /* 18.3 Checklist 计数徽章 */
  html = html.replace(/(<h2 id="[^"]+">18\.3[\s\S]*?<\/h2>)/, '$1\n<div class="ckcount" id="ckcount">✅ 进度：0 / 0</div>');

  return html;
}

function figureHTML(key) {
  const parts = key.split('-');
  const num = parts[0], k = parseInt(parts[1], 10);
  const list = FIGS[num] || [];
  const title = list[k - 1] || ('图表 ' + key);
  const img = b64(path.join(ROOT, 'assets', key + '.png'));
  return '<figure class="diagram" id="fig-' + key + '" data-fig="' + key + '">' +
    '<div class="diagram-img"><img src="' + img + '" alt="图 ' + key + ' · ' + title + '" loading="lazy"></div>' +
    '<figcaption><span class="figno">图 ' + key + '</span>' + title + '<span class="zoomhint">🔍 点击放大</span></figcaption>' +
    '</figure>';
}

/* ---------------- 提取 h2 目录 ---------------- */
function extractH2(html) {
  const out = [];
  const re = /<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    out.push({ id: m[1], text: stripTags(m[2]).trim() });
  }
  return out;
}

/* ---------------- 主流程 ---------------- */
const chapters = [];
let codeBlockCount = 0;
let totalChars = 0;

FILES.forEach(function (f, idx) {
  const [num, file, short] = f;
  const mdPath = path.join(ROOT, file);
  const md = fs.readFileSync(mdPath, 'utf8');
  totalChars += md.length;
  let html = convertChapter(num, file);
  codeBlockCount += (html.match(/class="codeblock"/g) || []).length;

  const h1Title = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || ['', short])[1];
  const title = stripTags(h1Title).trim() || short;

  const h2s = extractH2(html);

  /* 章节分页器 */
  let pager = '<div class="pager">';
  if (idx > 0) {
    const p = FILES[idx - 1];
    pager += '<a href="#ch' + p[0] + '"><small>← 上一章</small>' + p[2] + '</a>';
  } else {
    pager += '<a href="#hero" style="visibility:hidden" aria-hidden="true"><small>← 上一章</small>—</a>';
  }
  if (idx < FILES.length - 1) {
    const n = FILES[idx + 1];
    pager += '<a class="next" href="#ch' + n[0] + '"><small>下一章 →</small>' + n[2] + '</a>';
  } else {
    pager += '<a class="next" href="#figures-app"><small>附录 →</small>图表索引</a>';
  }
  pager += '</div>';

  const section = '<section class="chapter" id="ch' + num + '" data-title="' + esc(short) + '">' +
    html + pager + '</section>';
  chapters.push({ num, short, title, h2s, section });
});

/* ---------------- 侧边栏 ---------------- */
function buildSidebar() {
  let html = '<div class="navsec">开始</div>';
  chapters.forEach(function (ch) {
    html += '<div class="navch" data-ch="ch' + ch.num + '">' +
      '<a class="navt" href="#ch' + ch.num + '"><span class="navnum">' + ch.num + '</span>' +
      '<span class="navname">' + ch.short + '</span></a><div class="navh2">';
    ch.h2s.forEach(function (h) { html += '<a href="#' + h.id + '">' + h.text + '</a>'; });
    html += '</div></div>';
    if (ch.num === '00') html += '<div class="navsec">第一部分 · 基础认知</div>';
    if (ch.num === '03') html += '<div class="navsec">第二部分 · 核心机制</div>';
    if (ch.num === '09') html += '<div class="navsec">第三部分 · 生产实践</div>';
    if (ch.num === '16') html += '<div class="navsec">第四部分 · 深度与实战</div>';
    if (ch.num === '19') html += '<div class="navsec">附录</div>';
  });
  html += '<div class="navch" data-ch="figures-app"><a class="navt" href="#figures-app">' +
    '<span class="navnum">📊</span><span class="navname">图表索引</span></a></div>';
  return html;
}

/* ---------------- 图表索引附录 ---------------- */
function buildFigAppendix() {
  let cards = '';
  chapters.forEach(function (ch) {
    const list = FIGS[ch.num] || [];
    list.forEach(function (t, i) {
      const key = ch.num + '-' + (i + 1);
      cards += '<a class="fig-card" href="#fig-' + key + '"><b>图 ' + key + ' · ' + ch.short + '</b><span>' + t + '</span></a>';
    });
  });
  return '<section class="chapter" id="figures-app" data-title="图表索引">' +
    '<h1 id="h-figures">📊 附录 · 全部图表索引</h1>' +
    '<p>教程共 <b>41 张图表</b>（Mermaid 绘制，2x 高清渲染）。点击任意卡片可跳转到正文中的对应图表，正文中点击图表可放大查看。</p>' +
    '<div class="fig-grid">' + cards + '</div></section>';
}

/* ---------------- Hero ---------------- */
function buildHero() {
  const wan = Math.round(totalChars / 10000);
  return `<section class="hero" id="hero">
  <div class="hero-deco"></div><div class="hero-deco d2"></div>
  <div class="hero-in">
    <span class="hero-badge">⚡ 基于 Kratos v3.0.0 · 2026-06 发布 · 交互图文版</span>
    <h1>Kratos 微服务框架<br><span class="grad">完全教程</span></h1>
    <p class="sub">从设计哲学到生产落地：API-First、分层架构、传输层、中间件、配置、依赖注入、注册发现、可观测性、部署与框架选型——19 章体系化内容，配合 4 个可交互动画演示，边玩边学。</p>
    <div class="hero-chips">
      <span>Proto-First</span><span>HTTP + gRPC</span><span>Wire DI</span><span>slog</span>
      <span>OpenTelemetry</span><span>K8s 部署</span><span>Ent</span><span>Buf</span>
    </div>
    <div class="stats">
      <div class="stat"><b data-n="20">0</b><i>章节（含导览）</i></div>
      <div class="stat"><b data-n="41">0</b><i>图表 / 动画</i></div>
      <div class="stat"><b data-n="${codeBlockCount}">0</b><i>代码示例</i></div>
      <div class="stat"><b data-n="${wan}">0</b><i>万字内容</i></div>
    </div>
  </div>
</section>`;
}

/* ---------------- 模板 ---------------- */
const CSS = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const PAGEJS = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');

const htmlOut = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kratos 微服务框架完全教程（交互图文版 · v3）</title>
<meta name="description" content="基于 go-kratos/kratos v3 的中文完全教程：19 章体系化内容、41 张图表、4 个交互动画组件、离线可用。">
<style>
${CSS}
/* 顶部偏移补偿 */
h1[id],h2[id],h3[id],h4[id],section.chapter,figure.diagram{scroll-margin-top:calc(var(--topbar-h) + 18px)}
</style>
</head>
<body>
<div id="progress"></div>
<header id="topbar">
  <button id="menuBtn" type="button" aria-label="目录">☰</button>
  <div class="brand"><span class="logo">K</span>Kratos 完全教程<small>v3.0.0</small></div>
  <div id="searchWrap">
    <span class="icon">🔍</span>
    <input id="searchBox" type="search" placeholder="搜索教程内容…（如：优雅停机 / Wire / JWT）" autocomplete="off">
    <div id="searchRes"></div>
  </div>
  <button id="themeBtn" type="button" title="切换暗色 / 亮色主题">🌙</button>
</header>
<div id="overlay"></div>
<nav id="sidebar">${buildSidebar()}</nav>
<main id="content"><div id="mainCol">
${buildHero()}
${chapters.map(function (c) { return c.section; }).join('\n')}
${buildFigAppendix()}
</div></main>
<div id="lightbox"><img id="lbImg" src="" alt=""><div class="lb-cap" id="lbCap"></div></div>
<button id="backtop" type="button" title="返回顶部">↑</button>
<script>
${PAGEJS}
</script>
</body>
</html>`;

const OUT = path.join(ROOT, 'kratos-tutorial.html');
fs.writeFileSync(OUT, htmlOut);
console.log('构建完成 →', OUT);
console.log('体积:', (fs.statSync(OUT).size / 1024 / 1024).toFixed(2), 'MB');
console.log('章节:', chapters.length, '| 图表:', Object.keys(FIGS).reduce((a, k) => a + FIGS[k].length, 0), '| 代码块:', codeBlockCount, '| 字数≈', Math.round(totalChars / 10000), '万');
