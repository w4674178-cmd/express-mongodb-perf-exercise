const express = require('express');
const { connect } = require('./db');
const models = require('./models');
const { seedIfEmpty } = require('./seed');

const { Ticket, Technician, Asset } = models;
const app = express();
app.use(express.json());

function listItem(t, technician, asset) {
  return {
    id: t._id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    assigneeId: t.assigneeId,
    assigneeName: technician ? technician.name : null,
    assetId: t.assetId,
    assetName: asset ? asset.name : null,
    createdAt: t.createdAt,
  };
}

// Batch enrichment: 2 queries per page, not 2 per ticket.
async function enrich(tickets) {
  const technicianIds = [...new Set(tickets.map((t) => t.assigneeId))];
  const assetIds = [...new Set(tickets.map((t) => t.assetId))];
  const [technicians, assets] = await Promise.all([
    Technician.find({ _id: { $in: technicianIds } }).lean(),
    Asset.find({ _id: { $in: assetIds } }).lean(),
  ]);
  const techById = new Map(technicians.map((d) => [d._id, d]));
  const assetById = new Map(assets.map((d) => [d._id, d]));
  return tickets.map((t) => listItem(t, techById.get(t.assigneeId), assetById.get(t.assetId)));
}

// Totals change rarely; cache counts 30s (list pages themselves are not
// cached, so different pages still hit the indexes).
const countCache = new Map();
async function cachedCount(filter) {
  const key = JSON.stringify(filter);
  const hit = countCache.get(key);
  if (hit && Date.now() - hit.at < 30000) return hit.total;
  const total = await Ticket.countDocuments(filter);
  countCache.set(key, { total, at: Date.now() });
  return total;
}

app.get('/health', (req, res) => res.json({ ok: true }));

app.get('/tickets', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize || '20', 10)));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.assigneeId) filter.assigneeId = parseInt(req.query.assigneeId, 10);
  // Keyword search via the denormalized keywords index (whole-word),
  // instead of an unanchored regex scan over titles.
  if (req.query.q) filter.keywords = req.query.q.toLowerCase();

  const [total, tickets] = await Promise.all([
    cachedCount(filter),
    Ticket.find(filter)
      .select('-description -history') // projection: skip heavy fields
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
  ]);
  res.json({ items: await enrich(tickets), page, pageSize, total });
});

app.get('/tickets/:id', async (req, res) => {
  const t = await Ticket.findById(parseInt(req.params.id, 10)).select('-history').lean();
  if (!t) return res.status(404).json({ error: 'ticket not found' });
  const [item] = await enrich([t]);
  res.json({ ...item, description: t.description, resolutionHours: t.resolutionHours });
});

// Aggregation in MongoDB (not in JS) + 30s in-process cache.
let statsCache = null;
let statsCacheAt = 0;
app.get('/stats/summary', async (req, res) => {
  if (statsCache && Date.now() - statsCacheAt < 30000) return res.json(statsCache);
  const [byStatusRows, byPriorityRows, totals] = await Promise.all([
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Ticket.aggregate([
      { $group: { _id: null, total: { $sum: 1 }, avgResolutionHours: { $avg: '$resolutionHours' } } },
    ]),
  ]);
  const byStatus = {};
  for (const r of byStatusRows) byStatus[r._id] = r.count;
  const byPriority = {};
  for (const r of byPriorityRows) byPriority[r._id] = r.count;
  const avg = totals[0] ? totals[0].avgResolutionHours : null;
  statsCache = {
    total: totals[0] ? totals[0].total : 0,
    byStatus,
    byPriority,
    avgResolutionHours: avg == null ? null : Math.round(avg * 100) / 100,
  };
  statsCacheAt = Date.now();
  res.json(statsCache);
});

async function main() {
  await connect();
  await seedIfEmpty(models);
  await Ticket.createIndexes();
  const port = parseInt(process.env.PORT || '3000', 10);
  app.listen(port, () => console.log(`tickets backend listening on http://localhost:${port}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
