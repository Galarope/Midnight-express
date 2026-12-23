// node tools/shot.mjs <outDir> '<json array of still() options>' [query] ; reuses the warm page when possible
import { open } from './browser.mjs'; import fs from 'node:fs';
const [, , out, arg, query = '', fresh = ''] = process.argv; const list = JSON.parse(arg); const url = 'http://127.0.0.1:5199/index.html?still&fixed&dev' + query; const [w, h] = (process.env.RES || '1600x900').split('x').map(Number);
const { g, done } = await open(url, { reuse: fresh !== 'fresh', w, h }); let i = 0; await new Promise((r) => setTimeout(r, 100));
for (const o of list) { await g.evaluate(async (o) => { if (o.scroll !== undefined) { await MX.still({ ...o, frames: 1 }); await MX.settle(); } if (o.bench) { await MX.still({ ...o, frames: 4 }); console.log('BENCH', o.name || '', JSON.stringify(MX.bench(40))); } const L = await MX.still(o); console.log('EXPO', o.name || '', L); }, o); const d = await g.evaluate(() => { MX.P.snapshot && 0; const c = document.getElementById('c'); MX.P.render(MX.cam, new MX.THREE.Matrix4(), 0, 1, .016); return c.toDataURL('image/jpeg', .93); }); fs.writeFileSync(`${out}/${o.name || 's' + i}.jpg`, Buffer.from(d.split(',')[1], 'base64')); i++; }
done(); process.exit(0);
