const path = require('path');

function fileFilter(req, file, cb) {
  if (!file) return cb(new Error('No file provided'), false);
  const ext = path.extname(file.originalname || '').toLowerCase();
  if(['.csv','.xlsx','.xls'].includes(ext)){
    cb(null, true);
  } else {
    cb(new Error('Invalid file type'), false);
  }
}

module.exports = fileFilter;
