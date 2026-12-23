import p from 'puppeteer-core';
// One warm headless Chrome is shared by all tooling (node tools/browser.mjs starts it); captures just attach to it.
const PORT = 9377;
const exe = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu', '--disable-gpu-watchdog', '--disable-domain-blocking-for-3d-apis', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];
export async function attach() { return p.connect({ browserURL: `http://127.0.0.1:${PORT}`, protocolTimeout: 600000, defaultViewport: null }); }
// reuse=true keeps an already loaded page for the same url
export async function open(url, { w = 1600, h = 900, reuse = false, ready = 'window.READY', timeout = 60000 } = {}) {
  const b = await attach(); let g = reuse ? (await b.pages()).find((q) => q.url() === url) : null; const fresh = !g;
  if (fresh) { for (const q of await b.pages()) if (q.url().startsWith('http')) await q.close(); g = await b.newPage(); }
  g.on('console', (m) => { const t = m.text(); if (!/\[vite\]|DevTools/.test(t)) console.log('[' + m.type() + ']', t.slice(0, 1200)); }); g.on('pageerror', (e) => console.log('[pageerror]', (e.stack || e.message || String(e)).slice(0, 1200)));
  await g.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  if (fresh) g.goto(url, { waitUntil: 'domcontentloaded', timeout }).catch((e) => console.log('goto', e.message));
  if (ready) { await g.waitForFunction(`(${ready})||window.FAILED`, { timeout, polling: 200 }); const e = await g.evaluate('window.FAILED'); if (e) { console.log('PAGE FAILED:', e); b.disconnect(); process.exit(1); } }
  return { b, g, done: () => b.disconnect() };
}
if (process.argv[1]?.endsWith('browser.mjs')) { const b = await p.launch({ executablePath: exe, headless: 'new', args: [...args, `--remote-debugging-port=${PORT}`], protocolTimeout: 600000 }); console.log('browser up', b.wsEndpoint()); b.on('disconnected', () => process.exit(0)); setInterval(() => {}, 1e6); }
