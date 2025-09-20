const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Admin = require('../Models/Admin');

mongoose.connect('mongodb://localhost:27017/admin', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

async function createAdmin() {
  try {
    const existing = await Admin.findOne({ username: 'admin@example.com' });
    if (existing) return console.log('Admin already exists');

    const hashedPassword = await bcrypt.hash('admin123', 10);
    const admin = new Admin({ username: 'admin@example.com', password: hashedPassword });
    await admin.save();
    console.log('Admin created successfully!');
  } catch (err) {
    console.error('Error creating admin:', err);
  } finally {
    mongoose.disconnect();
  }
}

createAdmin();
