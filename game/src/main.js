// The screen flow and the one loop. Input is read every fixed step, the battle advances in fixed
// 1/60 s steps, the renderer paints after. Screens: title (an attract match runs behind it),
// controls card, the live match and the pause that freezes it. Player 2's scheme is handed to the
// demo AI after five seconds of player-2 idling, and given back on the next key.
//
// ?shot=title|play|ko|win|controls (with &seed=N) stages a scene for a screenshot instead of
// running the loop: the scene is simulated for real, painted twice and window.__shotReady is set.

import { DEMO, METER, STEP, STAGES, TEXT } from './config.js';
import { createRandom } from './random.js';
import { createInput, GLOBAL } from './input-engine.js';
import { createScheme, ACTIONS } from './input-scheme.js';
import { createAudio } from './audio.js';
import { createEffects } from './effects.js';
import { createBattle, PHASE } from './battle.js';
import { createRenderer, SCREEN } from './render.js';
import { createStage } from './stage.js';
import { FIGHTERS } from './config.js';
import { createDemoPilot } from './demo-ai.js';
import { stageShot } from './shots.js';
import { readBest, saveBest } from './title-screen.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const random = createRandom(seed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const effects = createEffects(random);
const battle = createBattle([FIGHTERS.solene, FIGHTERS.kestrel], effects, audio);
const stage = createStage(random);
const renderer = createRenderer(canvas, stage);

function announce(message) {
  status.textContent = message;
}

/** Stage a screenshot scene from a fresh battle and paint it until two frames have gone out. */
function runShot(name) {
  const scene = stageShot(name, { battle, effects, renderer, random, audio });
  let painted = 0;
  function paint() {
    renderer.draw({ battle, effects, screen: scene.screen, muted: audio.isMuted(), debug: scene.debug === true, best: 0, demoCountdown: null, snap: true }, 1 / 60);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  const p1 = createScheme(input, ACTIONS.P1);
  const p2 = createScheme(input, ACTIONS.P2);
  const pilot = createDemoPilot(random);
  // The attract match needs a second, independent pilot: one pilot shares one plan between both
  // fighters, so a single instance would have the two stomping on each other's decisions.
  const attractPilot = createDemoPilot(random);
  let screen = SCREEN.TITLE;
  let muted = audio.isMuted();
  let debug = false;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let demoOn = false;
  let announcedOver = false;
  let lastInputAt = performance.now();
  let stagePick = null;
  /** Where the controls card was opened from, so backing out returns there. */
  let controlsFrom = SCREEN.TITLE;

  // A dev hook into the screen flow, for console inspection only.
  window.__ember.view = {
    get screen() {
      return screen;
    },
    get stagePick() {
      return stagePick;
    },
    get demoOn() {
      return demoOn;
    },
  };

  function startAttract() {
    battle.start({ stage: Math.random() < 0.5 ? STAGES.RIDGE : STAGES.HALL });
    battle.state.demo = true;
    battle.idleCommands();
    demoOn = true;
    announce(`${TEXT.title}. Press Enter to fight. ${FIGHTERS.solene.name} against ${FIGHTERS.kestrel.name}.`);
  }

  function startMatch() {
    announcedOver = false;
    // The title's stage choice: a stage pins round one, RANDOM tosses it.
    battle.start({ stage: stagePick });
    battle.state.demo = false;
    screen = SCREEN.MATCH;
    accumulator = 0;
    lastInputAt = performance.now();
    demoOn = false;
    audio.stopLoop();
    announce(`Round 1. ${FIGHTERS.solene.name} against ${FIGHTERS.kestrel.name}.`);
  }

  function toTitle() {
    screen = SCREEN.TITLE;
    startAttract();
    audio.startLoop();
  }

  function matchOver() {
    if (announcedOver) return;
    announcedOver = true;
    const winner = battle.fighters[battle.matchWinner];
    if (winner !== undefined && battle.matchWinner === 0) {
      best += 1;
      saveBest(best);
    }
    const name = winner === undefined ? 'Nobody' : winner.profile.name;
    announce(`Match over. ${name} wins ${battle.wins[0]} to ${battle.wins[1]}. Enter for a rematch.`);
  }

  function handleGlobals() {
    for (const action of input.takeGlobals()) {
      if (action === GLOBAL.MUTE) {
        muted = audio.toggleMute();
        continue;
      }
      if (action === GLOBAL.DEBUG) {
        debug = !debug;
        continue;
      }
      if (action === GLOBAL.PAUSE) {
        if (screen === SCREEN.MATCH && battle.matchOver) {
          // Esc on the result is a quit, not a pause.
          toTitle();
        } else if (screen === SCREEN.MATCH) {
          screen = SCREEN.PAUSED;
          announce('Paused. P or Esc resumes, Q quits to the title, C shows the controls.');
        } else if (screen === SCREEN.PAUSED) {
          screen = SCREEN.MATCH;
          announce('Playing.');
        } else if (screen === SCREEN.CONTROLS) {
          screen = controlsFrom;
        }
        continue;
      }
      if (action === GLOBAL.HELP) {
        if (screen === SCREEN.TITLE) {
          controlsFrom = SCREEN.TITLE;
          screen = SCREEN.CONTROLS;
          announce('Controls. Player 1 W A S D and F G H plus J super, player 2 arrows, K L semicolon apostrophe. Escape or Enter to go back.');
        } else if (screen === SCREEN.PAUSED) {
          controlsFrom = SCREEN.PAUSED;
          screen = SCREEN.CONTROLS;
          announce('Controls. Escape or Enter to go back.');
        } else if (screen === SCREEN.CONTROLS) {
          screen = controlsFrom;
        }
        continue;
      }
      if (action === GLOBAL.CONFIRM) {
        if (screen === SCREEN.TITLE) startMatch();
        else if (screen === SCREEN.PAUSED) {
          screen = SCREEN.MATCH;
        } else if (screen === SCREEN.MATCH && battle.matchOver) startMatch();
        else if (screen === SCREEN.CONTROLS) screen = controlsFrom;
      }
    }
  }

  /** Whether a fighter's bar is full enough for the super. */
  function superReady(fighter) {
    return fighter.meter >= METER.superCost;
  }

  function handleStepKeys() {
    if (screen === SCREEN.TITLE) {
      // T cycles the stage choice: ridge, hall, random.
      if (input.pressed('KeyT')) {
        stagePick = stagePick === null ? STAGES.RIDGE : stagePick === STAGES.RIDGE ? STAGES.HALL : null;
        announce(`Stage ${stagePick === null ? 'random' : stagePick === STAGES.RIDGE ? 'ember ridge' : 'ember hall'}.`);
      }
    }
    if (screen === SCREEN.PAUSED && input.pressed('KeyQ')) {
      toTitle();
      announce(`${TEXT.title}. Press Enter to fight.`);
    }
  }

  /** Whether player 2 pressed anything this step. */
  function anyPlayerTwoKey() {
    return input.pressed('ArrowLeft') || input.pressed('ArrowRight') || input.pressed('ArrowUp') ||
      input.pressed('ArrowDown') || input.pressed('KeyK') || input.pressed('KeyL') ||
      input.pressed('Semicolon') || input.pressed('Quote');
  }

  /** Whether player 1 pressed anything this step. */
  function anyPlayerOneKey() {
    return input.pressed('KeyA') || input.pressed('KeyD') || input.pressed('KeyW') ||
      input.pressed('KeyS') || input.pressed('KeyF') || input.pressed('KeyG') ||
      input.pressed('KeyH') || input.pressed('KeyJ');
  }

  function step() {
    if (screen === SCREEN.TITLE) {
      // The attract match runs itself: one independent pilot per side.
      const t = performance.now() / 1000;
      battle.command(0, pilot.read(battle.fighters[0], battle.fighters[1], t));
      battle.command(1, attractPilot.read(battle.fighters[1], battle.fighters[0], t));
      battle.step(STEP);
      if (battle.state.phase === PHASE.MATCH_END) startAttract();
      input.endStep();
      return;
    }
    if (screen !== SCREEN.MATCH) {
      input.endStep();
      return;
    }
    const now = performance.now();
    if (battle.matchOver) {
      battle.idleCommands();
      input.endStep();
      return;
    }
    if (anyPlayerTwoKey()) lastInputAt = now;
    if (!demoOn && now - lastInputAt >= DEMO.idleSeconds * 1000 && battle.state.phase === PHASE.FIGHT) {
      demoOn = true;
      announce('Demo: the AI takes player 2. Press a player 2 key to take it back.');
    }
    battle.command(0, p1.read(battle.fighters[0].facing));
    if (demoOn) {
      if (anyPlayerTwoKey()) {
        // The human is back on player 2: this very press acts on its side.
        demoOn = false;
        lastInputAt = now;
        battle.command(1, p2.read(battle.fighters[1].facing));
      } else {
        battle.command(1, pilot.read(battle.fighters[1], battle.fighters[0], now / 1000));
      }
      if (anyPlayerOneKey()) lastInputAt = now;
    } else {
      battle.command(1, p2.read(battle.fighters[1].facing));
    }
    battle.step(STEP);
    if (battle.matchOver) matchOver();
    input.endStep();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleGlobals();
    if (screen === SCREEN.TITLE || screen === SCREEN.MATCH) {
      accumulator += dt;
      let guard = 0;
      while (accumulator >= STEP && guard < 6) {
        accumulator -= STEP;
        guard += 1;
        handleStepKeys();
        if (screen === SCREEN.TITLE || screen === SCREEN.MATCH) step();
      }
    } else {
      accumulator = 0;
      handleStepKeys();
      input.endStep();
    }
    const demoCountdown = screen === SCREEN.MATCH && !demoOn && !battle.matchOver && battle.state.phase === PHASE.FIGHT
      ? Math.max(0, DEMO.idleSeconds - (performance.now() - lastInputAt) / 1000)
      : null;
    renderer.draw({ battle, effects, screen, muted, debug, best, demoCountdown, stagePick }, dt);
  }

  // The audio context waits for a gesture; the menu loop starts once it can.
  window.addEventListener('keydown', () => {
    audio.unlock();
    if (screen === SCREEN.TITLE && !battle.state.demo) audio.startLoop();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN.MATCH) {
      screen = SCREEN.PAUSED;
      announce('Paused.');
    }
  });

  startAttract();
  audio.startLoop();
  announce(`${TEXT.title}. Press Enter to fight.`);
  requestAnimationFrame(frame);
}

// A dev hook: the live battle, for console inspection only.
window.__ember = { battle, effects };

if (shot != null) runShot(shot);
else runGame();
