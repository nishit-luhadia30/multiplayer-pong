const socket = io();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const lobbyEl = document.getElementById('lobby');
const matchEl = document.getElementById('match');
const errorEl = document.getElementById('error');
const codeInput = document.getElementById('code');
const overEl = document.getElementById('over');
const resultEl = document.getElementById('result');
const rematchBtn = document.getElementById('rematch');

let config = null;
let mySide = null;
let roomCode = null;
let state = null;

function showLobby(message = '') {
  roomCode = null;
  mySide = null;
  state = null;
  matchEl.hidden = true;
  lobbyEl.hidden = false;
  errorEl.textContent = message;
}

function enterRoom(res) {
  if (!res.ok) {
    errorEl.textContent = res.error;
    return;
  }
  roomCode = res.code;
  mySide = res.side;
  state = null;
  lobbyEl.hidden = true;
  matchEl.hidden = false;
  history.replaceState(null, '', `?room=${roomCode}`);
}

document.getElementById('create').onclick = () => socket.emit('create-room', enterRoom);
document.getElementById('join').onclick = () => socket.emit('join-room', codeInput.value, enterRoom);
codeInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') socket.emit('join-room', codeInput.value, enterRoom);
});
document.getElementById('leave').onclick = () => {
  socket.emit('leave-room');
  history.replaceState(null, '', '/');
  showLobby();
};

// A shared link like /?room=ABCD joins straight away.
const linkCode = new URLSearchParams(location.search).get('room');
socket.on('connect', () => {
  if (linkCode && !roomCode) socket.emit('join-room', linkCode, enterRoom);
});

socket.on('config', (c) => { config = c; });

socket.on('waiting', ({ code }) => {
  statusEl.textContent = `Room ${code}. You are the ${mySide} paddle. Share the code or link, waiting for an opponent...`;
});

socket.on('start', () => {
  overEl.hidden = true;
  rematchBtn.disabled = false;
  statusEl.textContent = `Room ${roomCode}. You are the ${mySide} paddle. Go!`;
});

socket.on('state', (s) => { state = s; });

socket.on('game-over', ({ winner, score }) => {
  const won = winner === mySide;
  resultEl.textContent = `${won ? 'You win!' : 'You lose.'} ${score.left} - ${score.right}.`;
  statusEl.textContent = `Room ${roomCode}. Game over.`;
  overEl.hidden = false;
});

rematchBtn.onclick = () => {
  socket.emit('rematch');
  rematchBtn.disabled = true;
};

socket.on('rematch-pending', ({ side }) => {
  if (side !== mySide) resultEl.textContent += ' Your opponent wants a rematch.';
  else resultEl.textContent += ' Waiting for your opponent...';
});

socket.on('opponent-left', ({ code }) => {
  state = null;
  overEl.hidden = true;
  rematchBtn.disabled = false;
  statusEl.textContent = `Your opponent left room ${code}. Waiting for someone else to join...`;
});

socket.on('disconnect', () => showLobby('Lost connection to the server.'));

// Input: only send when the direction actually changes.
const keys = { up: false, down: false };
let lastDir = 0;
function sendDir() {
  const dir = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  if (dir !== lastDir) {
    lastDir = dir;
    socket.emit('input', dir);
  }
}
function handleKey(e, pressed) {
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keys.up = pressed;
  else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keys.down = pressed;
  else return;
  e.preventDefault();
  sendDir();
}
window.addEventListener('keydown', (e) => handleKey(e, true));
window.addEventListener('keyup', (e) => handleKey(e, false));

function draw() {
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Dashed centre line.
  ctx.fillStyle = '#30363d';
  for (let y = 10; y < canvas.height; y += 30) ctx.fillRect(canvas.width / 2 - 2, y, 4, 16);

  if (state && config) {
    const { PADDLE_W, PADDLE_H, PADDLE_MARGIN, BALL_SIZE, WIDTH } = config;
    const colour = (side) => (side === mySide ? '#58a6ff' : '#e6edf3');

    ctx.fillStyle = colour('left');
    ctx.fillRect(PADDLE_MARGIN, state.paddles.left, PADDLE_W, PADDLE_H);
    ctx.fillStyle = colour('right');
    ctx.fillRect(WIDTH - PADDLE_MARGIN - PADDLE_W, state.paddles.right, PADDLE_W, PADDLE_H);

    ctx.fillStyle = '#f0f6fc';
    ctx.fillRect(state.ball.x, state.ball.y, BALL_SIZE, BALL_SIZE);

    ctx.font = '48px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = colour('left');
    ctx.fillText(state.score.left, WIDTH / 2 - 60, 60);
    ctx.fillStyle = colour('right');
    ctx.fillText(state.score.right, WIDTH / 2 + 60, 60);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(`first to ${config.WIN_SCORE}`, WIDTH / 2, canvas.height - 12);
  } else if (roomCode) {
    ctx.font = '24px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b949e';
    ctx.fillText(`Room code: ${roomCode}`, canvas.width / 2, canvas.height / 2 - 10);
    ctx.font = '16px monospace';
    ctx.fillText('waiting for a second player', canvas.width / 2, canvas.height / 2 + 24);
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
