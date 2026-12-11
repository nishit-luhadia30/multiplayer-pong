# Multiplayer Pong

Two-player Pong that runs in the browser. Each player opens the game in their
own browser tab or machine, joins the same room and controls one paddle. The
server runs the game and both screens show the same ball, paddles and score.

## Run it

Needs Node.js 18 or newer.

```bash
npm install
npm start
```

Then open <http://localhost:3000> in two browser windows (or two machines on
the same network, using the host's IP instead of `localhost`).

1. In the first window click **Create room**. You get a 4-letter code and the
   URL changes to `/?room=CODE`.
2. In the second window type the code and click **Join**, or just open the
   same URL.
3. Move with **W / S** or the **arrow keys**. First to 5 wins, then both
   players can press **Play again**.

Options (environment variables):

| Variable    | Default | What it does             |
|-------------|---------|--------------------------|
| `PORT`      | 3000    | Port the server listens on |
| `WIN_SCORE` | 5       | Points needed to win     |

## Test

```bash
npm test
```

Starts the server, connects two simulated players with `socket.io-client` and
checks the lobby (create, bad code, full room), that both players receive
identical state on every tick, that one player's input shows up on the other
screen, the win condition, rematch and disconnect handling. Takes about 5
seconds.

## How it works

- **Stack:** Node.js, Express (static files), Socket.IO (WebSockets), plain
  HTML canvas on the client. No build step.
- **Server-authoritative:** `game.js` is the whole simulation. The server
  steps it 60 times a second per room and broadcasts a small snapshot
  (`tick`, ball, paddles, score, winner). Clients only send their paddle
  direction (-1, 0 or 1) and draw whatever the server sends, so the two
  screens can't drift apart.
- **Rooms:** `rooms.js` keeps one `Game` and one tick loop per room code.

```
server.js          Express + Socket.IO event handlers
rooms.js           room codes, joining/leaving, tick loop, rematch
game.js            ball/paddle physics, scoring, win condition
public/            index.html, client.js (render + input), style.css
test/two-clients.js  end-to-end test with two simulated clients
docs/slides.pdf    the two interview slides (source: docs/slides.html)
```
