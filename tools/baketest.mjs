// short diagnostic bake: node tools/baketest.mjs <query> ; result is written to public/baked
import { open } from './browser.mjs'; const { done } = await open(`http://127.0.0.1:5199/dev.html?bake=0.03&b=${process.argv[3] || 2}&save${process.argv[2] || ''}`, { timeout: 60000 }); done(); process.exit(0);
