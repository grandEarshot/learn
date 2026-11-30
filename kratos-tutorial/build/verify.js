'use strict';
const fs = require('fs');
const html = fs.readFileSync('../kratos-tutorial.html', 'utf8');
const checks = [];
function chk(name, ok, extra) { checks.push((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : '')); }

chk('章节 section 数量 = 21', (html.match(/<section class="chapter"/g) || []).length === 21, String((html.match(/<section class="chapter"/g) || []).length));
chk('figure 图表数量 = 41', (html.match(/<figure class="diagram"/g) || []).length === 41, String((html.match(/<figure class="diagram"/g) || []).length));
chk('base64 图片数量 = 41', (html.match(/data:image\/png;base64,/g) || []).length === 41, String((html.match(/data:image\/png;base64,/g) || []).length));
chk('无残留 mmd-slot', !html.includes('mmd-slot'));
chk('无残留 .md 站内链接', !/href="\.\/\d{2}-/.test(html));
chk('交互组件齐全(4个)', ['w-journey', 'w-pipeline', 'w-lifecycle', 'w-onion'].every(id => html.includes('id="' + id + '"')));
chk('checklist 计数徽章', html.includes('id="ckcount"'));
chk('代码块数量 > 140', (html.match(/class="codeblock"/g) || []).length >= 140, String((html.match(/class="codeblock"/g) || []).length));

/* 内联 JS 语法编译检查 */
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let jsOk = true, jsErr = '';
try { scripts.forEach(s => new Function(s)); } catch (e) { jsOk = false; jsErr = e.message; }
chk('内联 JS 语法可编译', jsOk, jsErr);

/* 标签配对平衡 */
const tags = ['div', 'section', 'figure', 'table', 'nav', 'main', 'header'];
let bal = true;
tags.forEach(t => {
  const open = (html.match(new RegExp('<' + t + '[\\s>]', 'g')) || []).length;
  const close = (html.match(new RegExp('</' + t + '>', 'g')) || []).length;
  if (open !== close) { bal = false; console.log('  不平衡: <' + t + '> open=' + open + ' close=' + close); }
});
chk('主要标签配对平衡', bal);

/* 引用（callout）转换数量：全部 82 个都应有类 */
const coTotal = (html.match(/<blockquote/g) || []).length;
const coCls = (html.match(/<blockquote class="co-/g) || []).length;
chk('callout 引用全部着色(' + coTotal + ')', coTotal > 60 && coCls === coTotal, '着色=' + coCls);

/* 每章都有分页器（20 章，附录节无分页器） */
chk('章节分页器数量 = 20', (html.match(/class="pager"/g) || []).length === 20, String((html.match(/class="pager"/g) || []).length));

console.log(checks.join('\n'));
process.exit(checks.some(c => c.startsWith('FAIL')) ? 1 : 0);
