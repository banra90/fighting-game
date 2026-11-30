// An attack in progress. The combat controller builds one from the move table and ticks it: it
// counts out startup, active and recovery frames and says when each active hitbox is live and
// whether it has connected yet. A hitbox that has hit stops hitting until the next frame of the
// move, so one jab damages once, and a hit recorded in this frame is tallied for combo counting.

import { MOVES, liveHitboxes, moveLength } from './moves.js';

export function createAttack(move) {
  const data = MOVES[move];
  return {
    move,
    data,
    elapsed: 0,
    total: moveLength(move),
    /** Per-hitbox flags: a box that has touched a body never touches again in this move. */
    boxHit: [],
    /** How many frames into the move the attack connected; -1 until it does. */
    connectedAt: -1,
    /** Number of frames of the current attack that have landed a hit. */
    hits: 0,
    /** Frames on which the active boxes were tested against the other body. */
    checked: 0,
    /** One frame of the move: advance its clock. */
    advance(dt) {
      this.elapsed += dt;
    },
    /** The live hitboxes this frame, or none before startup and after the active window. */
    activeBoxes() {
      return liveHitboxes(this.move, this.elapsed);
    },
    /** Mark a connected attack; the frame it happened is kept for the combo window. */
    connect() {
      if (this.connectedAt < 0) this.connectedAt = this.elapsed;
      this.hits += 1;
    },
    /** Whether the move may still chain into `next` this frame. */
    ends() {
      return this.elapsed >= this.total;
    },
    /** Recovery frames still to go, for the AI's read of a whiff. */
    framesLeft(dt) {
      return Math.max(0, Math.ceil((this.total - this.elapsed) / dt));
    },
  };
}
