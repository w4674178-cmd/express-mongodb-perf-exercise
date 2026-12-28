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

app.get('/health', (req, res) => res.json({ ok: true }));

// Slow paths in this initial workspace:
// - no indexes: status/assignee filters + createdAt sort scan the collection
// - keyword search is an unanchored case-insensitive regex on title
// - enrichment is N+1: two sequential queries per ticket on the page
// - full documents (description + history) are loaded, then thrown away
app.get('/tickets', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize || '20', 10)));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.assigneeId) filter.assigneeId = parseInt(req.query.assigneeId, 10);
  if (req.query.q) filter.title = { $regex: req.query.q, $options: 'i' };

  const total = await Ticket.countDocuments(filter);
  const tickets = await Ticket.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean();

  const items = [];
  for (const t of tickets) {
    const technician = await Technician.findById(t.assigneeId).lean();
    const asset = await Asset.findById(t.assetId).lean();
    items.push(listItem(t, technician, asset));
  }
  res.json({ items, page, pageSize, total });
});

app.get('/tickets/:id', async (req, res) => {
  const t = await Ticket.findById(parseInt(req.params.id, 10)).lean();
  if (!t) return res.status(404).json({ error: 'ticket not found' });
  const technician = await Technician.findById(t.assigneeId).lean();
  const asset = await Asset.findById(t.assetId).lean();
  res.json({ ...listItem(t, technician, asset), description: t.description, resolutionHours: t.resolutionHours });
});

// Slow: loads every ticket (full documents) into memory and aggregates in JS,
// on every single request. No caching.
app.get('/stats/summary', async (req, res) => {
  const tickets = await Ticket.find({}).lean();
  const byStatus = {};
  const byPriority = {};
  let resolutionSum = 0;
  let resolutionCount = 0;
  for (const t of tickets) {
    byStatus[t.status] = (byStatus[t.status] || 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] || 0) + 1;
    if (t.resolutionHours != null) {
      resolutionSum += t.resolutionHours;
      resolutionCount++;
    }
  }
  res.json({
    total: tickets.length,
    byStatus,
    byPriority,
    avgResolutionHours: resolutionCount ? Math.round((resolutionSum / resolutionCount) * 100) / 100 : null,
  });
});

async function main() {
  await connect();
  await seedIfEmpty(models);
  const port = parseInt(process.env.PORT || '3000', 10);
  app.listen(port, () => console.log(`tickets backend listening on http://localhost:${port}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
