// Runs the server with a CPU and stall meter: node scripts/load.js (port 3001)
import { monitorEventLoopDelay } from 'node:perf_hooks'; process.env.PORT ??= '3001'; await import('../server/index.js');
const h = monitorEventLoopDelay({ resolution: 5 }); h.enable(); let c = process.cpuUsage(), t = performance.now();
setInterval(() => { const u = process.cpuUsage(c), n = performance.now(); console.log(`server cpu ${((u.user + u.system) / 10 / (n - t)).toFixed(1)}%  stall p99 ${(h.percentile(99) / 1e6).toFixed(0)}ms max ${(h.max / 1e6).toFixed(0)}ms  mem ${(process.memoryUsage().rss / 1e6).toFixed(0)}MB`); c = process.cpuUsage(); t = n; h.reset(); }, 10000);
