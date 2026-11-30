// server.js

const express = require('express');
const proxyMiddleware = require('http-proxy-middleware'); // <-- Renamed the variable!
// ...
app.use('/', proxyMiddleware({ /* config */ }));       // <-- Use the new name here!

const PORT = 3000; // The port your website/server will run on

// Global array to store all the intercepted traffic logs (this is our temporary database)
global.trafficHistory = []; 

/**
 * Logs the request details and pushes them into the global history array.
 */
function logTraffic(req, res) {
    const entry = {
        timestamp: new Date(),
        url: req.url,
        method: req.method,
        ip: req.ip, // The IP address of the device making the request
        userAgent: req.headers['user-agent'], // Tells us what browser/device they are using
        body: null, // Will hold the POST data (search query)
        status: res.statusCode
    };

    // --- Capture Request Body (for POST requests like search forms) ---
    if (req.method === 'POST') {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
        });
        req.on('end', () => {
            entry.body = body; // Store the full request body when it finishes
            // Push the completed entry into our history array
            if (!global.trafficHistory) global.trafficHistory = [];
            global.trafficHistory.push(entry);
        });
    } else {
         // For GET requests, push immediately since there's no complex body capture needed
        if (!global.trafficHistory) global.trafficHistory = [];
        global.trafficHistory.push(entry);
    }

    // --- Capture Response Finish (for status code logging) ---
    res.on('finish', () => {
        // The entry is already pushed in the req.on('end') or immediately above, 
        // but this confirms the response was successfully sent back!
    });
}


// ==================================================
// 1. SERVE STATIC FILES (The HTML Dashboard)
app.use(express.static('public')); // This tells Express to look inside the 'public' folder

// ==================================================
// 2. API ENDPOINT FOR FRONTEND LOGS
// When the dashboard asks for logs, it hits this route!
app.get('/api/logs', (req, res) => {
    console.log(`\n[API CALL] Frontend requested traffic log data.`);
    res.json(global.trafficHistory); 
});


// ==================================================
// 3. THE PROXY MIDDLEWARE (The Interceptor)
app.use('/', httpProxy({
    target: 'https://jsonplaceholder.typicode.com', // <-- CHANGE THIS TO MONITOR A DIFFERENT SITE! (e.g., https://facebook.com)
    changeOrigin: true,         // Essential for making the target server think the request came from us
    pathRewrite: {             // Ensures that requests to / are correctly routed to the root of Google.com
        '^/': '/' 
    },
    onProxyReq: function(req, res) {
        // This function runs *before* the request is sent to Google.com
        logTraffic(req, res); // <-- THIS IS THE MAGIC! It logs the traffic immediately.
    }
}));

// ==================================================
// 4. START THE SERVER
app.listen(PORT, () => {
    console.log(`✅ MITM Proxy Server running at http://localhost:${PORT}`);
    console.log("-----------------------------------------");
    console.log("👉 The dashboard is ready! Open it in your browser.");
});
