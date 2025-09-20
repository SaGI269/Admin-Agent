const express = require('express');
const bcrypt = require('bcryptjs');
const Agent = require('../Models/Agent');
const router = express.Router();

// GET all agents
router.get('/', async (req, res) => {
  try {
    const agents = await Agent.find().select('-password');
    res.json(agents);
  } catch (err) {
    console.error('Fetch agents error:', err);
    res.status(500).json({ msg: 'Failed to fetch agents' });
  }
});

// POST new agent
router.post('/', async (req, res) => {
  try {
    const { name, email, mobile, password } = req.body;
    const existingAgent = await Agent.findOne({ email });
    if (existingAgent) return res.status(400).json({ msg: 'Agent already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const agent = new Agent({ name, email, mobile, password: hashedPassword });
    await agent.save();

    res.status(201).json({ msg: 'Agent added successfully' });
  } catch (err) {
    console.error('Add agent error:', err);
    res.status(500).json({ msg: 'Failed to add agent' });
  }
});

module.exports = router;
