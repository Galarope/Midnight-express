import p from 'puppeteer-core';
const b=await p.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu','--force_high_performance_gpu']});
const g=await b.newPage();
console.log(await g.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl2');const e=c.getExtension('WEBGL_debug_renderer_info');return [c.getParameter(e.UNMASKED_RENDERER_WEBGL),c.getParameter(c.MAX_TEXTURE_SIZE),c.getParameter(c.MAX_DRAW_BUFFERS),c.getSupportedExtensions().join(' ')]}));
await b.close();
