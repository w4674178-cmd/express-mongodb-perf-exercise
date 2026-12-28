const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Two ways to run:
// 1. MONGODB_URI (or MONGO_URI) set   -> use that MongoDB (see ../../docker-compose.yml).
// 2. neither set -> start an in-memory MongoDB (mongodb-memory-server),
//    so `npm install && npm start` works with no external services.
async function connect() {
  let uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    // Keep the data dir inside the project: the OS temp dir can be a small
    // tmpfs where index creation fails for lack of free space.
    const dbPath = path.join(__dirname, '..', '.mongo-data');
    fs.mkdirSync(dbPath, { recursive: true });
    const server = await MongoMemoryServer.create({ instance: { dbPath } });
    uri = server.getUri();
    console.log('using in-memory MongoDB');
  }
  await mongoose.connect(uri);
  return uri;
}

module.exports = { connect };
