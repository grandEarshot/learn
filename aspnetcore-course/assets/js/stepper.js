/* 交互式步进图解引擎
   用法：
   <div class="stepper"><script type="application/json" class="st-scene">
   { "title": "...", "svg": "<svg ...>...</svg>",
     "steps": [ { "t": "标题", "d": "说明", "lit": ["id1","id2"], "hot": ["flow1"] } ] }
   </script></div>
   svg 内任何带 data-id 的元素默认半透明，仅当出现在 step.lit 中才点亮；
   出现在 step.hot 中的元素额外获得 .lit 类（高亮描边/描边动画）。
*/
(function () {
  function render(box) {
    var script = box.querySelector("script.st-scene");
    if (!script) return;
    var scene;
    try { scene = JSON.parse(script.textContent); } catch (e) { box.textContent = "图解数据解析失败"; return; }
    script.remove();

    var stage = document.createElement("div");
    stage.className = "st-stage";
    stage.innerHTML = scene.svg;
    box.appendChild(stage);

    var svg = stage.querySelector("svg");
    var nodes = svg ? [].slice.call(svg.querySelectorAll("[data-id]")) : [];
    var title = document.createElement("div");
    title.className = "st-title";
    title.innerHTML = '<span class="live-dot"></span>' + (scene.title || "交互图解");
    box.insertBefore(title, stage);

    var txt = document.createElement("div");
    txt.className = "st-text";
    box.appendChild(txt);

    var ctl = document.createElement("div");
    ctl.className = "st-ctl";
    var prev = mkBtn("‹ 上一步"), next = mkBtn("下一步 ›", "primary");
    var dots = document.createElement("div"); dots.className = "st-dots";
    ctl.appendChild(prev); ctl.appendChild(next); ctl.appendChild(dots);
    box.appendChild(ctl);

    var steps = scene.steps || [];
    var cur = -1, timer = null;

    (scene.steps || []).forEach(function (s, i) {
      var b = document.createElement("button");
      b.setAttribute("aria-label", "第" + (i + 1) + "步");
      b.addEventListener("click", function () { go(i); stop(); });
      dots.appendChild(b);
    });

    function mkBtn(label, cls) {
      var b = document.createElement("button");
      b.className = "st-btn" + (cls ? " " + cls : "");
      b.textContent = label;
      return b;
    }

    function apply(i) {
      var s = steps[i];
      var lit = s.all ? null : (s.lit || []);
      var hot = s.hot || [];
      nodes.forEach(function (n) {
        var id = n.getAttribute("data-id");
        if (lit) {
          n.classList.toggle("dimmed", lit.indexOf(id) < 0);
        } else {
          n.classList.remove("dimmed");
        }
        n.classList.toggle("hot", hot.indexOf(id) >= 0);
      });
      txt.innerHTML = "<b>" + s.t + "</b>　" + s.d;
      [].forEach.call(dots.children, function (d, di) { d.classList.toggle("on", di === i); });
      prev.disabled = i <= 0;
      next.disabled = i >= steps.length - 1;
      title.innerHTML = '<span class="live-dot"></span>' + (scene.title || "交互图解") +
        '<span style="font-weight:400;color:var(--ink-faint);font-size:13px;margin-left:4px">' + (i + 1) + "/" + steps.length + "</span>";
    }

    function go(i) {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      apply(cur);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function startAuto() {
      stop();
      timer = setInterval(function () {
        var n = cur + 1;
        if (n >= steps.length) n = 0;
        go(n);
      }, 3600);
    }

    prev.addEventListener("click", function () { go(cur - 1); stop(); });
    next.addEventListener("click", function () {
      if (cur >= steps.length - 1) { go(0); } else { go(cur + 1); }
      stop();
    });
    box.setAttribute("tabindex", "0");
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === " ") { next.click(); e.preventDefault(); }
      if (e.key === "ArrowLeft") { prev.click(); e.preventDefault(); }
    });
    box.addEventListener("mouseenter", function () { if (scene.auto) startAuto(); });
    box.addEventListener("mouseleave", stop);
    go(0);
  }
  window.renderSteppers = function () {
    document.querySelectorAll(".stepper").forEach(render);
  };
})();
