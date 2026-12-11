# Prompts

This project was built with Claude (Anthropic's Claude Code agent, model
Claude Opus 5.5) in one session. This is the full prompt history: I gave one
instruction and attached the interview brief.

## Prompt 1

> make this project and follow all the instructions provided in this file

Attached: `candidate-brief.md`, the interview brief. The build prompt inside it
was:

> Build a multiplayer Pong game. Each player joins from their own browser
> session and controls one paddle. The ball moves and bounces in real time and
> stays in sync across both players' screens, and the score is shown. If you
> get time: room codes or a simple lobby, a win condition, and a bit of
> styling.

## What Claude did with it

There were no follow-up prompts. From that one message Claude:

- picked the stack (Node + Express + Socket.IO, server-authoritative loop,
  canvas client),
- wrote the code and committed it in steps (see `git log`),
- wrote `test/two-clients.js` and ran it, plus drove two headless Chrome tabs
  to check the UI,
- wrote this file, the README and the two slides.

The chat itself is in my Claude project and I can show it on the day.
