const mongoose = require('mongoose');

// NOTE (initial workspace): no secondary indexes are defined anywhere.
// Every filtered/sorted query below is a collection scan.
const ticketSchema = new mongoose.Schema(
  {
    _id: Number,
    title: String,
    keywords: [String],
    status: String,
    priority: String,
    assigneeId: Number,
    assetId: Number,
    createdAt: Date,
    resolutionHours: Number,
    description: String,
    history: [{ at: Date, note: String }],
  },
  { versionKey: false }
);
const technicianSchema = new mongoose.Schema(
  { _id: Number, name: String, team: String },
  { versionKey: false }
);
const assetSchema = new mongoose.Schema(
  { _id: Number, name: String, site: String },
  { versionKey: false }
);

module.exports = {
  Ticket: mongoose.model('Ticket', ticketSchema),
  Technician: mongoose.model('Technician', technicianSchema),
  Asset: mongoose.model('Asset', assetSchema),
};
