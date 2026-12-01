// Embervale's bootstrap: the canvas, the fixed-step loop, the screens,
// and the ?shot= scenes. The game itself lives in world.js (state),
// player.js, wolves.js and render.js; this file only wires them together.

import { STEP, VIEW, BEST_KEY } from './config.js';
import { createGame, stepGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { render, cameraFor } from './render.js';
import { makeInput } from './input.js';
import { makeBoard, silentBoard } from './audio.js';
import { stagedGame } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '7') || 7;

let state;
let frozen = false;
if (shot) {
  state = stagedGame(shot, seed);
  frozen = true; // hold the staged frame still for the screenshot
} else {
  state = createGame(seed);
  state.best = Number(window.localStorage?.getItem(BEST_KEY) ?? '0') || 0;
}

const input = makeInput();
const audio = (() => {
  try {
    return makeBoard();
  } catch {
    return silentBoard();
  }
})();

function scale() {
  const rect = canvas.getBoundingClientRect();
  return rect.width / VIEW.width;
}

function startGame() {
  if (state.screen !== SCREEN_TITLE) return;
  state.screen = SCREEN_PLAY;
  audio.resume();
  announce('Day 1. Gather by daylight — the wolves come out at night.');
}

function restart() {
  const best = state.best;
  state = createGame(seed);
  state.best = best;
  state.screen = SCREEN_PLAY;
  audio.resume();
  announce('Day 1. Gather by daylight — the wolves come out at night.');
}

function announce(text) {
  status.textContent = text;
}

input.attach(canvas, {
  onPress() {
    audio.resume();
    if (state.screen === SCREEN_TITLE) startGame();
  },
  onConfirm() {
    if (state.screen === SCREEN_TITLE) startGame();
    else if (state.screen === SCREEN_OVER) restart();
  },
  onRestart() {
    if (state.screen === SCREEN_OVER || state.screen === SCREEN_PLAY) restart();
  },
  onPause() {
    if (state.screen === SCREEN_PLAY) {
      state.paused = !state.paused;
      announce(state.paused ? 'Paused.' : 'Playing.');
    }
  },
  onMute() {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  },
});

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!frozen && state.screen === SCREEN_PLAY && !state.paused) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      stepGame(state, STEP, input.poll(cameraFor(state), scale()), audio);
      if (state.screen === SCREEN_OVER) {
        const best = Math.max(state.best, Math.floor(state.time / 150) + 1);
        state.best = best;
        try {
          window.localStorage?.setItem(BEST_KEY, String(best));
        } catch {
          // Private mode or no storage: the best run just is not kept.
        }
        announce(state.overReason + ' Press R to try again.');
        break;
      }
    }
  } else if (state.screen !== SCREEN_PLAY) {
    // Keep the title and game-over screens alive without stepping.
    input.poll(cameraFor(state), scale());
  }
  render(ctx, state);
}

requestAnimationFrame(frame);

// A handle for play-testing and screenshots: the live state, read-only-ish.
window.__ember = {
  get state() {
    return state;
  },
  start: startGame,
  restart,
  shot,
};
