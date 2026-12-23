import { open } from './browser.mjs';
const [, , out, viewsArg, query = '', mode = ''] = process.argv; const views = JSON.parse(viewsArg);
const { g, done } = await open('http://127.0.0.1:5199/dev.html' + query, { reuse: mode === 'reuse' });
let i = 0; for (const v of views) { await g.evaluate((v) => window.view(...v), v); await g.screenshot({ path: `${out}/d${i++}.png` }); } done(); process.exit(0);
