// The fighters' bodies, drawn with canvas: no sprite sheets and no images. Each fighter is a rig of
// a pelvis, chest, head, two arms and two legs placed in local space (y up from the feet, x forward
// with the facing applied), and every pose sets those joints. The state, the move and the elapsed
// time of its attack pick the pose, so idle, walk, jump, block, attack, hit and KO all animate and
// the two silhouettes stay distinct: Solene is light and long-limbed, Kestrel is heavy and wide.

import { FIGHTERS } from './config.js';
import { STATE } from './states.js';
import { MOVES } from './moves.js';

/** The joints every pose fills, in local space (x forward, y up). */
function rig() {
  return { hipX: 0, hipY: 96, chestX: 0, chestY: 168, headX: 0, headY: 214, headTilt: 0, frontElbow: null, backElbow: null, frontHand: null, backHand: null, frontKnee: null, backKnee: null, frontFoot: null, backFoot: null, squash: 1, lean: 0 };
}

/** A hand arm from the shoulder, folded at the elbow, ending at the hand. */
function arm(joints, shoulderX, shoulderY, elbowX, elbowY, handX, handY, front) {
  if (front) {
    joints.frontElbow = { x: elbowX, y: elbowY };
    joints.frontHand = { x: handX, y: handY };
  } else {
    joints.backElbow = { x: elbowX, y: elbowY };
    joints.backHand = { x: handX, y: handY };
  }
  void shoulderX;
  void shoulderY;
}

/** A leg, folded at the knee. */
function leg(joints, kneeX, kneeY, footX, footY, front) {
  if (front) {
    joints.frontKnee = { x: kneeX, y: kneeY };
    joints.frontFoot = { x: footX, y: footY };
  } else {
    joints.backKnee = { x: kneeX, y: kneeY };
    joints.backFoot = { x: footX, y: footY };
  }
}

/** A relaxed standing pose with `t` seconds of breathing. */
function stance(t, lean) {
  const joints = rig();
  joints.lean = lean;
  const breath = Math.sin(t * 2.4) * 3;
  joints.chestY += breath * 0.5;
  joints.headY += breath;
  arm(joints, 0, 160, 26, 146, 38, 160, true);
  arm(joints, 0, 158, -18, 140, -6, 116, false);
  leg(joints, 24, 52, 34, 2, true);
  leg(joints, -26, 54, -36, 2, false);
  return joints;
}

/** Repeat a walk pose off a phase: the legs and arms swing opposite. */
function walkPose(phase, lean) {
  const joints = rig();
  joints.lean = lean;
  const swing = Math.sin(phase);
  const lift = Math.max(0, Math.sin(phase));
  joints.hipY -= Math.abs(swing) * 4;
  joints.chestY -= Math.abs(swing) * 3;
  joints.headY -= Math.abs(swing) * 3;
  arm(joints, 0, 160, 22 - swing * 4, 150, 34 - swing * 10, 138, true);
  arm(joints, 0, 158, -18 + swing * 8, 142, -8 + swing * 16, 124, false);
  leg(joints, 20 + swing * 18, 52, 30 + swing * 30, 2 + lift * 12, true);
  leg(joints, -24 - swing * 18, 54, -32 - swing * 28, 2 + Math.max(0, -swing) * 12, false);
  return joints;
}

/** Jump: knees tucked. */
function airPose(rise) {
  const joints = rig();
  joints.hipY = 92;
  joints.chestY = 162;
  joints.headY = 208;
  arm(joints, 0, 156, 24, 174, 40, 186, true);
  arm(joints, 0, 154, -22, 170, -14, 188, false);
  leg(joints, 30, 68, 42, 52 - rise * 8, true);
  leg(joints, -24, 70, -28, 54, false);
  return joints;
}

/** Guard: forearms across the face, weight back. */
function blockPose() {
  const joints = rig();
  joints.lean = -3;
  joints.hipX = -4;
  arm(joints, 0, 160, 16, 182, 26, 202, true);
  arm(joints, 0, 156, -6, 178, 12, 194, false);
  leg(joints, 22, 54, 28, 2, true);
  leg(joints, -26, 56, -42, 2, false);
  return joints;
}

/** Struck: bent back and hinged at the waist. */
function hitPose(time) {
  const joints = rig();
  joints.lean = -12;
  joints.hipX = -6;
  joints.chestX = -10;
  joints.headX = -16;
  joints.headTilt = -0.4;
  arm(joints, 0, 158, -30, 168, -44, 180, true);
  arm(joints, 0, 154, -32, 154, -46, 150, false);
  leg(joints, 26, 52, 36, 2, true);
  leg(joints, -26, 56, -44, 4, false);
  return joints;
}

/** Down: on the back, limbs thrown. */
function koPose() {
  const joints = rig();
  joints.hipX = -34;
  joints.hipY = 26;
  joints.chestX = -66;
  joints.chestY = 34;
  joints.headX = -96;
  joints.headY = 40;
  joints.headTilt = 0.3;
  arm(joints, 0, 30, -36, 44, -52, 22, true);
  arm(joints, 0, 26, -40, 20, -58, 34, false);
  leg(joints, -14, 22, 30, 8, true);
  leg(joints, -22, 26, 24, 30, false);
  return joints;
}

/** The jab at `u` through the move (0 startup .. 1 recovery). */
function jabPose(u) {
  const joints = stance(0, 2);
  const punch = u < 0.5 ? easeOut(u * 2) : 1 - easeIn((u - 0.5) * 2);
  joints.chestX = punch * 8;
  joints.lean = 3 + punch * 4;
  arm(joints, 0, 160, 24 + punch * 30, 168, 30 + punch * 72, 168 + punch * 2, true);
  arm(joints, 0, 158, -18, 142, -4, 118, false);
  return joints;
}

/** The kick: the front leg whips out, the body leans back. */
function kickPose(u) {
  const joints = stance(0, -2);
  const kick = u < 0.45 ? easeOut(u / 0.45) : 1 - easeIn((u - 0.45) / 0.55);
  joints.lean = -4 - kick * 10;
  joints.hipX = -kick * 8;
  leg(joints, 24 + kick * 40, 70 - kick * 10, 40 + kick * 110, 88 - kick * 30, true);
  leg(joints, -20, 56, -30, 2, false);
  arm(joints, 0, 160, -18 - kick * 10, 150, -34 - kick * 10, 140, true);
  arm(joints, 0, 158, -22, 136, -34, 112, false);
  return joints;
}

/** The uppercut: the fist swings up through the foe. */
function upperPose(u) {
  const joints = stance(0, 4);
  const rise = u < 0.4 ? easeOut(u / 0.4) : 1 - easeIn((u - 0.4) / 0.6);
  joints.hipY += rise * 6;
  joints.chestX = rise * 10;
  joints.lean = 4 + rise * 6;
  arm(joints, 0, 158, 16 + rise * 10, 178 + rise * 20, 12 + rise * 16, 236 + rise * 40, true);
  arm(joints, 0, 154, -16, 150, -6, 128, false);
  leg(joints, 20, 54, 30, 2, true);
  leg(joints, -24, 56, -36, 4, false);
  return joints;
}

/** The bolt: both palms push forward. */
function specialPose(u) {
  const joints = stance(0, 1);
  const push = u < 0.45 ? easeOut(u / 0.45) : 1 - easeIn((u - 0.45) / 0.55);
  joints.lean = 2 + push * 5;
  arm(joints, 0, 160, 22 + push * 22, 168, 34 + push * 46, 174, true);
  arm(joints, 0, 156, 8 + push * 18, 156, 20 + push * 40, 160, false);
  return joints;
}

/** The super's wind-up and release: a deep crouch loading, then both arms thrown open. */
function superPose(style, u) {
  const joints = stance(0, 1);
  const load = u < 0.32 ? easeOut(u / 0.32) : 1;
  const release = u < 0.32 ? 0 : easeOut((u - 0.32) / 0.3);
  joints.hipY -= load * 10;
  joints.chestY -= load * 8;
  jointHead(joints, -load * 6);
  if (style === 'striker') {
    // The flame wave: palms held low, then thrust flat out together.
    arm(joints, 0, 158, 14 + release * 30, 130, 24 + release * 74, 132 + release * 22, true);
    arm(joints, 0, 154, 4 + release * 24, 128, 14 + release * 64, 130 + release * 20, false);
  } else {
    // The lightning lunge: the shoulder loads back, then the lead fist spears forward.
    arm(joints, 0, 158, 18 - load * 26 + release * 46, 162, 26 - load * 34 + release * 96, 168, true);
    arm(joints, 0, 152, -14 - load * 8, 146, -24 - load * 14, 128, false);
  }
  leg(joints, 24 + release * 10, 56, 36 + release * 22, 2, true);
  leg(joints, -26 - release * 12, 60, -40 - release * 20, 4, false);
  return joints;
}

/** Put the head joint back with the chest moved, so a crouch keeps the neck. */
function jointHead(joints, offset) {
  joints.headY += offset;
}

/** The dash: a low forward lean, arms trailing. */
function dashPose() {  const joints = rig();
  joints.lean = 16;
  joints.hipY = 90;
  joints.chestY = 156;
  joints.headY = 200;
  arm(joints, 0, 150, -30, 156, -46, 148, true);
  arm(joints, 0, 148, -28, 136, -44, 124, false);
  leg(joints, 34, 48, 58, 8, true);
  leg(joints, -12, 58, -22, 2, false);
  return joints;
}

function easeOut(t) {
  return 1 - (1 - Math.min(1, t)) ** 2;
}

function easeIn(t) {
  return Math.min(1, t) ** 2;
}

/** The move's pose from its name, position through the move and time. */
function attackFrom(move, elapsed, style) {
  const data = MOVES[move];
  if (data === undefined) return null;
  const length = data.startup + data.active + data.recovery;
  const u = Math.min(1, elapsed / length);
  if (move === 'jab') return jabPose(u);
  if (move === 'kick') return kickPose(u);
  if (move === 'upper') return upperPose(u);
  if (move === 'special') return specialPose(u);
  if (move === 'super') return superPose(style, u);
  return null;
}

/** The joints a fighter should be in this frame. */
function poseOf(fighter, time) {
  if (fighter.state === STATE.KO) return koPose();
  if (fighter.attack !== null) {
    const pose = attackFrom(fighter.attack.move, fighter.attack.elapsed, fighter.superStyle);
    if (pose !== null) return pose;
  }
  if (fighter.state === STATE.HITSTUN) return hitPose(fighter.stateTime);
  if (fighter.state === STATE.BLOCKSTUN) return blockPose();
  if (fighter.state === STATE.JUMP) return airPose(fighter.vy < 0 ? 1 : 0);
  if (fighter.state === STATE.DASH) return dashPose();
  if (fighter.guarding && (fighter.state === STATE.IDLE || fighter.state === STATE.WALK)) return blockPose();
  if (fighter.state === STATE.WALK || (fighter.state === STATE.IDLE && Math.abs(fighter.vx) > 40)) {
    return walkPose(fighter.stepPhase + time * 1.2, 5);
  }
  return stance(time + fighter.id * 2.7, fighter.profile.stanceLean);
}

/** The colour set of a fighter, with a hit flash mixed toward white. */
function paletteOf(fighter) {
  const profile = FIGHTERS[fighter.profile.id] ?? fighter.profile;
  const flash = fighter.flash > 0 ? Math.min(1, fighter.flash * 9) : 0;
  const mix = (hex, toward) => (flash <= 0 ? hex : mixHex(hex, '#fff8ec', flash * toward));
  return {
    skin: mix(profile.skin, 0.85),
    hair: mix(profile.hair, 0.5),
    cloth: mix(profile.cloth, 0.7),
    clothLight: mix(profile.clothLight, 0.7),
    trim: mix(profile.trim, 0.6),
    accent: mix(profile.accent, 0.6),
    accentDeep: mix(profile.accentDeep, 0.4),
  };
}

function mixHex(a, b, t) {
  const pa = parseHex(a);
  const pb = parseHex(b);
  if (pa === null || pb === null) return a;
  const ch = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * Math.min(1, t));
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`;
}

function parseHex(hex) {
  if (hex.charCodeAt(0) !== 35) return null;
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** The limb stroke widths of each fighter: Solene is sinewy, Kestrel burly. */
const LIMB = {
  solene: { arm: 18, leg: 24 },
  kestrel: { arm: 24, leg: 31 },
};

/**
 * Paint one fighter at its world position. `squash` lets the caller flatten a landing.
 * Everything is drawn in the fighter's local space mirrored by facing, feet at the ground.
 */
export function drawFighter(context, fighter, time, groundY) {
  const pose = poseOf(fighter, time);
  const profile = FIGHTERS[fighter.profile.id] ?? fighter.profile;
  const colours = paletteOf(fighter);
  const limb = LIMB[profile.id] ?? LIMB.solene;
  const width = profile.scaleX;

  context.save();
  context.translate(fighter.x, groundY + fighter.y);
  // The rig is y-up, so the canvas is flipped vertically as well as mirrored by the facing.
  context.scale(fighter.facing * 1.1, -1.1);
  context.rotate((-pose.lean * Math.PI) / 360);

  const shoulderY = pose.chestY - 8;
  const hip = { x: pose.hipX, y: pose.hipY };
  const chest = { x: pose.chestX, y: pose.chestY };
  const head = { x: pose.headX, y: pose.headY };

  context.lineCap = 'round';
  context.lineJoin = 'round';

  // The back leg and arm first, in the darker cloth, so depth reads.
  limbPath(context, hip, pose.backKnee, pose.backFoot, limb.leg * 0.92, colours.cloth, colours.accentDeep, width);
  limbPath(context, { x: chest.x - 6, y: shoulderY }, pose.backElbow, pose.backHand, limb.arm * 0.86, colours.cloth, colours.skin, width);

  // The torso: a tapered barrel from hips to shoulders, with the fighter's sash and pads.
  context.fillStyle = colours.cloth;
  context.beginPath();
  const hipSpread = 19 * width;
  const chestSpread = 27 * width;
  context.moveTo(hip.x - hipSpread, hip.y);
  context.quadraticCurveTo(chest.x - chestSpread * 1.15, (hip.y + chest.y) / 2, chest.x - chestSpread, chest.y - 2);
  context.lineTo(chest.x + chestSpread, chest.y - 2);
  context.quadraticCurveTo(chest.x + chestSpread * 1.15, (hip.y + chest.y) / 2, hip.x + hipSpread, hip.y);
  context.closePath();
  context.fill();
  context.fillStyle = colours.clothLight;
  context.beginPath();
  context.moveTo(chest.x - chestSpread, chest.y + 2);
  context.lineTo(chest.x, chest.y - 10);
  context.lineTo(chest.x + chestSpread, chest.y + 2);
  context.closePath();
  context.fill();
  // Shoulder pads in the fighter's colour.
  context.fillStyle = colours.accentDeep;
  for (const sign of [-1, 1]) {
    context.beginPath();
    context.ellipse(chest.x + sign * chestSpread * 0.92, chest.y + 2, 12 * width, 9, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.strokeStyle = colours.trim;
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(hip.x - hipSpread * 0.8, hip.y + 2);
  context.lineTo(chest.x + chestSpread * 0.6, chest.y - 6);
  context.stroke();
  // A short belt tail flaps at the hip.
  context.strokeStyle = colours.accent;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(hip.x - 2, hip.y);
  context.lineTo(hip.x - 18 - Math.sin(time * 3) * 5, hip.y + 26);
  context.stroke();

  // The head: a neck, a face and hair cut to the fighter's own shape.
  context.strokeStyle = colours.skin;
  context.lineWidth = 11;
  context.beginPath();
  context.moveTo(chest.x, pose.chestY + 2);
  context.lineTo(head.x, head.y - 4);
  context.stroke();
  context.save();
  context.translate(head.x, head.y);
  context.rotate(pose.headTilt);
  context.fillStyle = colours.skin;
  context.beginPath();
  context.ellipse(0, 0, 15 * width, 18, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colours.hair;
  if (profile.id === 'solene') {
    context.beginPath();
    context.ellipse(-2, -4, 17 * width, 17, 0.2, Math.PI * 0.9, Math.PI * 2.1);
    context.fill();
    context.fillRect(-20, -2, 9, 30);
  } else {
    context.beginPath();
    context.ellipse(0, -6, 18 * width, 14, 0, Math.PI, Math.PI * 2);
    context.fill();
    context.fillRect(-18, -8, 36, 8);
  }
  // A focused eye and brow on the facing side.
  context.strokeStyle = '#2a1a1c';
  context.lineWidth = 2.6;
  context.beginPath();
  context.moveTo(3, -3);
  context.lineTo(11, -2);
  context.stroke();
  context.fillStyle = colours.accent;
  context.beginPath();
  context.arc(8, 2, 2.4, 0, Math.PI * 2);
  context.fill();
  context.restore();

  // The front leg and arm, full colour, over the body.
  limbPath(context, hip, pose.frontKnee, pose.frontFoot, limb.leg, colours.cloth, colours.accent, width);
  limbPath(context, { x: chest.x + 6, y: shoulderY }, pose.frontElbow, pose.frontHand, limb.arm, colours.skin, colours.skin, width);

  // The gloves carry the fighter's colour; Solene's knuckles glow with ember when a special is out.
  paintGlove(context, pose.frontHand, colours.accent, limb.arm, fighter);
  paintGlove(context, pose.backHand, colours.accentDeep, limb.arm * 0.9, fighter);
  context.restore();
}

/** A two-segment limb with a cloth and hand colouring: legs end in a boot, arms in a fist. */
function limbPath(context, from, joint, end, thickness, cloth, endColour, width) {
  if (joint === null || end === null) return;
  context.strokeStyle = cloth;
  context.lineWidth = thickness * width;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(joint.x, joint.y);
  context.lineTo(end.x, end.y);
  context.stroke();
  context.strokeStyle = endColour;
  context.lineWidth = thickness * 0.62 * width;
  context.beginPath();
  context.moveTo(joint.x, joint.y);
  context.lineTo(end.x, end.y);
  context.stroke();
}

function paintGlove(context, hand, colour, size, fighter) {
  if (hand === null) return;
  context.fillStyle = colour;
  context.beginPath();
  context.arc(hand.x, hand.y, size * 0.62, 0, Math.PI * 2);
  context.fill();
  if (fighter.attack !== null && fighter.attack.move === 'special' && fighter.attack.elapsed < fighter.attack.data.startup + 0.1) {
    context.fillStyle = '#ffe6a8';
    context.beginPath();
    context.arc(hand.x, hand.y, size * 0.34 + Math.sin(fighter.attack.elapsed * 40) * 2, 0, Math.PI * 2);
    context.fill();
  }
}

/** Draw the fighter's grounded shadow: a soft ellipse that shrinks as the fighter rises. */
export function drawShadow(context, fighter, groundY) {
  const height = fighter.y;
  const shrink = Math.max(0.35, 1 - height / 460);
  context.save();
  context.globalAlpha = 0.36 * shrink;
  context.fillStyle = '#0b070e';
  context.beginPath();
  context.ellipse(fighter.x, groundY + 3, 44 * shrink * (fighter.profile.scaleX + 0.15), 11 * shrink, 0, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

/** The ember trail a dashing or airborne fighter leaves: called by the renderer from the trail. */
export function drawTrail(context, fighter) {
  if (fighter.trail.length < 2) return;
  for (let index = 0; index < fighter.trail.length; index += 1) {
    const point = fighter.trail[index];
    const share = (index + 1) / fighter.trail.length;
    context.save();
    context.globalAlpha = share * 0.18;
    context.fillStyle = fighter.profile.accent;
    context.beginPath();
    context.ellipse(point.x, point.y, 18 * share, 42 * share, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

/** Draw the debug rectangles of a fighter: hurtbox in blue, hitboxes in red. */
export function drawBoxes(context, boxList) {
  context.save();
  for (const entry of boxList) {
    context.fillStyle = entry.colour;
    context.globalAlpha = 0.34;
    context.fillRect(entry.x, entry.y, entry.w, entry.h);
    context.globalAlpha = 1;
    context.strokeStyle = entry.colour;
    context.lineWidth = 3;
    context.strokeRect(entry.x, entry.y, entry.w, entry.h);
    // A solid corner tick, so a box reads at a glance even when small.
    context.fillStyle = entry.colour;
    const tick = Math.min(14, entry.w / 3, entry.h / 3);
    context.fillRect(entry.x, entry.y, tick, 3);
    context.fillRect(entry.x, entry.y, 3, tick);
    context.fillRect(entry.x + entry.w - tick, entry.y + entry.h - 3, tick, 3);
    context.fillRect(entry.x + entry.w - 3, entry.y + entry.h - tick, 3, tick);
  }
  context.restore();
}
