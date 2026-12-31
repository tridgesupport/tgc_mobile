// Adds the Firebase file when it is there (never committed). Without it the app builds, but push and ringing do not work.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => fs.existsSync(path.join(__dirname, 'google-services.json'))
  ? { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } }
  : config;
