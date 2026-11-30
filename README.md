# EMBERLINE

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/banra90/fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/banra90/fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)


A two-player fighting game for one keyboard in a desktop browser. Two fighters of your own
invention, **Solene the Ember Monk** and **Kestrel the Iron Gale**, meet on the lit ridge at dusk
or in the night hall: health bars, meters, a sixty second clock, three rounds, and a knockout
banner when one of them falls. It runs from static files with no build step, no library and no
network request; every line of code, every sprite and every sound was written for this game.

## Play

Serve the `game/` folder with any static server, then open it in a desktop browser:

```
node serve.ts
```

and open <http://localhost:8080>. Enter starts a match, T picks the stage (ridge, hall or random),
C shows the controls, P pauses, ` opens the hitbox overlay, M mutes. Serve from a static server
rather than opening the file directly, because the game is ES modules.

No-one has to sit at player 2: if player 2 is idle for five seconds the demo pilot takes over,
and the next player-2 key hands it straight back.

## Controls

Both players share one keyboard. Hold **back** to guard; a guard blocks a hit from the front and
chips only a sliver of health instead of the full blow.

| Action        | Player 1 | Player 2 |
| ------------- | -------- | -------- |
| Jump          | W        | ↑        |
| Walk in       | D        | →        |
| Walk back     | A        | ←        |
| Guard (hold)  | S        | ↓        |
| Jab (short)   | F        | K        |
| Heavy (mid)   | G        | L        |
| Ember bolt    | H        | ;        |
| Super         | J        | '        |

- **Jab** is quick and stubby; **heavy** reaches further and launches; **the bolt** crosses the
  whole stage and spends 25 meter.
- A hit that lands can be **chained**: jab into heavy into bolt, for a combo. A whiffed jab cannot
  chain, so the cancel is a read, not a mash.
- Solene is the lankier striker (kick for her heavy); Kestrel is the heavier brawler (uppercut for
  hers). Different reach, different weight.
- The meter under the health bar fills as blows land, are blocked and are taken. A full bar turns
  gold: **the super** empties it in one blast, a spreading flame wave for Solene, a piercing
  lightning lunge for Kestrel. Nothing chains into a super, so throwing one empty is a mistake.
  A super that is blocked still costs the bar and chips hard.

## The rules

- Best of three rounds, sixty seconds each. The first to two rounds takes the match.
- A round that runs out of time goes to the healthier fighter; a dead heat replays the round.
- A knockout freezes the action, shakes the screen and holds the KO banner before the next round.
- A match opens on the stage picked on the title (or a random one) and every later round is fought
  on the other arena, so a best of three always shows both.

## The screenshots

`shots.json` lists the scenes behind `?shot=title|play|ko|win|controls|debug|super|hall`, which stage
a real frame of the game for a capture, so a screenshot is the game's own render and not an edit.

## Credits

Design, code, art and sound: Arjen. Built for make.fun's *best two-player fighting game* bounty.
Sound is synthesized in WebAudio; art is drawn on canvas. MIT licensed, see `LICENSE`.
