// Room bookkeeping. Each room has a 4-letter code, up to two players
// (left and right) and its own Game + tick loop.

const { Game } = require('./game');

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, easy to read out loud
const TICK_RATE = 60;

class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
  }

  newCode() {
    let code;
    do {
      code = Array.from({ length: 4 }, () =>
        CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  create() {
    const code = this.newCode();
    const room = { code, players: { left: null, right: null }, game: null, loop: null, rematch: new Set() };
    this.rooms.set(code, room);
    return room;
  }

  get(code) {
    return this.rooms.get(String(code || '').trim().toUpperCase());
  }

  // Returns the side the socket got, or an error string.
  join(room, socket) {
    const side = !room.players.left ? 'left' : !room.players.right ? 'right' : null;
    if (!side) return { error: 'That room is already full.' };
    room.players[side] = socket.id;
    socket.join(room.code);
    socket.data.roomCode = room.code;
    socket.data.side = side;
    return { side };
  }

  // Called after the joining socket has had its ack, so the client already
  // knows its room and side when 'waiting' or 'start' arrives.
  afterJoin(room) {
    if (room.players.left && room.players.right) this.start(room);
    else this.io.to(room.code).emit('waiting', { code: room.code });
  }

  leave(socket) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room) return;
    const side = socket.data.side;
    if (room.players[side] === socket.id) room.players[side] = null;
    socket.leave(room.code);
    socket.data.roomCode = null;
    socket.data.side = null;
    this.stop(room);
    room.rematch.clear();
    if (!room.players.left && !room.players.right) {
      this.rooms.delete(room.code);
    } else {
      this.io.to(room.code).emit('opponent-left', { code: room.code });
    }
  }

  start(room) {
    this.stop(room);
    room.rematch.clear();
    room.game = new Game();
    this.io.to(room.code).emit('start');
    let last = Date.now();
    let tick = 0;
    room.loop = setInterval(() => {
      const now = Date.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      room.game.step(dt);
      tick += 1;
      // The tick number lets clients (and the test) line up snapshots.
      this.io.to(room.code).emit('state', { tick, ...room.game.snapshot() });
      if (room.game.winner) this.finish(room);
    }, 1000 / TICK_RATE);
  }

  // Freeze the match on the final score and wait for both players to
  // ask for a rematch.
  finish(room) {
    clearInterval(room.loop);
    room.loop = null;
    const { winner, score } = room.game;
    room.game = null;
    room.rematch.clear();
    this.io.to(room.code).emit('game-over', { winner, score });
  }

  requestRematch(socket) {
    const room = this.rooms.get(socket.data.roomCode);
    if (!room || room.loop || !room.players.left || !room.players.right) return;
    room.rematch.add(socket.data.side);
    if (room.rematch.size === 2) this.start(room);
    else this.io.to(room.code).emit('rematch-pending', { side: socket.data.side });
  }

  stop(room) {
    if (room.loop) clearInterval(room.loop);
    room.loop = null;
    room.game = null;
  }

  input(socket, dir) {
    const room = this.rooms.get(socket.data.roomCode);
    if (room && room.game) room.game.setInput(socket.data.side, dir);
  }
}

module.exports = { RoomManager };
