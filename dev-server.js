const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static('public'));

// Handle all routes by serving index.html (for SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Development server running on:`);
    console.log(`  HTTP:  http://localhost:${PORT}`);
    console.log(`  HTTP:  http://127.0.0.1:${PORT}`);
    console.log(`  Local: http://0.0.0.0:${PORT}`);
    console.log('');
    console.log('For Safari HTTPS issues, use:');
    console.log(`  http://127.0.0.1:${PORT}`);
    console.log('');
    console.log('Press Ctrl+C to stop the server');
});
