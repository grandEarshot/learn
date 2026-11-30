// 构建搜索索引：读取各章 HTML，去标签后写入 search-index.js（file:// 离线可用）
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const titles = {};
const manifest = /const MANIFEST = (\[[\s\S]*?\]);/.exec(readFileSync(join(root, "app.js"), "utf8"))?.[1];
if (!manifest) { console.error("未找到 MANIFEST"); process.exit(1); }
// MANIFEST 是 JS 对象字面量（键未加引号），用 Function 求值而非 JSON.parse
const chapters = Function(`"use strict"; return ${manifest};`)();

const index = [];
for (const ch of chapters) {
  const file = ch.id === "ch00" ? "index.html" : `${ch.id}.html`;
  let html;
  try { html = readFileSync(join(root, file), "utf8"); }
  catch { console.warn("跳过缺失文件", file); continue; }
  const article = html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? html;
  const text = article
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  index.push({ no: ch.id.replace("ch", ""), title: ch.title, file, text });
}
writeFileSync(join(root, "search-index.js"), "window.SEARCH_INDEX = " + JSON.stringify(index) + ";");
console.log(`索引完成：${index.length} 章，共 ${Math.round(JSON.stringify(index).length / 1024)} KB（search-index.js）`);
