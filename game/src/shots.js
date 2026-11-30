// The screenshot scenes behind ?shot=title|play|ko|win|controls|debug|super|hall. Each runs the real
// battle forward under the demo pilot (or a held-key phrase below) so the frame is a real render of
// the game's own code, then hands back the screen to draw over it. The seed passed in makes a scene
// repeatable.

import { ARENA, ROUND, STAGES, STEP } from './config.js';
import { createDemoPilot } from './demo-ai.js';
import { createScheme, ACTIONS } from './input-scheme.js';
import { SCREEN } from './render.js';


/** Step the battle `seconds` worth, driving both sides with a pilot. */
function autoPlay(battle, random, seconds) {
  const pilot = createDemoPilot(random);
  const frames = Math.round(seconds / STEP);
  for (let frame = 0; frame < frames; frame += 1) {
    battle.command(0, pilot.read(battle.fighters[0], battle.fighters[1], frame * STEP, battle.fighters[0]));
    battle.command(1, pilot.read(battle.fighters[1], battle.fighters[0], frame * STEP, battle.fighters[1]));
    battle.step(STEP);
  }
}

/** A fake key state, so a scene can hold a scheme's buttons down without the keyboard. */
function fakeInput(held) {
  return { down: (code) => held.has(code), pressed: () => false };
}

/** Press a scheme's keys on their first frame only, then hold them, and step `seconds`. */
function press(battle, side, held, seconds) {
  const keys = new Set(held);
  const schemeNow = createScheme({ down: (code) => keys.has(code), pressed: () => false }, side === 0 ? ACTIONS.P1 : ACTIONS.P2);
  const schemeFirst = createScheme({ down: (code) => keys.has(code), pressed: (code) => keys.has(code) }, side === 0 ? ACTIONS.P1 : ACTIONS.P2);
  const frames = Math.round(seconds / STEP);
  for (let frame = 0; frame < frames; frame += 1) {
    const scheme = frame === 0 ? schemeFirst : schemeNow;
    battle.command(side, scheme.read(battle.fighters[side].facing));
    battle.step(STEP);
  }
}

/** Put a scene on the battle and return the screen to draw. */
export function stageShot(name, { battle, random, effects }) {
  battle.start(name === 'hall' ? { stage: STAGES.HALL } : { stage: STAGES.RIDGE });
  battle.state.demo = true;
  if (name === 'play') {
    // A set-piece: player 1 lands a jab, player 2 backs off with its guard up, then player 1 fires
    // the bolt across the gap so the far move and its projectile are both on screen.
    autoPlay(battle, random, 6);
    const [a, b] = battle.fighters;
    effects.clear();
    a.meter = 100;
    b.health = 62;
    b.chip = 62;
    // Settle both to idle on the ground, holding the pair at a bolt's distance.
    for (let k = 0; k < 14; k += 1) {
      a.state = 'idle';
      b.state = 'idle';
      a.y = 0;
      b.y = 0;
      a.attack = null;
      a.x = 372;
      b.x = 892;
      a.facing = 1;
      b.facing = -1;
      a.meter = 100;
      b.health = 62;
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: true, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    }
    // Player 1 throws the bolt; hold the rest of the startup, then let it fly a few frames.
    press(battle, 0, ['KeyH'], 0.34);
    for (let frame = 0; frame < 12; frame += 1) {
      b.health = 62;
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: true, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    }
    return { screen: SCREEN.MATCH, debug: false };
  }
  if (name === 'ko' || name === 'win') {
    if (name === 'win') {
      // A match already 1-0: win this round too and the match is over.
      battle.wins[0] = 1;
      battle.state.round = 2;
    }
    // Settle the pair, then a single jab on a sliver of health makes the knockout.
    autoPlay(battle, random, 3.4);
    const [a, b] = battle.fighters;
    effects.clear();
    const settle = (mode) => {
      for (let k = 0; k < 14; k += 1) {
        a.state = 'idle';
        b.state = 'idle';
        a.y = 0;
        b.y = 0;
        a.attack = null;
        a.x = 560;
        b.x = 690;
        a.facing = 1;
        b.facing = -1;
        b.health = mode === 'ko' ? 4 : 4;
        b.chip = 40;
        battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
        battle.command(1, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
        battle.step(STEP);
      }
    };
    settle('ko');
    press(battle, 0, ['KeyG'], 0.2);
    // Run the hit and the KO freeze; the sparks are still up and the body is landing.
    for (let frame = 0; frame < 10; frame += 1) {
      b.x = Math.min(b.x, 920);
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    }
    if (name === 'win') {
      // Hold the pair in frame: the winner steps back off the fallen body.
      const [winner, loser] = battle.fighters;
      const frames = Math.round((ROUND.koPause + 0.2) / STEP);
      for (let frame = 0; frame < frames; frame += 1) {
        battle.step(STEP);
        if (battle.state.phase === 'matchEnd') break;
      }
      winner.x = 210;
      loser.x = ARENA.width - 210;
      winner.facing = 1;
    }
    return { screen: SCREEN.MATCH, debug: false };
  }
  if (name === 'hall') {
    // The second arena: an exchange in the hall, framed between the braziers with the rain
    // falling behind the window column.
    autoPlay(battle, random, 7);
    const [a, b] = battle.fighters;
    effects.clear();
    for (let k = 0; k < 10; k += 1) {
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: true, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    }
    a.state = 'idle';
    b.state = 'idle';
    a.x = 460;
    b.x = 800;
    a.facing = 1;
    b.facing = -1;
    a.attack = null;
    b.attack = null;
    press(battle, 0, ['KeyG'], 0.1);
    return { screen: SCREEN.MATCH, debug: false };
  }
  if (name === 'super') {
    // The super, frozen in its flare: Solene's flame wave thrown at a foe mid-air.
    autoPlay(battle, random, 5);
    const [a, b] = battle.fighters;
    effects.clear();
    const hold = () => {
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    };
    for (let k = 0; k < 12; k += 1) {
      a.state = 'idle';
      b.state = 'idle';
      a.y = 0;
      b.y = 0;
      a.attack = null;
      b.attack = null;
      a.x = 452;
      b.x = 700;
      a.facing = 1;
      b.facing = -1;
      a.meter = 100;
      hold();
    }
    effects.clear();
    effects.flash = 0.3;
    press(battle, 0, ['KeyJ'], 0.5);
    for (let frame = 0; frame < 4; frame += 1) {
      b.health = Math.max(20, b.health);
      hold();
    }
    return { screen: SCREEN.MATCH, debug: false };
  }
  if (name === 'controls') {
    autoPlay(battle, random, 4);
    return { screen: SCREEN.CONTROLS, debug: false };
  }
  if (name === 'debug') {
    // A jab thrown at a standing foe, frozen on its active frame, with the boxes showing: the red
    // hitbox of the move and the blue hurtbox of the body it is reaching for.
    autoPlay(battle, random, 2.5);
    const [a, b] = battle.fighters;
    effects.clear();
    for (let k = 0; k < 10; k += 1) {
      a.state = 'idle';
      b.state = 'idle';
      a.y = 0;
      b.y = 0;
      a.x = 540;
      b.x = 660;
      a.facing = 1;
      b.facing = -1;
      battle.command(0, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.command(1, { move: 0, jump: false, startBlock: false, attack: null, super: false, dash: 0 });
      battle.step(STEP);
    }
    press(battle, 0, ['KeyF'], 0.075);
    return { screen: SCREEN.MATCH, debug: true };
  }
  // 'title' and anything unknown: a short attract bout stands behind the title card, with both
  // fighters holding a guard where the title's side panels leave them clear.
  autoPlay(battle, random, 4.2);
  const [left, right] = battle.fighters;
  left.x = 150;
  right.x = ARENA.width - 150;
  left.facing = 1;
  right.facing = -1;
  battle.command(0, { move: 0, jump: false, startBlock: true, attack: null, super: false, dash: 0 });
  battle.command(1, { move: 0, jump: false, startBlock: true, attack: null, super: false, dash: 0 });
  for (let frame = 0; frame < 20; frame += 1) battle.step(STEP);
  return { screen: SCREEN.TITLE, debug: false };
}
