import { type Creature, whereaboutsAt } from "@/game/creatures/creature";
import { type Activity, CREATURE_SPECIES, type CreatureSpeciesId } from "@/game/creatures/species";
import { clamp, mix } from "@/lib/noise";

/** Everything that is needed to draw one creature at one moment. */
export interface Pose {
  x: number;
  z: number;
  /** Height above whatever it stands on. */
  lift: number;
  heading: number;
  /** Leaning forwards and sideways, in radians. */
  pitch: number;
  roll: number;
  /** Height compared to normal. Width follows, so a squashed creature is also wider. */
  stretch: number;
  /** 1 is wide open, 0 is closed. */
  eyes: number;
  /** Feet, from -1 (left in front) to 1. */
  swing: number;
  /** Sway of the ears, feelers or whatever grows on its head. */
  crest: number;
  /** Lift of the arms, ears or wings, in radians. */
  arms: number;
  /** How brightly it shines. */
  glow: number;
}

const MOODS = ["moving", "leaning", "playing", "resting", "sleeping", "greeting", "alert", "waking", "glowing"] as const;
type Mood = (typeof MOODS)[number];

const MOOD_OF: Partial<Record<Activity, Mood>> = {
  studying: "leaning", sniffing: "leaning", splashing: "playing", dancing: "playing", bouncing: "playing", tumbling: "playing", greeting: "greeting", noticing: "alert",
  resting: "resting", sheltering: "resting", hiding: "resting", sleeping: "sleeping", waking: "waking", glowing: "glowing",
};

/** What a creature carries over from one frame to the next, so that every change of mood is gradual. */
export interface Motion {
  moods: Record<Mood, number>;
  heading: number;
  /** Sidestep that keeps it clear of others. */
  dodgeX: number;
  dodgeZ: number;
  /** Extra attention, while the player points at it. */
  attention: number;
  isNew: boolean;
}

export const createMotion = (): Motion => ({
  moods: { moving: 0, leaning: 0, playing: 0, resting: 0, sleeping: 0, greeting: 0, alert: 0, waking: 0, glowing: 0 },
  heading: 0,
  dodgeX: 0,
  dodgeZ: 0,
  attention: 0,
  isNew: true,
});

const approach = (from: number, to: number, rate: number, delta: number) => to + (from - to) * Math.exp(-rate * delta);
/** Turns the short way round. */
const turnTowards = (from: number, to: number, rate: number, delta: number) => {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + difference * (1 - Math.exp(-rate * delta));
};

/** Open eyes at rest. Dewdrops never look fully awake. */
const EYES: Record<CreatureSpeciesId, number> = { mossling: 1, lumi: 0.95, puffkin: 1, dewdrop: 0.68, nimbling: 0.88 };
const hops = (phase: number) => Math.abs(Math.sin(phase));

export interface Frame {
  /** World clock, with fractions. */
  tick: number;
  /** Seconds of animation. Stands still in calm motion. */
  time: number;
  delta: number;
  calm: boolean;
  isHovered: boolean;
  night: number;
}

/** Works out the pose of a creature, and moves its `motion` along. */
export function animate(motion: Motion, creature: Creature, index: number, { tick, time, delta, calm, isHovered, night }: Frame): Pose {
  const { species, activity } = creature;
  const { gait } = CREATURE_SPECIES[species];
  const at = whereaboutsAt(creature, tick);
  const { moods } = motion;
  const mood = at.isMoving ? "moving" : MOOD_OF[activity];
  const [rate, turning] = motion.isNew ? [1e3, 1e3] : [6, gait === "hop" ? 9 : 5];
  for (const name of MOODS) moods[name] = approach(moods[name], name === mood ? 1 : 0, rate, delta);
  motion.heading = motion.isNew ? at.heading : turnTowards(motion.heading, at.heading, turning, delta);
  motion.attention = approach(motion.attention, isHovered ? 1 : 0, 8, delta);
  motion.isNew = false;

  // Everyone keeps their own time.
  const t = time + index * 2.37;
  const lively = calm ? 0 : 1;
  const { moving, leaning, playing, resting, sleeping, greeting, alert, waking, glowing } = moods;
  const awake = 1 - sleeping;

  const pose: Pose = {
    x: at.x + motion.dodgeX,
    z: at.z + motion.dodgeZ,
    lift: 0,
    heading: motion.heading,
    pitch: 0,
    roll: 0,
    // Breathing: quick when awake, deep and slow when asleep.
    stretch: 1 + (awake * Math.sin(t * 2.3) * 0.014 + sleeping * Math.sin(t * 1.1) * 0.035) * lively,
    eyes: EYES[species] * (calm || (t * 0.23 + index * 0.37) % 1 > 0.035 ? 1 : 0),
    swing: 0,
    crest: Math.sin(t * 1.7) * 0.07 * lively * awake,
    arms: 0,
    glow: 0,
  };

  const step = at.strides * Math.PI;
  if (gait === "walk") {
    pose.swing = Math.sin(step) * moving;
    pose.lift += hops(step) * 0.018 * moving * lively;
    pose.roll += Math.sin(step) * 0.075 * moving * lively;
    pose.pitch += 0.06 * moving;
    pose.arms += Math.sin(step) * 0.35 * moving;
  } else if (gait === "hop") {
    const air = hops(step);
    pose.lift += air * 0.17 * moving * (calm ? 0.25 : 1);
    pose.stretch += (air * 0.2 - 0.1) * moving * lively;
    pose.pitch += Math.cos(step) * Math.sign(Math.sin(step)) * -0.16 * moving * lively;
    pose.arms += (0.6 - air) * 0.7 * moving * lively;
    pose.swing = 0;
  } else {
    pose.lift += (0.13 + Math.sin(t * 1.5) * 0.028 * lively) * mix(1, 0.12, sleeping) * mix(1, 0.6, resting);
    pose.pitch += 0.2 * moving;
    pose.arms += Math.sin(t * 13) * 0.32 * lively * (0.35 + 0.65 * Math.max(moving, playing, alert)) * awake - 0.5 * Math.max(sleeping, resting * 0.5);
    pose.crest += -0.25 * moving;
  }

  // Leaning in, with the head on one side, then on the other.
  pose.pitch += leaning * (0.24 + Math.sin(t * (activity === "sniffing" ? 9 : 1.3)) * 0.045 * lively);
  pose.roll += leaning * Math.sin(t * 0.8) * 0.16 * lively;

  if (playing > 0.01) {
    if (species === "puffkin") {
      const air = hops(t * 4.4);
      pose.lift += air * 0.26 * playing * lively;
      pose.stretch += (air * 0.24 - 0.12) * playing * lively;
      pose.arms += (air - 0.4) * 1.1 * playing * lively;
      // A full turn on every fourth jump.
      const jump = (t * 4.4) / Math.PI;
      pose.heading += (Math.floor(jump) % 4 === 3 ? jump % 1 : 0) * Math.PI * 2 * playing * lively;
    } else if (species === "lumi") {
      pose.heading += t * 1.9 * lively * playing;
      pose.x += Math.sin(t * 1.9) * 0.16 * playing * lively;
      pose.z += Math.cos(t * 1.9) * 0.16 * playing * lively;
      pose.lift += (0.08 + Math.sin(t * 3.1) * 0.06) * playing * lively;
      pose.roll += 0.18 * playing * lively;
    } else if (species === "dewdrop") {
      const pat = Math.sin(t * 5.2);
      pose.stretch += pat * 0.1 * playing * lively;
      pose.pitch += (0.16 + Math.max(pat, 0) * 0.12) * playing;
      pose.arms += (0.5 + pat * 0.7) * playing * lively;
    } else if (species === "nimbling") {
      // Up slowly, a moment in the air, and down as softly as a feather.
      const air = hops(t * 1.7) ** 0.75;
      pose.lift += air * 0.46 * playing * lively;
      pose.stretch += (air * 0.12 - 0.08) * playing * lively;
      pose.arms += (air * 0.9 - 0.2) * playing * lively;
      pose.roll += Math.sin(t * 0.85) * 0.2 * air * playing * lively;
    } else {
      pose.roll += Math.sin(t * 2.6) * 0.55 * playing * lively;
      pose.lift += hops(t * 2.6) * 0.05 * playing * lively;
      pose.arms += 0.9 * playing * lively;
      pose.swing += Math.sin(t * 5) * 0.8 * playing * lively;
    }
  }

  const wave = greeting * lively;
  pose.lift += hops(t * 3.6) * 0.055 * wave * (species === "dewdrop" ? 0.2 : 1);
  pose.arms += (0.75 + Math.sin(t * 8) * 0.35) * wave;
  pose.roll += Math.sin(t * 2.2) * 0.1 * wave;

  pose.stretch += 0.1 * alert - 0.09 * resting - (species === "lumi" ? 0.04 : 0.19) * sleeping + Math.sin(t * 2.4) * 0.11 * waking * lively;
  pose.crest += 0.3 * alert - 0.3 * sleeping;
  pose.pitch += 0.08 * resting + 0.13 * sleeping;
  pose.arms += 0.8 * waking * lively;
  pose.eyes *= (1 - sleeping) * mix(1, 0.5, resting) * mix(1, 0.4, waking) * (1 + 0.15 * alert);

  // The player is looking: ears up, eyes wide.
  const noticing = motion.attention * awake;
  pose.stretch += 0.06 * noticing;
  pose.crest += 0.18 * noticing;
  pose.eyes = clamp(pose.eyes * (1 + 0.15 * noticing), 0, 1.2);

  const pulse = 0.5 + 0.5 * Math.sin(t * 1.9) * lively;
  pose.glow = (0.32 + 0.5 * night) * mix(1, 0.4, sleeping) * mix(1, 0.75, resting) + glowing * (0.25 + 0.45 * pulse) + playing * 0.3 + greeting * 0.2;
  return pose;
}

/** Closer than this, two creatures step aside for each other. */
const PERSONAL_SPACE = 0.46;

/** Moves sidesteps along. Paths may cross; bodies should not. */
export function keepApart(motions: readonly Motion[], poses: readonly Pose[], delta: number) {
  motions.forEach((motion, i) => {
    let [x, z] = [0, 0];
    const self = poses[i]!;
    poses.forEach((other, j) => {
      if (i === j) return;
      // Measured without the sidesteps, so the two never push each other back and forth.
      const dx = self.x - motion.dodgeX - (other.x - motions[j]!.dodgeX);
      const dz = self.z - motion.dodgeZ - (other.z - motions[j]!.dodgeZ);
      const distance = Math.hypot(dx, dz);
      if (distance >= PERSONAL_SPACE) return;
      const push = (PERSONAL_SPACE - distance) / 2;
      const [nx, nz] = distance > 0.02 ? [dx / distance, dz / distance] : [i < j ? 1 : -1, 0];
      x += nx * push;
      z += nz * push;
    });
    motion.dodgeX = approach(motion.dodgeX, x, 5, delta);
    motion.dodgeZ = approach(motion.dodgeZ, z, 5, delta);
  });
}
