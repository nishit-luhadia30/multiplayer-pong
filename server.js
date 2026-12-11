const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { Game, CONFIG } = require('./game');

const PORT = process.env.PORT || 3000;
const TICK_RATE = 60;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const io = new Server(server);

// One shared match for now: first connection is left, second is right.
const players = { left: null, right: null };
let game = null;
let loop = null;

function startLoop() {
  game = new Game();
  let last = Date.now();
  loop = setInterval(() => {
    const now = Date.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    game.step(dt);
    io.emit('state', game.snapshot());
  }, 1000 / TICK_RATE);
}

function stopLoop() {
  clearInterval(loop);
  loop = null;
  game = null;
}

io.on('connection', (socket) => {
  const side = !players.left ? 'left' : !players.right ? 'right' : null;
  if (!side) {
    socket.emit('full');
    socket.disconnect(true);
    return;
  }
  players[side] = socket.id;
  socket.emit('joined', { side, config: CONFIG });

  if (players.left && players.right) startLoop();

  socket.on('input', (dir) => {
    if (game) game.setInput(side, dir);
  });

  socket.on('disconnect', () => {
    players[side] = null;
    stopLoop();
    io.emit('opponent-left');
  });
});

server.listen(PORT, () => {
  console.log(`Pong server listening on http://localhost:${PORT}`);
});
