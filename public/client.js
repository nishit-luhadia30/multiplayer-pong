const socket = io();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let config = null;
let mySide = null;
let state = null;

socket.on('joined', (data) => {
  mySide = data.side;
  config = data.config;
  statusEl.textContent = `You are the ${mySide} paddle. Waiting for an opponent...`;
});

socket.on('full', () => {
  statusEl.textContent = 'Game is full. Try again later.';
});

socket.on('state', (s) => {
  if (!state) statusEl.textContent = `You are the ${mySide} paddle.`;
  state = s;
});

socket.on('opponent-left', () => {
  state = null;
  statusEl.textContent = 'Your opponent left. Waiting for a new one...';
});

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
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (state && config) {
    const { PADDLE_W, PADDLE_H, PADDLE_MARGIN, BALL_SIZE, WIDTH } = config;
    ctx.fillStyle = '#fff';
    ctx.fillRect(PADDLE_MARGIN, state.paddles.left, PADDLE_W, PADDLE_H);
    ctx.fillRect(WIDTH - PADDLE_MARGIN - PADDLE_W, state.paddles.right, PADDLE_W, PADDLE_H);
    ctx.fillRect(state.ball.x, state.ball.y, BALL_SIZE, BALL_SIZE);
    ctx.font = '40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.score.left, WIDTH / 2 - 60, 50);
    ctx.fillText(state.score.right, WIDTH / 2 + 60, 50);
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
