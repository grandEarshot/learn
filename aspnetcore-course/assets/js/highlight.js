/* 轻量语法高亮 —— C# / JSON / XML / bash / text */
(function () {
  var KW = "abstract|as|async|await|base|bool|break|byte|case|catch|char|checked|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extern|false|finally|fixed|float|for|foreach|get|goto|if|implicit|in|init|int|interface|internal|is|lock|long|namespace|new|not|null|object|operator|out|override|params|private|protected|public|readonly|record|ref|return|sbyte|sealed|set|short|sizeof|stackalloc|static|string|struct|switch|this|throw|true|try|typeof|uint|ulong|unchecked|unsafe|ushort|using|var|virtual|void|volatile|when|where|while|yield|partial|global";
  var RULES = {
    cs: [
      [/\/\/[^\n]*|\/\*[\s\S]*?\*\//, "c"],
      [/@?"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/, "s"],
      [new RegExp("\\b(" + KW + ")\\b", ""), "k"],
      [/\b[A-Z][A-Za-z0-9_]*\b/, "t"],
      [/\b[a-z_][A-Za-z0-9_]*(?=\s*\()/, "m"],
      [/\b\d[\d_]*(?:\.\d+)?[fdmLu]*\b/, "n"]
    ],
    json: [
      [/"(?:[^"\\\n]|\\.)*"(?=\s*:)/, "t"],
      [/"(?:[^"\\\n]|\\.)*"/, "s"],
      [/\b(?:true|false|null)\b/, "k"],
      [/-?\d+(?:\.\d+)?/, "n"]
    ],
    xml: [
      [/<!--[\s\S]*?-->/, "c"],
      [/"(?:[^"\\\n])*"/, "s"],
      [/(?<=<\/?)[\w.:-]+/, "t"],
      [/[\w.:-]+(?==)/, "m"]
    ],
    bash: [
      [/#[^\n]*/, "c"],
      [/"(?:[^"\\\n]|\\.)*"/, "s"],
      [/^\s*[\w.-]+(?=\s)/, "m"]
    ],
    text: []
  };
  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function highlight(text, lang) {
    var rules = RULES[lang] || RULES.text;
    if (!rules.length) return esc(text);
    var master = new RegExp(rules.map(function (r) { return "(" + r[0].source + ")"; }).join("|"), "gm" + (lang === "xml" ? "" : ""));
    var out = "", last = 0, m;
    try { master.lastIndex = 0;
      while ((m = master.exec(text)) !== null) {
        if (m.index > last) out += esc(text.slice(last, m.index));
        var cls = "n";
        for (var i = 1; i < m.length; i++) {
          if (m[i] !== undefined) { cls = rules[i - 1][1]; break; }
        }
        out += '<span class="' + cls + '">' + esc(m[0]) + "</span>";
        last = m.index + m[0].length;
        if (m[0].length === 0) master.lastIndex++;
      }
    } catch (e) { return esc(text); }
    out += esc(text.slice(last));
    return out;
  }
  window.hlAll = function () {
    document.querySelectorAll("pre code[class*='lang-']").forEach(function (el) {
      if (el.dataset.hled) return;
      el.dataset.hled = "1";
      var lang = (el.className.match(/lang-([\w-]+)/) || [null, "text"])[1];
      el.innerHTML = highlight(el.textContent, lang);
    });
  };
})();
