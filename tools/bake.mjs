// node tools/bake.mjs [quality]          the first carriage
// node tools/bake.mjs hollow [quality]   the second carriage, then the light that comes through its open doors
// (needs `npm run dev` and `node tools/browser.mjs` running; the passes run one after the other because each one fills the graphics card)
import { open } from './browser.mjs'; const a = process.argv.slice(2), hollow = a[0] === 'hollow'; if (hollow) a.shift();
const bake = async (query) => { const { done } = await open(`http://127.0.0.1:5199/dev.html?${query}&save`, { timeout: 570000 }); await done(); };
if (hollow) { const q = a[0] || '0.8'; await bake(`carriage=2&bake=${q}&b=4`); await bake(`carriage=2&bake=${a[0] || '1'}&pass=door`); } else await bake(`bake=${a[0] || '1'}&b=4`);
process.exit(0);
