// node tests/browser.cjs [folder for screenshots] : the app in a phone-sized browser.
const assert = require("node:assert/strict"), http = require("node:http"), fs = require("node:fs"), path = require("node:path");
const { chromium, devices } = require("playwright");
const ROOT = path.join(__dirname, ".."), OUT = process.argv[2];
const TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]).replace(/^\/topik-app/, ""); if (p === "/") p = "/index.html";
  fs.readFile(path.join(ROOT, p), (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": TYPE[path.extname(p)] || "text/plain" }); r.end(e ? "" : d); });
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/topik-app/`;
  const browser = await chromium.launch();
  const errors = [];
  const { defaultBrowserType, ...phone } = devices["iPhone 13"];
  const shot = (p, n) => OUT && p.screenshot({ path: path.join(OUT, n + ".png") });
  async function open(colorScheme, installed = true) {
    const c = await browser.newContext({ ...phone, colorScheme, permissions: ["clipboard-read", "clipboard-write"] });
    if (installed) await c.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
    const p = await c.newPage();
    p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    await p.goto(url); return [c, p];
  }
  const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "wider than the screen");

  const [c0, p0] = await open("light", false);
  await p0.getByText("Add to Home Screen").waitFor(); await fits(p0); await shot(p0, "0-safari"); await c0.close();

  const [c, p] = await open("light");
  await p.getByText("0 days", { exact: true }).waitFor(); await fits(p); await shot(p, "1-home");
  assert.equal(await p.locator("#save").count(), 0, "Save must wait for the goal");
  await p.click("#learn");
  for (let i = 0; i < 5; i++) {
    await p.click("#listen"); await p.click("#show"); await fits(p); if (i === 0) await shot(p, "2-word");
    await p.click(i < 2 ? "#rusty" : "#known");
  }
  await p.getByText("1 day", { exact: true }).waitFor(); await shot(p, "3-done");
  const href = await p.getAttribute("#save", "href");
  assert.match(href, /^scriptable:\/\/\/run\/TopikWidget\?v=1&s=1&f=0&l=\d+&z=-?\d+&h=1000000&w=2&lv=1&r=\d+\.\d+$/);
  await p.click("#learn"); await p.click("#show"); await p.click("#known"); await p.click("#home");
  await p.getByText("1 day", { exact: true }).waitFor();

  await p.click("#test"); await fits(p); if (OUT) await p.screenshot({ path: path.join(OUT, "4-test.png"), fullPage: true });
  await p.waitForTimeout(300); await p.click("#script"); await p.getByText("Script copied").waitFor();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), fs.readFileSync(path.join(ROOT, "TopikWidget.js"), "utf8"));
  await p.click("#code"); await p.getByText("Code copied").waitFor();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), "TOPIK:" + href.split("?")[1]);

  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await c.setOffline(true); server.closeAllConnections(); await new Promise(r => server.close(r));
  await p.reload(); await p.getByText("1 day", { exact: true }).waitFor();
  await p.click("#learn"); await p.click("#show"); await p.locator(".ex").waitFor();
  await c.close();
  await new Promise(r => server.listen(Number(new URL(url).port), r));

  const [, d] = await open("dark"); await d.locator("#learn").waitFor(); await shot(d, "5-dark-home");
  await d.click("#learn"); await d.click("#show"); await shot(d, "6-dark-word");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed: install page, goal, streak, save link, copy, offline, dark mode");
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
