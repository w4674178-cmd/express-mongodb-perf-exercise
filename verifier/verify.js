// Zero-dependency verifier. Usage: node verifier/verify.js initial|solution
// Starts the target backend (in-memory MongoDB, seeded deterministically),
// then checks functionality, regression (response shapes) and performance.
// Exit 0 = PASS, 1 = FAIL. The initial workspace must FAIL the performance
// checks; any correct optimization (indexes, batching, caching, aggregation
// in MongoDB, ...) must PASS. Thresholds sit far from both sides' timings.
const { spawn } = require('child_process');
const path = require('path');

const target = process.argv[2];
if (!['initial', 'solution'].includes(target)) {
  console.error('usage: node verifier/verify.js initial|solution');
  process.exit(2);
}
const dir = path.join(__dirname, '..', target);
const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}`;

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
  ok ? passed++ : failed++;
}
async function get(p) {
  const start = Date.now();
  const res = await fetch(base + p);
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body, ms: Date.now() - start };
}
function median(nums) {
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}
async function medianMs(paths) {
  const samples = [];
  for (const p of paths) samples.push((await get(p)).ms);
  return { median: median(samples), samples };
}

async function main() {
  console.log(`target: ${target} (${target}/src/server.js)`);
  const child = spawn('node', ['src/server.js'], {
    cwd: dir,
    env: { ...process.env, PORT: String(port), MONGO_URI: '', MONGODB_URI: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true, // own process group so mongod is cleaned up too
  });
  let bootLog = '';
  child.stdout.on('data', (d) => (bootLog += d));
  child.stderr.on('data', (d) => (bootLog += d));
  try {
    let healthy = false;
    for (let i = 0; i < 240; i++) {
      try {
        const r = await get('/health');
        if (r.status === 200 && r.body.ok) { healthy = true; break; }
      } catch {}
      await new Promise((r) => setTimeout(r, 500));
    }
    check('backend starts and /health responds', healthy, bootLog.trim().split('\n').pop() || '');
    if (!healthy) throw new Error('backend did not start');

    // --- functionality ---
    const page1 = await get('/tickets?page=1&pageSize=20');
    check('GET /tickets default page: 20 items, total 120000',
      page1.body.items?.length === 20 && page1.body.total === 120000,
      `items=${page1.body.items?.length} total=${page1.body.total}`);
    const page2 = await get('/tickets?page=2&pageSize=20');
    const ids1 = new Set(page1.body.items.map((t) => t.id));
    check('pagination: page 2 disjoint from page 1, total stable',
      page2.body.items.every((t) => !ids1.has(t.id)) && page2.body.total === 120000);
    const sorted = page1.body.items.every((t, i, a) => i === 0 || a[i - 1].createdAt >= t.createdAt);
    check('list sorted by createdAt descending', sorted);

    const open = await get('/tickets?status=open&pageSize=20');
    check('filter status=open: total 30000, all items match',
      open.body.total === 30000 && open.body.items.every((t) => t.status === 'open'),
      `total=${open.body.total}`);
    const urgent = await get('/tickets?priority=urgent&pageSize=20');
    check('filter priority=urgent: total 30000, all items match',
      urgent.body.total === 30000 && urgent.body.items.every((t) => t.priority === 'urgent'),
      `total=${urgent.body.total}`);
    const assignee = await get('/tickets?assigneeId=7&pageSize=20');
    check('filter assigneeId=7: total 600, all items match',
      assignee.body.total === 600 && assignee.body.items.every((t) => t.assigneeId === 7 && t.assigneeName === 'Technician 7'),
      `total=${assignee.body.total}`);
    const search = await get('/tickets?q=pump&pageSize=20');
    check('keyword search q=pump matches titles',
      search.body.total === 15000 && search.body.items.every((t) => t.title.includes('pump')),
      `total=${search.body.total}`);
    const searchOpen = await get('/tickets?q=pump&status=open&pageSize=20');
    check('keyword + status filter combined',
      searchOpen.body.items.every((t) => t.title.includes('pump') && t.status === 'open') && searchOpen.body.total > 0,
      `total=${searchOpen.body.total}`);

    const detail = await get('/tickets/1');
    check('GET /tickets/1 detail correct',
      detail.status === 200 && detail.body.id === 1 && typeof detail.body.description === 'string',
      JSON.stringify({ id: detail.body.id, title: detail.body.title, status: detail.body.status }));
    const missing = await get('/tickets/999999');
    check('GET /tickets/999999 returns 404', missing.status === 404, `status=${missing.status}`);

    const stats = await get('/stats/summary');
    const statusSum = Object.values(stats.body.byStatus || {}).reduce((a, b) => a + b, 0);
    check('GET /stats/summary totals consistent',
      stats.body.total === 120000 && statusSum === 120000 &&
      stats.body.byStatus.open === 30000 && stats.body.avgResolutionHours > 0,
      `total=${stats.body.total} avgResolutionHours=${stats.body.avgResolutionHours}`);

    // --- regression: response shapes must not change ---
    const itemKeys = Object.keys(page1.body.items[0]).sort().join(',');
    check('regression: ticket item field set unchanged',
      itemKeys === 'assetId,assetName,assigneeId,assigneeName,createdAt,id,priority,status,title', itemKeys);
    const envelopeKeys = Object.keys(page1.body).sort().join(',');
    check('regression: page envelope field set unchanged',
      envelopeKeys === 'items,page,pageSize,total', envelopeKeys);
    const statsKeys = Object.keys(stats.body).sort().join(',');
    check('regression: stats field set unchanged',
      statsKeys === 'avgResolutionHours,byPriority,byStatus,total', statsKeys);

    // --- performance (distinct pages so a cache-only fix cannot pass;
    // median of 5 so a single load spike cannot flip the result) ---
    await get('/tickets?status=open&page=1&pageSize=100'); // warmup
    const byStatus = await medianMs([1, 2, 3, 4, 5].map((p) => `/tickets?status=open&page=${p}&pageSize=100`));
    check('performance: status filter pageSize=100 median latency < 80ms (index + batch enrichment)',
      byStatus.median < 80, `median=${byStatus.median}ms samples=${byStatus.samples.join('/')}`);
    const bySearch = await medianMs([1, 2, 3, 4, 5].map((p) => `/tickets?q=pump&status=open&page=${p}&pageSize=100`));
    check('performance: keyword search pageSize=100 median latency < 80ms (keyword index, no regex scan)',
      bySearch.median < 80, `median=${bySearch.median}ms samples=${bySearch.samples.join('/')}`);
    const byAssignee = await medianMs([1, 2, 3, 4, 5].map((p) => `/tickets?assigneeId=7&page=${p}&pageSize=100`));
    check('performance: assignee filter pageSize=100 median latency < 80ms',
      byAssignee.median < 80, `median=${byAssignee.median}ms samples=${byAssignee.samples.join('/')}`);
    const statsPerf = await medianMs(['/stats/summary', '/stats/summary', '/stats/summary']);
    check('performance: stats summary median latency < 200ms (aggregation/cache, no full load)',
      statsPerf.median < 200, `median=${statsPerf.median}ms samples=${statsPerf.samples.join('/')}`);
  } finally {
    try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  console.log(failed === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
