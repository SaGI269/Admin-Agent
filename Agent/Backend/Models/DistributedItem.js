const mongoose = require('mongoose');

const DistributedItemSchema = new mongoose.Schema({
  agent: { type: mongoose.Schema.Types.ObjectId, ref: 'Agent', required: true },
  firstName: { type: String, required: true },
  phone: { type: String, required: true },
  notes: { type: String },
  sourceFileName: { type: String } // optional
}, { timestamps: true });

module.exports = mongoose.model('DistributedItem', DistributedItemSchema);
