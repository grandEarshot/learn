/* 站点导航 / 进度 / 页脚 —— 依赖 assets/data/toc.js */
(function () {
  var DONE_KEY = "aspnet6.done";
  function getDone() {
    try { return JSON.parse(localStorage.getItem(DONE_KEY) || "[]"); } catch (e) { return []; }
  }
  function setDone(a) { localStorage.setItem(DONE_KEY, JSON.stringify(a)); }
  window.isDone = function (id) { return getDone().indexOf(id) >= 0; };
  window.toggleDone = function (id) {
    var a = getDone(), i = a.indexOf(id);
    if (i >= 0) a.splice(i, 1); else a.push(id);
    setDone(a);
    return i < 0;
  };

  var C = window.COURSE;
  var flat = [];
  C.parts.forEach(function (p) { p.chapters.forEach(function (c) { flat.push(c); }); });
  window.chapterList = flat;

  function chapterMeta(id) { return C.chapters[id]; }
  function partMeta(id) { return C.parts.filter(function (p) { return p.id === id; })[0]; }
  window.partOf = function (chId) { return partMeta(chapterMeta(chId).part); };

  var base = document.body.getAttribute("data-base") || "";
  var pageType = document.body.getAttribute("data-page") || "chapter";
  var curId = document.body.getAttribute("data-chapter") || null;

  /* ---------- 顶部条 ---------- */
  var topbar = document.querySelector(".topbar");
  if (topbar) {
    var brand = topbar.querySelector(".brand");
    if (brand) {
      brand.href = base ? base + "/index.html" : "index.html";
      if (pageType !== "home" && curId) {
        var m = chapterMeta(curId), pm = partOf(curId);
        var path = topbar.querySelector(".crumb-path");
        if (path) path.textContent = pm.no + " · " + pm.name + " — 第 " + m.no + " 章 " + m.title;
      }
    }
    var mb = topbar.querySelector(".menu-btn");
    if (mb) mb.addEventListener("click", function () {
      var sb = document.getElementById("sidebar");
      if (sb) sb.classList.toggle("open");
    });
  }

  /* ---------- 侧边栏 ---------- */
  function buildSidebar() {
    var sb = document.getElementById("sidebar");
    if (!sb) return;
    var done = getDone();
    var html = '<input class="side-search" id="sideSearch" type="search" placeholder="搜索章节 / 关键词…" aria-label="搜索章节">';
    html += '<div class="progress-pill"><span>学习进度</span><div class="bar"><i id="spBar"></i></div><b id="spTxt">0/30</b></div>';
    C.parts.forEach(function (p) {
      html += '<div class="side-part"><div class="part-name"><span class="part-dot" style="background:' + p.hex + '"></span>' + p.no + ' · ' + p.name + '</div></div>';
      p.chapters.forEach(function (cid) {
        var m = C.chapters[cid];
        var cls = ["side-ch"];
        if (cid === curId) cls.push("active");
        if (done.indexOf(cid) >= 0) cls.push("done");
        html += '<a class="' + cls.join(" ") + '" href="' + base + "/" + C.file(cid) + '" data-id="' + cid + '" data-s="' + (m.title + " " + (m.sub || "") + " " + (m.tags || []).join(" ")).toLowerCase() + '">'
          + '<span class="num">' + String(m.no).padStart(2, "0") + '</span><span>' + m.title + '</span>'
          + '<span class="done-mark">✓</span></a>';
      });
    });
    sb.innerHTML = html;
    var input = document.getElementById("sideSearch");
    input.addEventListener("input", function () {
      var q = input.value.trim().toLowerCase();
      var n = 0;
      sb.querySelectorAll("a.side-ch").forEach(function (a) {
        var hit = !q || a.getAttribute("data-s").indexOf(q) >= 0;
        a.style.display = hit ? "" : "none";
        if (hit) n++;
      });
      sb.querySelectorAll(".side-part").forEach(function (el) { el.style.display = q ? "none" : ""; });
    });
    updateProgress();
  }
  function updateProgress() {
    var done = getDone();
    var bar = document.getElementById("spBar"), txt = document.getElementById("spTxt");
    if (bar) bar.style.width = Math.round(done.length / flat.length * 100) + "%";
    if (txt) txt.textContent = done.length + "/" + flat.length;
  }
  window.refreshProgressUI = function () {
    updateProgress();
    var done = getDone();
    document.querySelectorAll("a.side-ch").forEach(function (a) {
      a.classList.toggle("done", done.indexOf(a.getAttribute("data-id")) >= 0);
    });
    document.querySelectorAll(".ch-card").forEach(function (c) {
      c.classList.toggle("done", done.indexOf(c.getAttribute("data-id")) >= 0);
    });
  };

  /* ---------- 面包屑 / 页码 ---------- */
  function buildCrumbs() {
    var box = document.querySelector(".crumbs");
    if (!box || !curId) return;
    var m = chapterMeta(curId), pm = partOf(curId);
    box.innerHTML = '<a href="' + base + '/index.html">首页</a> · ' + pm.no + ' <a href="' + base + '/index.html#' + pm.id + '">' + pm.name + '</a> · <b>' + m.title + '</b>';
  }
  function buildPager() {
    var box = document.querySelector(".pager");
    if (!box || !curId) return;
    var i = flat.indexOf(curId);
    var prevId = i > 0 ? flat[i - 1] : null;
    var nextId = i < flat.length - 1 ? flat[i + 1] : null;
    var html = "";
    if (prevId) {
      var pm = chapterMeta(prevId);
      html += '<a href="' + base + "/" + C.file(prevId) + '"><div class="dir">← 上一章</div><div class="to">第' + pm.no + '章 · ' + pm.title + '</div></a>';
    }
    if (nextId) {
      var pn = chapterMeta(nextId);
      html += '<a class="next" href="' + base + "/" + C.file(nextId) + '"><div class="dir">下一章 →</div><div class="to">第' + pn.no + '章 · ' + pn.title + '</div></a>';
    }
    box.innerHTML = html;
    var wrap = document.createElement("div");
    wrap.className = "mark-done-wrap";
    var btn = document.createElement("button");
    btn.className = "mark-done";
    btn.textContent = isDone(curId) ? "✓ 已读完本章" : "标记本章已读完";
    if (isDone(curId)) btn.classList.add("done");
    btn.addEventListener("click", function () {
      var d = toggleDone(curId);
      btn.classList.toggle("done", d);
      btn.textContent = d ? "✓ 已读完本章" : "标记本章已读完";
      refreshProgressUI();
    });
    wrap.appendChild(btn);
    box.parentNode.insertBefore(wrap, box.nextSibling);
  }

  /* ---------- 首页课程地图 ---------- */
  function buildHomeMap() {
    var map = document.getElementById("courseMap");
    if (!map) return;
    var html = "";
    C.parts.forEach(function (p) {
      html += '<section class="part-block" id="' + p.id + '"><div class="part-head">'
        + '<span class="pno" style="background:' + p.hex + '">' + p.no + '</span>'
        + '<h3 style="color:' + p.hex + '">' + p.name + '</h3>'
        + '<span class="ch-count">' + p.chapters.length + ' 章</span></div>'
        + '<p class="part-desc">' + p.desc + '</p><div class="ch-cards">';
      p.chapters.forEach(function (cid) {
        var m = C.chapters[cid];
        html += '<a class="ch-card" data-id="' + cid + '" href="' + C.file(cid) + '" style="--pc:' + p.hex + '">'
          + '<div class="cc-no">第 ' + String(m.no).padStart(2, "0") + ' 章 · ' + m.pages + '</div>'
          + '<h4>' + m.title + '</h4><p>' + (m.sub || "") + '</p>'
          + '<div class="cc-foot">' + (m.tags || []).slice(0, 3).map(function (t) { return "<span>#" + t + "</span>"; }).join(" ")
          + '<span class="done-mark">✓</span></div></a>';
      });
      html += "</div></section>";
    });
    map.innerHTML = html;
    refreshProgressUI();
  }

  /* ---------- 问答题 ---------- */
  function initQA() {
    document.querySelectorAll(".qa-item").forEach(function (item) {
      var q = item.querySelector(".qa-q");
      if (q) q.addEventListener("click", function () {
        item.classList.toggle("open");
      });
    });
  }
  initQA();

  /* ---------- 自测题 ---------- */
  function initQuiz() {
    document.querySelectorAll(".quiz[data-answer]").forEach(function (q) {
      var answer = q.getAttribute("data-answer");
      var opts = q.querySelectorAll(".q-opt");
      var keyOf = function (el) { return (el.textContent.trim().match(/^[A-D]/) || [""])[0]; };
      opts.forEach(function (o) {
        o.addEventListener("click", function () {
          if (q.classList.contains("revealed")) return;
          var isCorrect = keyOf(o) === answer;
          o.classList.add(isCorrect ? "correct" : "wrong");
          if (!isCorrect) {
            opts.forEach(function (p) {
              if (keyOf(p) === answer) p.classList.add("correct");
            });
          }
          q.classList.add("revealed");
        });
      });
    });
  }
  initQuiz();

  buildSidebar();
  buildCrumbs();
  buildPager();
  buildHomeMap();
  hlAll();
  renderSteppers();
})();
