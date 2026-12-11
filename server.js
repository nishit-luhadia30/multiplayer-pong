const path = require('path');
const http = require('http');
const express = require('express');

const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Pong server listening on http://localhost:${PORT}`);
});
