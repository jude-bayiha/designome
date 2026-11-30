const path = require('node:path');

exports.chromium = {
  executablePath: () => path.join(__dirname, 'chromium'),
};
