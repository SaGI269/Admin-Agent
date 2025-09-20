const mongoose = require('mongoose');

const ListItemSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  phone: { type: String, required: true },
  notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('ListItem', ListItemSchema);
