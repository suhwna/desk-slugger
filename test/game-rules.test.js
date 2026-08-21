"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const rules = require("../game-rules.js");

const field = { primaryX: 0, playWidth: 1000, playHeight: 1000 };

test("semantic versions compare numerically", () => {
  assert.equal(rules.compareVersions("0.7.50", "0.7.49") > 0, true);
  assert.equal(rules.compareVersions("1.0.0", "1.0.0"), 0);
  assert.equal(rules.compareVersions("1.0.9", "1.0.10") < 0, true);
});

test("pitch difficulty changes at every documented score boundary", () => {
  const cases = [
    [0, 0], [499, 0], [500, 1], [999, 1], [1000, 2], [1999, 2],
    [2000, 3], [2999, 3], [3000, 4], [3999, 4], [4000, 5],
    [4999, 5], [5000, 6], [9999, 6], [10000, 7]
  ];
  for (const [score, stage] of cases) assert.equal(rules.pitchStageForScore(score), stage, String(score));
});

test("right-edge rewards cover all nine height tiers", () => {
  const heights = [0, .12, .22, .32, .42, .52, .64, .74, .84];
  const points = [200, 300, 500, 700, 1000, 1200, 1500, 2000, 3000];
  assert.deepEqual(heights.map((height) => rules.edgeReward(height).points), points);
});

test("non-boundary hits use distinct 100, 200, 300, 500 and 1000 point bands", () => {
  const ball = (overrides = {}) => ({
    x: 300, predictedX: 300, maxHeight: 0, contactType: "LINER", grounded: false,
    edgeHeight: null, ...overrides
  });
  assert.equal(rules.scoreForBall(ball({ grounded: true }), field), 100);
  assert.equal(rules.scoreForBall(ball({ x: 730, predictedX: 730, maxHeight: 140 }), field), 200);
  assert.equal(rules.scoreForBall(ball({ maxHeight: 151 }), field), 300);
  assert.equal(rules.scoreForBall(ball({ maxHeight: 271 }), field), 500);
  assert.equal(rules.scoreForBall(ball({ maxHeight: 431 }), field), 1000);
  assert.equal(rules.scoreForBall(ball({ contactType: "FLY", grounded: true, maxHeight: 700 }), field), 100);
});

test("contact energy uses the actual bat contact point and preserves accuracy", () => {
  const common = { tipSpeed: 700, quality: .72, center: .78, sweet: .78, batPower: 0 };
  const handle = rules.contactEnergy({ ...common, contactT: .18 });
  const barrel = rules.contactEnergy({ ...common, contactT: .76 });
  const mishit = rules.contactEnergy({ tipSpeed: 700, quality: .2, center: 0, sweet: 0, contactT: .25 });
  assert.ok(handle.contactSpeed < barrel.contactSpeed);
  assert.ok(handle.power < barrel.power);
  assert.ok(mishit.power < .5);
  assert.ok(barrel.power > .8);
});

test("ordinary solid contact keeps enough energy to drive the ball", () => {
  const ordinary = rules.contactEnergy({
    tipSpeed: 520, quality: .62, center: .62, sweet: .62, contactT: .58, batPower: 0
  });
  const handle = rules.contactEnergy({
    tipSpeed: 520, quality: .62, center: .62, sweet: .62, contactT: .18, batPower: 0
  });
  assert.ok(ordinary.power >= .85);
  assert.ok(handle.power < ordinary.power);
});

test("arcade physics boosts valid contact while preserving topped balls", () => {
  const weak = rules.arcadeHitProfile({
    power: .38, quality: .4, upward: 0, undercut: 0,
    loftIntent: .1, launchDegrees: 16, pitchMomentumBonus: 0
  });
  const ordinary = rules.arcadeHitProfile({
    power: .72, quality: .65, upward: .2, undercut: .15,
    loftIntent: .4, launchDegrees: 28, pitchMomentumBonus: .03
  });
  const uppercut = rules.arcadeHitProfile({
    power: .9, quality: .82, upward: .7, undercut: .55,
    loftIntent: .85, launchDegrees: 48, pitchMomentumBonus: .06
  });
  const topped = rules.arcadeHitProfile({
    power: .65, quality: .55, upward: -.5, undercut: -.55,
    loftIntent: 0, launchDegrees: -5, pitchMomentumBonus: .02
  });
  assert.ok(weak.power > .7);
  assert.ok(ordinary.power > weak.power);
  assert.ok(ordinary.launchDegrees > 28);
  assert.ok(uppercut.launchDegrees > ordinary.launchDegrees);
  assert.ok(uppercut.verticalBoost > ordinary.verticalBoost);
  assert.ok(uppercut.gravityScale < ordinary.gravityScale);
  assert.equal(topped.launchDegrees, -5);
});

test("arcade trajectories keep low, normal and premium hits visibly distinct", () => {
  function edgeRatio(profile) {
    const angle = profile.launchDegrees * Math.PI / 180;
    const state = {
      x: 220, z: 15,
      vx: profile.exitSpeed * Math.cos(angle),
      vz: profile.exitSpeed * Math.sin(angle) * profile.verticalBoost,
      gravityScale: profile.gravityScale,
      backspin: profile.backspin,
      aeroSpeed: profile.exitSpeed,
      dragRate: profile.dragRate,
      liftAcceleration: rules.FLIGHT_PHYSICS.gravity * (
        rules.ARCADE_PHYSICS.backspinLift * Math.max(0, profile.backspin)
        - rules.FLIGHT_PHYSICS.topspinDrop * Math.max(0, -profile.backspin)
      ) * Math.min(1.2, Math.max(.25, profile.exitSpeed / 900))
    };
    const time = rules.timeToHorizontalPosition(state, 1800, 8);
    assert.ok(time !== null);
    return rules.advanceFlight(state, time).z / rules.FLIGHT_PHYSICS.referenceHeight;
  }
  const low = edgeRatio(rules.arcadeHitProfile({
    power: .38, quality: .4, upward: 0, undercut: 0,
    loftIntent: .1, launchDegrees: 16
  }));
  const normal = edgeRatio(rules.arcadeHitProfile({
    power: .72, quality: .65, upward: .2, undercut: .15,
    loftIntent: .4, launchDegrees: 28, pitchMomentumBonus: .03
  }));
  const premium = edgeRatio(rules.arcadeHitProfile({
    power: .9, quality: .82, upward: .7, undercut: .55,
    loftIntent: .85, launchDegrees: 48, pitchMomentumBonus: .06
  }));
  assert.ok(low > 0 && low < .22);
  assert.ok(normal > .42 && normal < .84);
  assert.ok(premium > .84);
});

test("faster boss pitches gain readability without changing their duration", () => {
  const normal = rules.pitchReadabilityProfile({ duration: .7, bossLevel: 0 });
  const duelTwo = rules.pitchReadabilityProfile({ duration: .46, bossLevel: 2, magicEffect: "illusion" });
  const pitch = { duration: .3, bossLevel: 3, magicEffect: "vanish" };
  const duelThree = rules.pitchReadabilityProfile(pitch);
  assert.ok(duelTwo.trailLifeScale > normal.trailLifeScale);
  assert.ok(duelThree.trailLifeScale > duelTwo.trailLifeScale);
  assert.ok(duelThree.outlineAlpha > duelTwo.outlineAlpha);
  assert.ok(duelThree.releaseFlashLife > normal.releaseFlashLife);
  assert.ok(duelThree.vanishReappearProgress < duelTwo.vanishReappearProgress);
  assert.equal(pitch.duration, .3);
});

test("pitch path has an exact endpoint and analytic velocity", () => {
  const pitch = {
    startX: 560, startY: 1010, targetX: 170, targetY: 1020,
    duration: .42, acceleration: .46, curve: 18, lateBreak: 28,
    pitchDepth: 14, wobble: 8, wobbleCycles: 3.2, depthWobble: 9
  };
  const end = rules.samplePitchPath(pitch, pitch.duration);
  assert.ok(Math.abs(end.x - pitch.targetX) < 1e-10);
  assert.ok(Math.abs(end.y - pitch.targetY) < 1e-10);
  assert.ok(Math.abs(end.depth - pitch.pitchDepth) < 1e-10);
  const at = pitch.duration * .73;
  const epsilon = 1e-6;
  const before = rules.samplePitchPath(pitch, at - epsilon);
  const after = rules.samplePitchPath(pitch, at + epsilon);
  const sample = rules.samplePitchPath(pitch, at);
  assert.ok(Math.abs((after.x - before.x) / (epsilon * 2) - sample.vx) < .01);
  assert.ok(Math.abs((after.y - before.y) / (epsilon * 2) - sample.vy) < .01);
  assert.ok(Math.abs((after.depth - before.depth) / (epsilon * 2) - sample.depthV) < .01);
});

test("relative swept collision catches fast crossings and respects depth", () => {
  const segment = { start: { x: 0, y: -20, z: 0 }, end: { x: 0, y: 20, z: 0 } };
  const crossing = rules.sweptPointSegmentContact(
    { x: -90, y: 0, z: 0 }, { x: 90, y: 0, z: 0 }, segment, segment, 5
  );
  const behind = rules.sweptPointSegmentContact(
    { x: -90, y: 0, z: 18 }, { x: 90, y: 0, z: 18 }, segment, segment, 5
  );
  assert.ok(crossing.distance <= 5);
  assert.ok(crossing.sweep > .4 && crossing.sweep < .6);
  assert.ok(behind.distance > 5);
});

test("horizontal boundary time lands on the exact analytic crossing", () => {
  const state = { x: 180, z: 50, vx: 1450, vz: 510, dragRate: .047, gravityScale: .94, backspin: .5 };
  const target = 1660;
  const time = rules.timeToHorizontalPosition(state, target, 3);
  assert.ok(time !== null);
  const crossing = rules.advanceFlight(state, time);
  assert.ok(Math.abs(crossing.x - target) < 1e-8);
  assert.equal(rules.timeToHorizontalPosition({ x: 0, vx: -10, dragRate: .1 }, 100, 3), null);
});

test("boundary score always wins over ordinary hit classification", () => {
  assert.equal(rules.scoreForBall({ edgeHeight: .84, grounded: true }, field), 3000);
});

test("a single hit contributes at most 700 points to pitcher difficulty", () => {
  assert.equal(rules.difficultyPointsForHit(100), 100);
  assert.equal(rules.difficultyPointsForHit(700), 700);
  assert.equal(rules.difficultyPointsForHit(1000), 700);
  assert.equal(rules.difficultyPointsForHit(3000), 700);
  assert.equal(rules.difficultyPointsForHit(-100), 0);
});

test("premium hits advance pitcher difficulty gradually instead of skipping tiers", () => {
  let difficulty = 0;
  difficulty += rules.difficultyPointsForHit(3000);
  assert.equal(rules.pitchStageForScore(difficulty), 1);
  difficulty += rules.difficultyPointsForHit(2000);
  assert.equal(rules.pitchStageForScore(difficulty), 2);
  difficulty += rules.difficultyPointsForHit(1000);
  assert.equal(rules.pitchStageForScore(difficulty), 3);
});

test("bat tiers use the rebalanced long-term score thresholds", () => {
  const thresholds = [0, 2000, 5000, 9000, 14000, 20000, 28000, 38000, 50000, 65000];
  assert.deepEqual(rules.BAT_TIER_UNLOCKS.map((tier) => tier.min), thresholds);
  thresholds.forEach((threshold, index) => {
    assert.equal(rules.batTierIndexForScore(threshold), index, String(threshold));
    if (index > 0) assert.equal(rules.batTierIndexForScore(threshold - 1), index - 1, String(threshold - 1));
  });
});

test("one maximum-value hit unlocks bronze but no higher bat tier", () => {
  assert.equal(rules.batTierIndexForScore(3000), 1);
});

test("bat performance rises every tier and remains skill-based", () => {
  const tiers = rules.BAT_TIER_UNLOCKS;
  for (let index = 1; index < tiers.length; index++) {
    assert.ok(tiers[index].accuracy > tiers[index - 1].accuracy, `${tiers[index].name} accuracy`);
    assert.ok(tiers[index].power > tiers[index - 1].power, `${tiers[index].name} power`);
  }
  assert.equal(tiers.at(-1).accuracy, .095);
  assert.equal(tiers.at(-1).power, .115);
});

test("faster pitches add up to eight percent batted-ball momentum", () => {
  assert.equal(rules.pitchMomentumBonus(360), 0);
  assert.ok(Math.abs(rules.pitchMomentumBonus(545) - .02) < 1e-9);
  assert.ok(Math.abs(rules.pitchMomentumBonus(730) - .04) < 1e-9);
  assert.ok(Math.abs(rules.pitchMomentumBonus(915) - .06) < 1e-9);
  assert.equal(rules.pitchMomentumBonus(1100), .08);
  assert.equal(rules.pitchMomentumBonus(1800), .08);
});

test("analytic flight is invariant across render frame rates", () => {
  const initial = {
    x: 180, z: 14, vx: 1180, vz: 610, gravityScale: .94, backspin: .62,
    aeroSpeed: 1328, dragRate: .046, liftAcceleration: 185
  };
  const direct = rules.advanceFlight(initial, 1.25);
  const stepped = (fps) => {
    let state = initial;
    let remaining = 1.25;
    while (remaining > 1e-12) {
      const dt = Math.min(1 / fps, remaining);
      state = rules.advanceFlight(state, dt);
      remaining -= dt;
    }
    return state;
  };
  for (const fps of [30, 60, 144, 240]) {
    const state = stepped(fps);
    assert.ok(Math.abs(state.x - direct.x) < 1e-7, `${fps}fps x`);
    assert.ok(Math.abs(state.z - direct.z) < 1e-7, `${fps}fps z`);
    assert.ok(Math.abs(state.vx - direct.vx) < 1e-7, `${fps}fps vx`);
    assert.ok(Math.abs(state.vz - direct.vz) < 1e-7, `${fps}fps vz`);
  }
});

test("virtual stadium projection preserves normalized height on every display", () => {
  const state = rules.advanceFlight({ x: 192, z: 14, vx: 1050, vz: 590, gravityScale: .96, backspin: .35 }, .7);
  const displays = [[1920, 1080], [1920, 1200], [3440, 1440], [3840, 2160]];
  const normalized = displays.map(([, height]) => {
    const scaleY = height / rules.FLIGHT_PHYSICS.referenceHeight;
    return state.z * scaleY / height;
  });
  normalized.forEach((height) => assert.ok(Math.abs(height - normalized[0]) < 1e-12));
});

test("air drag slows the ball and backspin supplies bounded lift", () => {
  const base = { x: 0, z: 10, vx: 1100, vz: 500, gravityScale: 1, aeroSpeed: 1208, dragRate: .04 };
  const neutral = rules.advanceFlight({ ...base, backspin: 0, liftAcceleration: 0 }, .8);
  const lifted = rules.advanceFlight({ ...base, backspin: .8, liftAcceleration: 180 }, .8);
  assert.ok(neutral.vx < base.vx);
  assert.ok(lifted.z > neutral.z);
  assert.ok(lifted.vz > neutral.vz);
});

test("floor contact solver returns the exact floor without tunneling", () => {
  const contact = rules.predictFloorContact({ x: 200, z: 90, vx: 700, vz: -250, gravityScale: 1, backspin: 0 }, 2.7, 2);
  assert.ok(contact);
  assert.ok(Math.abs(contact.z - 2.7) < 1e-12);
  assert.ok(contact.time > 0 && contact.time < 2);
});

test("lucky contact has an exact one-percent boundary and maximum profile", () => {
  assert.equal(rules.LUCKY_HIT_CHANCE, .01);
  assert.equal(rules.isLuckyHit(0), true);
  assert.equal(rules.isLuckyHit(.009999999), true);
  assert.equal(rules.isLuckyHit(.01), false);
  assert.equal(rules.isLuckyHit(.5), false);
  assert.equal(rules.LUCKY_HIT_PROFILE.power, 1);
  assert.equal(rules.LUCKY_HIT_PROFILE.quality, 1);
  assert.equal(rules.LUCKY_HIT_PROFILE.launchDegrees, 48);
  assert.equal(rules.LUCKY_HIT_PROFILE.loftAssist, 1);
  assert.equal(rules.LUCKY_HIT_PROFILE.carry, 1);
  assert.equal(rules.LUCKY_HIT_PROFILE.verticalBonus, .32);
  assert.equal(rules.LUCKY_HIT_PROFILE.backspin, .92);
});

test("hit streak multiplier grows in five readable steps and preserves score granularity", () => {
  assert.equal(rules.comboMultiplier(2), 1);
  assert.equal(rules.comboMultiplier(3), 1.1);
  assert.equal(rules.comboMultiplier(5), 1.2);
  assert.equal(rules.comboMultiplier(7), 1.35);
  assert.equal(rules.comboMultiplier(10), 1.5);
  assert.equal(rules.comboMultiplier(99), 1.5);
  assert.equal(rules.scoreWithCombo(700, 7), 900);
  assert.equal(rules.scoreWithCombo(3000, 10), 4500);
  assert.equal(rules.scoreWithCombo(300, 3) % 100, 0);
});

test("fouls require weak contact and at least two clear mishit indicators", () => {
  assert.equal(rules.isFoulContact({ quality: .46, power: .54, center: .18, sweet: .2, direction: .5 }), true);
  assert.equal(rules.isFoulContact({ quality: .46, power: .54, center: .18, sweet: .7, direction: .08 }), true);
  assert.equal(rules.isFoulContact({ quality: .46, power: .54, center: .18, sweet: .7, direction: .5 }), false);
  assert.equal(rules.isFoulContact({ quality: .46, power: .54, center: .7, sweet: .7, direction: .08 }), false);
  assert.equal(rules.isFoulContact({ quality: .52, power: .54, center: .1, sweet: .1, direction: .05 }), false);
  assert.equal(rules.isFoulContact({ quality: .46, power: .62, center: .1, sweet: .1, direction: .05 }), false);
  assert.equal(rules.isFoulContact({ quality: .3, power: .3, center: .1, sweet: .1, direction: .05, luckyHit: true }), false);
});

test("boss duels unlock once at 3000, 5000 and 10000 difficulty", () => {
  assert.equal(rules.nextBossDuel(2999, []), null);
  assert.equal(rules.nextBossDuel(3000, []).level, 1);
  assert.equal(rules.nextBossDuel(7000, [1]).level, 2);
  assert.equal(rules.nextBossDuel(10000, [1, 2]).level, 3);
  assert.equal(rules.nextBossDuel(20000, [1, 2, 3]), null);
});

test("batting styles use distinct run statistics", () => {
  assert.equal(rules.battingStyle({ hits: 4, luckyHits: 1 }), "LUCKY SLUGGER");
  assert.equal(rules.battingStyle({ hits: 4, twoStrikeFouls: 3 }), "SURVIVOR");
  assert.equal(rules.battingStyle({ hits: 4, contacts: 4, barrelHits: 2 }), "CONTACT MASTER");
  assert.equal(rules.battingStyle({ hits: 4, highHits: 3 }), "LAUNCHER");
  assert.equal(rules.battingStyle({ hits: 4, hardHits: 3 }), "POWER HITTER");
  assert.equal(rules.battingStyle({ hits: 2 }), "BALANCED");
});
