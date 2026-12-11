const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const { CONFIG } = require('./game');
const { RoomManager } = require('./rooms');

const PORT = process.env.PORT || 3000;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const io = new Server(server);
const rooms = new RoomManager(io);

io.on('connection', (socket) => {
  socket.emit('config', CONFIG);

  socket.on('create-room', (ack) => {
    if (typeof ack !== 'function') return;
    rooms.leave(socket);
    const room = rooms.create();
    const { side } = rooms.join(room, socket);
    ack({ ok: true, code: room.code, side });
    rooms.afterJoin(room);
  });

  socket.on('join-room', (code, ack) => {
    if (typeof ack !== 'function') return;
    const room = rooms.get(code);
    if (!room) return ack({ ok: false, error: 'No room with that code.' });
    if (room.code === socket.data.roomCode) return ack({ ok: false, error: 'You are already in that room.' });
    rooms.leave(socket);
    const result = rooms.join(room, socket);
    if (result.error) return ack({ ok: false, error: result.error });
    ack({ ok: true, code: room.code, side: result.side });
    rooms.afterJoin(room);
  });

  socket.on('leave-room', () => rooms.leave(socket));
  socket.on('input', (dir) => rooms.input(socket, dir));
  socket.on('rematch', () => rooms.requestRematch(socket));
  socket.on('disconnect', () => rooms.leave(socket));
});

server.listen(PORT, () => {
  console.log(`Pong server listening on http://localhost:${PORT}`);
});
