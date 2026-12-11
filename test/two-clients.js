// End-to-end check with two simulated browser clients (socket.io-client).
// Starts the real server, plays a short match (first to 2) and checks that
// both players see exactly the same game state.
//
//   npm test

const { spawn } = require('child_process');
const path = require('path');
const assert = require('assert');
const { io } = require('socket.io-client');

const PORT = 3100 + Math.floor(Math.random() * 500);
const URL = `http://localhost:${PORT}`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const once = (socket, event, timeout = 5000) => new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error(`timed out waiting for '${event}'`)), timeout);
  socket.once(event, (data) => { clearTimeout(t); resolve(data); });
});
const emitAck = (socket, ...args) => new Promise((resolve) => socket.emit(...args, resolve));

function connect() {
  const s = io(URL, { transports: ['websocket'], forceNew: true });
  return once(s, 'connect').then(() => s);
}

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT, WIN_SCORE: '2' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));

  const sockets = [];
  try {
    const a = await connect();
    const b = await connect();
    sockets.push(a, b);

    // 1. Lobby: create, bad code, join.
    const created = await emitAck(a, 'create-room');
    assert.ok(created.ok && /^[A-Z]{4}$/.test(created.code), 'room created with a 4-letter code');
    assert.strictEqual(created.side, 'left');
    console.log(`ok  player A created room ${created.code} (left paddle)`);

    const bad = await emitAck(b, 'join-room', 'ZZZZ');
    assert.strictEqual(bad.ok, false);
    console.log('ok  unknown room code is rejected');

    const startA = once(a, 'start');
    const startB = once(b, 'start');
    const joined = await emitAck(b, 'join-room', created.code.toLowerCase());
    assert.ok(joined.ok, 'join with lower-case code works');
    assert.strictEqual(joined.side, 'right');
    await Promise.all([startA, startB]);
    console.log('ok  player B joined (right paddle) and both got start');

    // 2. A third player is turned away.
    const c = await connect();
    sockets.push(c);
    const full = await emitAck(c, 'join-room', created.code);
    assert.strictEqual(full.ok, false);
    c.close();
    console.log('ok  third player gets "room full"');

    // 3. Sync: record every state both clients receive for 1.5 seconds.
    const seen = { a: new Map(), b: new Map() };
    a.on('state', (s) => seen.a.set(s.tick, JSON.stringify(s)));
    b.on('state', (s) => seen.b.set(s.tick, JSON.stringify(s)));
    await wait(1500);
    const common = [...seen.a.keys()].filter((t) => seen.b.has(t));
    assert.ok(common.length > 60, `expected >60 shared ticks, got ${common.length}`);
    for (const t of common) assert.strictEqual(seen.a.get(t), seen.b.get(t), `tick ${t} differs`);
    const balls = new Set(common.map((t) => JSON.parse(seen.a.get(t)).ball.x));
    assert.ok(balls.size > 10, 'ball is moving');
    console.log(`ok  ${common.length} ticks received by both clients, all identical, ball moving`);

    // 4. Input from A moves only the left paddle, and B sees it.
    const before = JSON.parse(seen.b.get(Math.max(...seen.b.keys()))).paddles;
    a.emit('input', -1);
    await wait(400);
    a.emit('input', 0);
    await wait(100);
    const after = JSON.parse(seen.b.get(Math.max(...seen.b.keys()))).paddles;
    assert.ok(after.left < before.left - 50, `left paddle moved up on B's screen (${before.left} -> ${after.left})`);
    assert.strictEqual(after.right, before.right, 'right paddle did not move');
    console.log(`ok  A pressed up, B saw the left paddle go ${before.left} -> ${after.left}`);

    // 5. Play to the win condition (paddles idle, so points come quickly).
    const overA = once(a, 'game-over', 60000);
    const overB = once(b, 'game-over', 60000);
    const [resA, resB] = await Promise.all([overA, overB]);
    assert.deepStrictEqual(resA, resB);
    assert.ok(resA.score[resA.winner] === 2, 'winner reached WIN_SCORE');
    console.log(`ok  game over on both screens: ${resA.winner} wins ${resA.score.left}-${resA.score.right}`);

    // 6. Rematch needs both players.
    const pending = once(b, 'rematch-pending');
    a.emit('rematch');
    await pending;
    const restartA = once(a, 'start');
    const firstState = once(a, 'state');
    b.emit('rematch');
    await restartA;
    const s0 = await firstState;
    assert.deepStrictEqual(s0.score, { left: 0, right: 0 });
    console.log('ok  rematch after both players agreed, score reset to 0-0');

    // 7. Disconnect handling.
    const left = once(a, 'opponent-left');
    b.close();
    await left;
    console.log('ok  A is told when B disconnects');

    console.log('\nAll checks passed.');
  } finally {
    sockets.forEach((s) => s.close());
    server.kill();
  }
}

main().catch((err) => {
  console.error('FAIL', err.message);
  process.exit(1);
});
