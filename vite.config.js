import { defineConfig } from 'vite';
import fs from 'node:fs'; import path from 'node:path';
// dev-only endpoint: the in-browser path tracer posts its baked lightmaps here
const save = { name: 'bake-save', configureServer(s) { s.middlewares.use('/__save', (req, res) => { const f = path.basename(new URL(req.url, 'http://x').searchParams.get('f') || ''); if (req.method !== 'POST' || !/^[\w.-]+$/.test(f)) { res.statusCode = 400; return res.end(); } const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => { fs.writeFileSync(path.join('public/baked', f), Buffer.concat(c)); res.end('ok'); }); }); } };
export default defineConfig({ base: './', plugins: [save], server: { port: 5199, strictPort: true, watch: { ignored: ['**/public/baked/**'] } }, build: { target: 'es2022', chunkSizeWarningLimit: 4000 }, worker: { format: 'es' } });
