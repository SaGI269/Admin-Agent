const express = require('express');
const router = express.Router();
const multer = require('multer');
const csv = require('csvtojson');
const XLSX = require('xlsx');
const path = require('path');

const uploadFilter = require('../middleware/uploadValidator');
const auth = require('../middleware/auth');
const Agent = require('../Models/Agent');
const DistributedItem = require('../Models/DistributedItem');

const storage = multer.memoryStorage();
const fileFilter = require('../middleware/uploadValidator');

const upload = multer({
  dest: 'uploads/',
  fileFilter
});

router.post('/', auth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'File required' });
  const ext = path.extname(req.file.originalname).toLowerCase();
  let rows = [];
  try {
    if (ext === '.csv') {
      rows = await csv({ ignoreEmpty: true, trim: true }).fromString(req.file.buffer.toString());
    } else if (ext === '.xlsx' || ext === '.xls') {
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    } else {
      return res.status(400).json({ message: 'Unsupported file type' });
    }

    // Normalize and validate columns
    // Accept columns: FirstName, Phone, Notes (case-insensitive)
    const normalized = rows.map((r, i) => {
      const keys = Object.keys(r);
      // try to map common variations
      const firstName = r.FirstName ?? r.firstName ?? r.firstname ?? r['Name'] ?? r['name'] ?? '';
      const phone = r.Phone ?? r.phone ?? r['Phone Number'] ?? r['phoneNumber'] ?? r['mobile'] ?? '';
      const notes = r.Notes ?? r.notes ?? r['Note'] ?? r['Comments'] ?? '';
      return { firstName: (firstName+'').toString().trim(), phone: (phone+'').toString().trim(), notes: (notes+'').toString().trim(), rowIndex: i+1 };
    });

    // Validate format: each row must have firstName and phone
    const invalid = normalized.filter(x => !x.firstName || !x.phone);
    if (invalid.length) {
      return res.status(400).json({
        message: 'CSV/XLSX validation failed — missing firstName or phone on some rows',
        invalidRows: invalid.map(x => x.rowIndex).slice(0, 20)
      });
    }

    // fetch agents (exactly 5 required by spec). If less than 5 present, return error.
    const agents = await Agent.find().limit(5);
    if (agents.length < 5) {
      return res.status(400).json({ message: 'At least 5 agents must exist before distributing lists' });
    }
    // Use first 5 agents. If more exist, we only distribute to first 5.
    const targetAgents = agents.slice(0,5);

    // Clear previous distributed items if you want (optional) - not doing automatic clear here.
    // Distribution algorithm:
    const total = normalized.length;
    const base = Math.floor(total / 5);
    const rem = total % 5;

    // Prepare buckets: each agent gets base, first rem agents get +1
    const assignments = [];
    let idx = 0;
    for (let i = 0; i < 5; i++) {
      const count = base + (i < rem ? 1 : 0);
      const items = normalized.slice(idx, idx + count);
      idx += count;
      assignments.push({ agent: targetAgents[i], items });
    }

    // Save to DB: create DistributedItem documents
    const bulk = [];
    assignments.forEach(a => {
      a.items.forEach(item => {
        bulk.push({
          agent: a.agent._id,
          firstName: item.firstName,
          phone: item.phone,
          notes: item.notes,
          sourceFileName: req.file.originalname
        });
      });
    });

    // Insert many
    await DistributedItem.insertMany(bulk);

    // Build a summary object to return
    const summary = assignments.map(a => ({
      agentId: a.agent._id,
      agentName: a.agent.name,
      assigned: a.items.length
    }));

    res.json({ message: 'Distributed successfully', total, summary });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET /api/upload/assigned - list distributed items grouped by agent
router.get('/assigned', auth, async (req, res) => {
  try {
    const DistributedItem = require('../Models/DistributedItem');
    const agents = await Agent.find().limit(5);
    const result = [];
    for (const agent of agents.slice(0,5)) {
      const items = await DistributedItem.find({ agent: agent._id }).select('-__v').lean();
      result.push({ agent: { id: agent._id, name: agent.name, email: agent.email, mobile: agent.mobile }, items });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
