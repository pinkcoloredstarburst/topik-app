// Run after changing app files: node tools/stamp.mjs
// Copies the streak rules into the widget script and refreshes the offline file list.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const write = (f, t) => writeFileSync(new URL("../" + f, import.meta.url), t);

const rules = read("js/streak.js").split("\nexport ")[0].trim();
write("TopikWidget.js", read("TopikWidget.js").replace(/\/\/ <streak>[\s\S]*?\/\/ <\/streak>/, () => `// <streak>\n${rules}\n// </streak>`));

const list = dir => readdirSync(new URL("../" + dir, import.meta.url)).sort().map(f => dir + "/" + f);
const files = ["index.html", "manifest.webmanifest", "TopikWidget.js", ...["css", "js", "data", "icons"].flatMap(list)];
const hash = createHash("sha256");
const body = read("sw.js").replace(/const VERSION = .*;/, "").replace(/const FILES = \[[\s\S]*?\];/, "");
hash.update(body);
for (const f of files) hash.update(f).update(readFileSync(new URL("../" + f, import.meta.url)));
write("sw.js", read("sw.js")
  .replace(/const VERSION = .*;/, `const VERSION = "${hash.digest("hex").slice(0, 10)}";`)
  .replace(/const FILES = \[[\s\S]*?\];/, `const FILES = ${JSON.stringify(["./", ...files], null, 2)};`));
console.log("Stamped", files.length, "files");
