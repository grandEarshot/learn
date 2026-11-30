/* ============================================================
   Kratos 教程 HTML 版 · 页面交互脚本
   主题切换 / 进度条 / 侧边导航 scrollspy / 搜索 / 复制 / 灯箱
   + 三个动画组件：分层请求旅程 / 生命周期步进器 / 中间件洋葱
   ============================================================ */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------------- 主题（暗色模式） ---------------- */
  var themeBtn = $('#themeBtn');
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('kratos-theme', t); } catch (e) {}
    themeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem('kratos-theme'); } catch (e) {}
  if (savedTheme) { setTheme(savedTheme); }
  else if (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) { setTheme('dark'); }
  else { themeBtn.textContent = '🌙'; }
  themeBtn.addEventListener('click', function () {
    var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    setTheme(cur === 'dark' ? 'light' : 'dark');
  });

  /* ---------------- 阅读进度 + 返回顶部 ---------------- */
  var prog = $('#progress'), backtop = $('#backtop');
  function onScroll() {
    var h = document.documentElement;
    var sc = h.scrollTop || document.body.scrollTop;
    var max = h.scrollHeight - h.clientHeight;
    prog.style.width = (max > 0 ? (sc / max * 100) : 0) + '%';
    backtop.classList.toggle('show', sc > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  backtop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---------------- 移动端抽屉 ---------------- */
  var menuBtn = $('#menuBtn'), overlay = $('#overlay');
  menuBtn.addEventListener('click', function () { document.body.classList.toggle('nav-open'); overlay.classList.toggle('show'); });
  overlay.addEventListener('click', function () { document.body.classList.remove('nav-open'); overlay.classList.remove('show'); });
  $$('#sidebar .navt').forEach(function (a) {
    a.addEventListener('click', function () { document.body.classList.remove('nav-open'); overlay.classList.remove('show'); });
  });

  /* ---------------- 滚动渐显（滚动监听方案，兼容一切环境） ---------------- */
  $$('.chapter > *:not(h1), .widget, figure.diagram').forEach(function (el) { el.classList.add('reveal'); });
  var revealEls = $$('.reveal');
  function checkReveal() {
    var vh = window.innerHeight;
    for (var i = 0; i < revealEls.length; i++) {
      var el = revealEls[i];
      if (el.classList.contains('vis')) continue;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.97 && r.bottom > -40) el.classList.add('vis');
    }
  }

  /* ---------------- 侧边栏 scrollspy（滚动监听方案） ---------------- */
  var navChs = $$('.navch');
  var linkById = {};
  navChs.forEach(function (ch) {
    $$('a', ch).forEach(function (a) {
      var href = a.getAttribute('href');
      if (href && href.charAt(0) === '#') linkById[href.slice(1)] = a;
    });
  });
  function activate(id) {
    var link = linkById[id];
    if (!link) return;
    $$('.navh2 a.on').forEach(function (a) { a.classList.remove('on'); });
    link.classList.add('on');
    var ch = link.closest('.navch');
    navChs.forEach(function (c) { c.classList.toggle('active', c === ch); });
    if (ch) { ch.classList.add('expanded'); }
  }
  var spyHeads = $$('section.chapter > h1[id], .chapter h2[id]').map(function (h) {
    return { id: h.id, el: h };
  });
  var currentSpy = '';
  function updateSpy() {
    var best = null;
    for (var i = 0; i < spyHeads.length; i++) {
      var r = spyHeads[i].el.getBoundingClientRect();
      if (r.top <= 110) { best = spyHeads[i]; } else { break; }
    }
    var id = best ? best.id : (spyHeads.length ? spyHeads[0].id : '');
    if (id && id !== currentSpy) { currentSpy = id; activate(id); }
  }

  /* 节流的滚动处理（复用同一个 handler，避免多监听器） */
  var ticking = false;
  function onScrollThrottled() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () {
        checkReveal();
        updateSpy();
        ticking = false;
      });
    }
  }
  window.addEventListener('scroll', onScrollThrottled, { passive: true });
  window.addEventListener('resize', onScrollThrottled);
  checkReveal();
  updateSpy();
  /* 兜底扫描：滚动事件异常的环境下也能渐显 */
  setInterval(function () {
    checkReveal();
  }, 1400);

  /* ---------------- 代码复制 ---------------- */
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.copybtn');
    if (!btn) return;
    var block = btn.closest('.codeblock');
    var code = block ? block.querySelector('code') : null;
    if (!code) return;
    copyText(code.innerText, btn);
  });
  function copyText(t, btn) {
    function ok() { btn.textContent = '已复制 ✓'; setTimeout(function () { btn.textContent = '复制'; }, 1600); }
    function fail() { btn.textContent = '复制失败'; setTimeout(function () { btn.textContent = '复制'; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(ok, function () { legacy(); });
    } else { legacy(); }
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); ok(); } catch (e) { fail(); }
      document.body.removeChild(ta);
    }
  }

  /* ---------------- 图表灯箱 ---------------- */
  var lb = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap');
  document.addEventListener('click', function (ev) {
    var img = ev.target.closest('figure.diagram img');
    if (!img) return;
    lbImg.src = img.src;
    lbCap.textContent = img.alt || '';
    lb.classList.add('show');
  });
  lb.addEventListener('click', function () { lb.classList.remove('show'); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') lb.classList.remove('show'); });

  /* ---------------- Checklist 记忆 ---------------- */
  var boxes = $$('.chapter input[type=checkbox]');
  var CK = 'kratos-checklist';
  var ckState = {};
  try { ckState = JSON.parse(localStorage.getItem(CK) || '{}') || {}; } catch (e) { ckState = {}; }
  boxes.forEach(function (c, i) {
    c.disabled = false;
    if (ckState[i]) c.checked = true;
    c.addEventListener('change', function () {
      ckState[i] = c.checked;
      try { localStorage.setItem(CK, JSON.stringify(ckState)); } catch (e) {}
      updateCk();
    });
  });
  function updateCk() {
    var el = $('#ckcount'); if (!el) return;
    var done = boxes.filter(function (c) { return c.checked; }).length;
    el.textContent = '✅ 进度：' + done + ' / ' + boxes.length;
  }
  updateCk();

  /* ---------------- 全文搜索 ---------------- */
  var sIn = $('#searchBox'), sRes = $('#searchRes');
  var INDEX = $$('.chapter').map(function (sec) {
    return { id: sec.id, title: sec.getAttribute('data-title') || sec.id, el: sec };
  });
  sIn.addEventListener('input', function () {
    var q = sIn.value.trim().toLowerCase();
    if (q.length < 1) { sRes.classList.remove('show'); sRes.innerHTML = ''; return; }
    var out = [];
    for (var ci = 0; ci < INDEX.length && out.length < 9; ci++) {
      var ch = INDEX[ci];
      if (ch.el.textContent.toLowerCase().indexOf(q) < 0) continue;
      var hits = [];
      var hs = $$('h2[id],h3[id]', ch.el);
      for (var hi = 0; hi < hs.length && hits.length < 4; hi++) {
        if (hs[hi].textContent.toLowerCase().indexOf(q) >= 0) {
          hits.push({ id: hs[hi].id, t: hs[hi].textContent });
        }
      }
      out.push({ ch: ch, hits: hits });
    }
    sRes.innerHTML = '';
    if (!out.length) {
      var none = document.createElement('div');
      none.className = 'sr-none'; none.textContent = '未找到“' + sIn.value.trim() + '”相关内容';
      sRes.appendChild(none);
    } else {
      out.forEach(function (r) {
        var rc = document.createElement('div');
        rc.className = 'sr-ch'; rc.textContent = r.ch.title;
        rc.addEventListener('click', function () { goto('#' + r.ch.id); });
        sRes.appendChild(rc);
        r.hits.forEach(function (h) {
          var rh = document.createElement('div');
          rh.className = 'sr-hit'; rh.textContent = h.t;
          rh.addEventListener('click', function () { goto('#' + h.id); });
          sRes.appendChild(rh);
        });
      });
    }
    sRes.classList.add('show');
  });
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('#searchWrap')) sRes.classList.remove('show');
  });
  function goto(hash) {
    sRes.classList.remove('show');
    var el = $(hash);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  /* ---------------- Hero 数字滚动 ---------------- */
  $$('.stat b[data-n]').forEach(function (el) {
    var target = parseInt(el.getAttribute('data-n'), 10), cur = 0;
    var step = Math.max(1, Math.round(target / 40));
    var t = setInterval(function () {
      cur += step;
      if (cur >= target) { cur = target; clearInterval(t); }
      el.textContent = cur;
    }, 28);
  });

  /* ============================================================
     组件 A · 分层请求旅程（第 3 章）
     ============================================================ */
  function initJourney() {
    var stage = $('#jr-stage'); if (!stage) return;
    var nodes = $$('.jr-node', stage);
    var dot = $('#jr-dot'), stepEl = $('#jr-step'), logEl = $('#jr-log');
    var playBtn = $('#jr-play');
    var STEPS = [
      { n: 0, t: '客户端发起请求', d: '浏览器 / 上游服务通过 HTTP(JSON) 或 gRPC 发起调用' },
      { n: 1, t: '生成绑定解码', d: '*_http.pb.go / *_grpc.pb.go 解码请求为 DTO，设置规范 operation' },
      { n: 2, t: 'service 层转换', d: 'DTO → DO，薄翻译层，无业务规则' },
      { n: 3, t: 'biz 用例执行', d: '业务校验与编排（在这里，而不是 handler！）' },
      { n: 4, t: 'data 仓储实现', d: 'DO → PO，调用 Ent/GORM，映射存储错误' },
      { n: 5, t: '数据库持久化', d: 'SQL 执行，返回行数据' },
      { n: 4, t: 'data 层回程', d: 'PO → DO，错误定性（NotFound 等在 data 映射）' },
      { n: 3, t: 'biz 得到领域结果', d: '用例返回领域对象' },
      { n: 2, t: 'service 编码响应', d: 'DO → DTO' },
      { n: 1, t: '生成绑定编码', d: '按 Accept 选择 codec，Kratos 错误自动映射状态码' },
      { n: 0, t: '客户端收到响应', d: 'JSON / gRPC 帧返回，一次旅程完成 ✅' }
    ];
    var i = -1, timer = null;
    function place(n) {
      var node = nodes[n];
      dot.style.left = (node.offsetLeft + node.offsetWidth / 2 - 7) + 'px';
      dot.classList.add('show');
      nodes.forEach(function (el, idx) { el.classList.toggle('on', idx === n); });
    }
    function reset() {
      if (timer) { clearInterval(timer); timer = null; }
      i = -1; logEl.innerHTML = '';
      nodes.forEach(function (el) { el.classList.remove('on'); });
      dot.classList.remove('show');
      stepEl.innerHTML = '点击 <b>▶ 播放</b> 开始演示一次请求穿越 Kratos 分层的完整旅程';
      playBtn.textContent = '▶ 播放';
    }
    function show() {
      var s = STEPS[i];
      place(s.n);
      stepEl.innerHTML = '<b>步骤 ' + (i + 1) + '/' + STEPS.length + ' · ' + s.t + '</b> — ' + s.d;
      var line = document.createElement('div');
      line.className = 'logline' + (i === STEPS.length - 1 ? ' end' : ' cur');
      line.textContent = (i + 1) + '. ' + s.t;
      logEl.appendChild(line);
      logEl.scrollTop = logEl.scrollHeight;
    }
    function next() {
      if (i >= STEPS.length - 1) {
        if (timer) { clearInterval(timer); timer = null; }
        playBtn.textContent = '↺ 再来一遍';
        return;
      }
      i++; show();
    }
    playBtn.addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ 继续播放'; return; }
      if (i >= STEPS.length - 1) reset();
      timer = setInterval(next, 1050); next(); playBtn.textContent = '⏸ 暂停';
    });
    $('#jr-stepbtn').addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ 继续播放'; }
      if (i >= STEPS.length - 1) reset();
      next();
    });
    $('#jr-reset').addEventListener('click', reset);
    reset();
    window.addEventListener('resize', function () { if (i >= 0) place(STEPS[i].n); });
  }

  /* ============================================================
     组件 B · App 生命周期步进器（第 5 章）
     ============================================================ */
  function initLifecycle() {
    var track = $('#lc-track'); if (!track) return;
    var STEPS = [
      ['构造', 'kratos.New(...) 装配 Options：ID/Name/Version/Logger/Server/Registrar/StopTimeout'],
      ['BeforeStart', '钩子按声明顺序执行；第一个错误中止启动（可能处于部分启动状态）'],
      ['启动 servers', '所有传输服务器并发 Start（HTTP :8000 + gRPC :9000）'],
      ['解析 endpoints', '实现 Endpointer 的服务器上报地址；监听 :0 会解析出真实端口'],
      ['注册实例', '向 Registrar 注册 ServiceInstance{ID, Name, Version, Metadata, Endpoints}'],
      ['AfterStart', '钩子执行完毕，应用进入 Running'],
      ['等待事件', 'select：OS 信号（SIGTERM/SIGQUIT/SIGINT）、显式 Stop()、服务器错误'],
      ['BeforeStop + 注销', '钩子执行 → Deregister 先摘流（先于 context 取消！）'],
      ['优雅退出', '取消 context → servers 带 StopTimeout 完成在途请求 → AfterStop → Wire cleanup']
    ];
    var detail = $('#lc-detail'), stepEl = $('#lc-step');
    var playBtn = $('#lc-play');
    var chips = [];
    STEPS.forEach(function (s, idx) {
      var chip = document.createElement('div');
      chip.className = 'lc-chip';
      chip.innerHTML = '<b>' + (idx + 1).toString().padStart(2, '0') + '</b><span>' + s[0] + '</span>';
      chip.addEventListener('click', function () { go(idx); pause(); });
      track.appendChild(chip);
      chips.push(chip);
    });
    var cur = -1, timer = null;
    function go(idx) {
      cur = idx;
      chips.forEach(function (c, k) {
        c.classList.toggle('cur', k === idx);
        c.classList.toggle('done', k < idx);
      });
      var s = STEPS[idx];
      detail.innerHTML = '<b>阶段 ' + (idx + 1) + ' · ' + s[0] + '</b> — ' + s[1];
      if (stepEl) stepEl.textContent = '阶段 ' + (idx + 1) + ' / ' + STEPS.length;
      chips[idx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function pause() { if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ 播放'; } }
    playBtn.addEventListener('click', function () {
      if (timer) { pause(); return; }
      if (cur >= STEPS.length - 1) cur = -1;
      playBtn.textContent = '⏸ 暂停';
      go(cur + 1);
      timer = setInterval(function () {
        if (cur >= STEPS.length - 1) { pause(); playBtn.textContent = '↺ 再来一遍'; return; }
        go(cur + 1);
      }, 1700);
    });
    $('#lc-reset').addEventListener('click', function () {
      pause(); cur = -1;
      chips.forEach(function (c) { c.classList.remove('cur', 'done'); });
      detail.innerHTML = '点击 <b>▶ 播放</b> 观看 kratos.App 从启动到优雅退出的完整生命周期';
      if (stepEl) stepEl.textContent = '';
    });
  }

  /* ============================================================
     组件 C · 中间件洋葱模型（第 7 章）
     ============================================================ */
  function initOnion() {
    var stage = $('#on-stage'); if (!stage) return;
    var rings = $$('.on-ring', stage);
    var dot = $('#on-dot'), core = $('#on-core');
    var stepEl = $('#on-step'), logEl = $('#on-log');
    var playBtn = $('#on-play');
    var RING = { 1: ['metadata.Server', '读写 x-md- 请求元数据（最外层：对后续链提供数据）'],
                 2: ['tracing.Server', '创建 server span，覆盖后续所有环节'],
                 3: ['logging.Server', '计时开始；包裹 recovery，panic 转换的错误也能进完成日志'],
                 4: ['recovery.Recovery', '兜住内层 panic，转换为 Kratos 错误保住进程'],
                 5: ['validate.Validator', '请求校验（VALIDATOR reason），紧贴业务 handler'] };
    var STEPS = [
      { n: 1, dir: 'in' }, { n: 2, dir: 'in' }, { n: 3, dir: 'in' }, { n: 4, dir: 'in' }, { n: 5, dir: 'in' },
      { n: 0, dir: 'core' },
      { n: 5, dir: 'out' }, { n: 4, dir: 'out' }, { n: 3, dir: 'out' }, { n: 2, dir: 'out' }, { n: 1, dir: 'out' }
    ];
    var i = -1, timer = null;
    function ringSize(r) { return parseInt(getComputedStyle(r).width, 10) || 0; }
    function place(n) {
      var cx = stage.clientWidth / 2;
      var x;
      if (n === 0) { x = cx - 8; }
      else { x = cx - ringSize(rings[n - 1]) / 2; }
      dot.style.left = x + 'px';
      dot.classList.add('show');
      rings.forEach(function (r, idx) { r.classList.toggle('on', idx + 1 === n); });
      core.classList.toggle('on', n === 0);
    }
    function reset() {
      if (timer) { clearInterval(timer); timer = null; }
      i = -1; logEl.innerHTML = '';
      rings.forEach(function (r) { r.classList.remove('on'); });
      core.classList.remove('on');
      dot.classList.remove('show');
      stepEl.innerHTML = '点击 <b>▶ 播放</b>：观察请求如何穿过 middleware.Chain(metadata → tracing → logging → recovery → validate) 到达 handler，再反向展开';
      playBtn.textContent = '▶ 播放';
    }
    function show() {
      var s = STEPS[i];
      place(s.n);
      var title, desc;
      if (s.dir === 'core') { title = '🎯 service handler 执行'; desc = '业务逻辑运行（RPC 方法本体），完成后沿原路返回'; }
      else {
        title = RING[s.n][0] + (s.dir === 'in' ? ' · 进入' : ' · 返回');
        desc = RING[s.n][1];
      }
      stepEl.innerHTML = '<b>' + (i + 1) + '/' + STEPS.length + ' · ' + title + '</b> — ' + desc;
      var line = document.createElement('div');
      line.className = 'logline' + (s.dir === 'core' ? ' end' : ' cur');
      line.textContent = (i + 1) + '. ' + title;
      logEl.appendChild(line);
      logEl.scrollTop = logEl.scrollHeight;
    }
    function next() {
      if (i >= STEPS.length - 1) { if (timer) { clearInterval(timer); timer = null; } playBtn.textContent = '↺ 再来一遍'; return; }
      i++; show();
    }
    playBtn.addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ 继续播放'; return; }
      if (i >= STEPS.length - 1) reset();
      timer = setInterval(next, 1050); next(); playBtn.textContent = '⏸ 暂停';
    });
    $('#on-stepbtn').addEventListener('click', function () {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ 继续播放'; }
      if (i >= STEPS.length - 1) reset();
      next();
    });
    $('#on-reset').addEventListener('click', reset);
    reset();
    window.addEventListener('resize', function () { if (i >= 0) place(STEPS[i].n); });
  }

  /* ---------------- 启动 ---------------- */
  initJourney();
  initLifecycle();
  initOnion();
})();
