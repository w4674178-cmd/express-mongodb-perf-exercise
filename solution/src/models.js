const mongoose = require('mongoose');

// Reference solution: indexes match the query shapes used by the routes.
// - list by status, newest first      -> { status: 1, createdAt: -1 }
// - list by assignee, newest first    -> { assigneeId: 1, createdAt: -1 }
// - keyword search (+status)          -> denormalized keywords index
// - stats aggregation by status       -> covered by the status index prefix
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
ticketSchema.index({ status: 1, createdAt: -1 });
ticketSchema.index({ assigneeId: 1, createdAt: -1 });
ticketSchema.index({ keywords: 1, status: 1, createdAt: -1 });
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
