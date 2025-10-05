const fs = require('fs');
const path = require('path');

// Delete the database file to force recreation with new schema
const dbPath = path.join(__dirname, 'monitoring.db');

if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    console.log('Database file deleted. It will be recreated with the new schema on next server start.');
} else {
    console.log('Database file does not exist. It will be created with the new schema on next server start.');
}

console.log('Please restart the server to create the database with the updated schema.');
