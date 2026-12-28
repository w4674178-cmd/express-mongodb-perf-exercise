// Deterministic seed data: maintenance work orders (tickets).
// Same data in initial/ and solution/ so results are directly comparable.
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const KEYWORDS = ['pump', 'motor', 'valve', 'sensor', 'belt', 'compressor', 'filter', 'bearing'];
const ACTIONS = ['failure reported', 'inspection due', 'noise observed', 'leak detected', 'calibration needed'];
const TICKET_COUNT = 120000;
const TECHNICIAN_COUNT = 200;
const ASSET_COUNT = 500;
const BASE_TIME = Date.UTC(2025, 0, 1, 0, 0, 0);

function technicians() {
  const docs = [];
  for (let i = 1; i <= TECHNICIAN_COUNT; i++) {
    docs.push({ _id: i, name: `Technician ${i}`, team: `Team ${((i - 1) % 10) + 1}` });
  }
  return docs;
}

function assets() {
  const docs = [];
  for (let i = 1; i <= ASSET_COUNT; i++) {
    docs.push({ _id: i, name: `Asset ${i}`, site: `Plant ${((i - 1) % 5) + 1}` });
  }
  return docs;
}

function ticket(i) {
  const status = STATUSES[i % 4];
  const keyword = KEYWORDS[i % KEYWORDS.length];
  const action = ACTIONS[i % ACTIONS.length];
  const done = status === 'resolved' || status === 'closed';
  return {
    _id: i,
    title: `${keyword} ${action} on line ${(i % 40) + 1}`,
    keywords: [keyword, ...action.split(' ')],
    status,
    priority: PRIORITIES[Math.floor(i / 4) % 4],
    assigneeId: (i % TECHNICIAN_COUNT) + 1,
    assetId: (i % ASSET_COUNT) + 1,
    createdAt: new Date(BASE_TIME + i * 60000),
    resolutionHours: done ? (i % 72) + 1 : null,
    description: `Work order ${i}: ${keyword} ${action}. `.repeat(96),
    history: Array.from({ length: 20 }, (_, k) => ({
      at: new Date(BASE_TIME + i * 60000 + k * 3600000),
      note: `update ${k} for ticket ${i}: checked ${keyword}, recorded readings, awaiting parts if needed`,
    })),
  };
}

async function seedIfEmpty(models) {
  const { Ticket, Technician, Asset } = models;
  // countDocuments (not estimated): metadata counts are unreliable after
  // an unclean shutdown, which would re-seed and hit duplicate keys.
  if ((await Ticket.countDocuments()) > 0) return;
  await Technician.deleteMany({});
  await Asset.deleteMany({});
  await Technician.insertMany(technicians());
  await Asset.insertMany(assets());
  const batch = [];
  for (let i = 1; i <= TICKET_COUNT; i++) {
    batch.push(ticket(i));
    if (batch.length === 5000) {
      await Ticket.insertMany(batch);
      batch.length = 0;
    }
  }
  if (batch.length) await Ticket.insertMany(batch);
}

module.exports = { seedIfEmpty, TICKET_COUNT };
