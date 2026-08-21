(function exposeDeskSluggerRules(root, factory) {
  "use strict";

  const rules = factory();
  if (typeof module === "object" && module.exports) module.exports = rules;
  if (root) root.DeskSluggerRules = rules;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  "use strict";

  const HOME_RUN_REWARDS = Object.freeze([
    { min: 0, points: 200, title: "LOW EXIT", tier: 0, style: "chip", color: "#71b36b", rgb: "113,179,107" },
    { min: .12, points: 300, title: "LOW DRIVE", tier: 1, style: "dust", color: "#e0c49b", rgb: "224,196,155" },
    { min: .22, points: 500, title: "RISING DRIVE", tier: 2, style: "slice", color: "#ffad5c", rgb: "255,173,92" },
    { min: .32, points: 700, title: "HIGH DRIVE", tier: 3, style: "pulse", color: "#f1cf57", rgb: "241,207,87" },
    { min: .42, points: 1000, title: "SKY SHOT", tier: 4, style: "spiral", color: "#55c3d4", rgb: "85,195,212" },
    { min: .52, points: 1200, title: "UPPER DECK", tier: 5, style: "prism", color: "#bda2ff", rgb: "189,162,255" },
    { min: .64, points: 1500, title: "ZENITH", tier: 6, style: "nova", color: "#ffffff", rgb: "255,255,255" },
    { min: .74, points: 2000, title: "ASCENSION", tier: 7, style: "plane", color: "#b7f5ff", rgb: "183,245,255" },
    { min: .84, points: 3000, title: "BEYOND", tier: 8, style: "moon", color: "#ffe9a6", rgb: "255,233,166" }
  ].map(Object.freeze));

  const BAT_TIER_UNLOCKS = Object.freeze([
    { min: 0, name: "IRON", accuracy: 0, power: 0 },
    { min: 2000, name: "BRONZE", accuracy: .006, power: .008 },
    { min: 5000, name: "SILVER", accuracy: .013, power: .017 },
    { min: 9000, name: "GOLD", accuracy: .021, power: .028 },
    { min: 14000, name: "PLATINUM", accuracy: .03, power: .04 },
    { min: 20000, name: "EMERALD", accuracy: .04, power: .053 },
    { min: 28000, name: "DIAMOND", accuracy: .052, power: .067 },
    { min: 38000, name: "MASTER", accuracy: .065, power: .082 },
    { min: 50000, name: "GRANDMASTER", accuracy: .079, power: .098 },
    { min: 65000, name: "CHALLENGER", accuracy: .095, power: .115 }
  ].map(Object.freeze));

  const FLIGHT_PHYSICS = Object.freeze({
    referenceWidth: 1920,
    referenceHeight: 1080,
    gravity: 1080 * 1.08,
    fixedStep: 1 / 120,
    airDrag: .035,
    backspinLift: .18,
    topspinDrop: .06
  });
  const ARCADE_PHYSICS = Object.freeze({
    minimumPower: .48,
    powerCurve: .74,
    baseExitSpeed: .39,
    powerExitSpeed: .68,
    minimumFlyAngle: 14,
    loftAngleAssist: 8,
    maximumLaunchAngle: 64,
    baseVerticalBoost: .035,
    maximumVerticalBoost: .28,
    minimumGravityScale: .82,
    airDrag: .029,
    backspinLift: .2,
    pitchMomentumScale: 1.35
  });
  const LUCKY_HIT_CHANCE = .01;
  const LUCKY_LAUNCH_DEGREES = 48;
  const LUCKY_HIT_PROFILE = Object.freeze({
    quality: 1,
    power: 1,
    launchDegrees: LUCKY_LAUNCH_DEGREES,
    loftAssist: 1,
    carry: 1,
    verticalBonus: .32,
    backspin: .92
  });
  const COMBO_STEPS = Object.freeze([
    { min: 0, multiplier: 1 },
    { min: 3, multiplier: 1.1 },
    { min: 5, multiplier: 1.2 },
    { min: 7, multiplier: 1.35 },
    { min: 10, multiplier: 1.5 }
  ].map(Object.freeze));
  const BOSS_DUELS = Object.freeze([
    { level: 1, min: 3000, bonus: 300 },
    { level: 2, min: 5000, bonus: 500 },
    { level: 3, min: 10000, bonus: 1000 }
  ].map(Object.freeze));
  const BATTING_STYLES = Object.freeze({
    BALANCED: "BALANCED",
    POWER_HITTER: "POWER HITTER",
    LAUNCHER: "LAUNCHER",
    CONTACT_MASTER: "CONTACT MASTER",
    SURVIVOR: "SURVIVOR",
    LUCKY_SLUGGER: "LUCKY SLUGGER"
  });

  function compareVersions(left, right) {
    const a = String(left).split(".").map((part) => Number(part) || 0);
    const b = String(right).split(".").map((part) => Number(part) || 0);
    for (let index = 0; index < Math.max(a.length, b.length); index++) {
      if ((a[index] || 0) !== (b[index] || 0)) return (a[index] || 0) - (b[index] || 0);
    }
    return 0;
  }

  function edgeReward(edgeHeight) {
    const height = Number(edgeHeight) || 0;
    for (let index = HOME_RUN_REWARDS.length - 1; index >= 0; index--) {
      if (height >= HOME_RUN_REWARDS[index].min) return HOME_RUN_REWARDS[index];
    }
    return HOME_RUN_REWARDS[0];
  }

  function scoreForBall(ball, field) {
    if (Number.isFinite(ball.edgeHeight)) return edgeReward(ball.edgeHeight).points;
    if (ball.contactType === "GROUNDER" || ball.grounded) return 100;
    const normalizedHeight = (Number(ball.maxHeight) || 0) / Math.max(1, Number(field.playHeight) || 0);
    const furthestX = Math.max(Number(ball.x) || 0, Number(ball.predictedX) || 0);
    const normalizedX = (furthestX - (Number(field.primaryX) || 0)) / Math.max(1, Number(field.playWidth) || 0);
    if (normalizedHeight > .43) return 1000;
    if (normalizedHeight > .27) return 500;
    if (normalizedHeight > .15) return 300;
    if (normalizedX > .72) return 200;
    return 100;
  }

  function pitchStageForScore(score) {
    const value = Math.max(0, Number(score) || 0);
    if (value < 500) return 0;
    if (value < 1000) return 1;
    if (value < 2000) return 2;
    if (value < 3000) return 3;
    if (value < 4000) return 4;
    if (value < 5000) return 5;
    if (value < 10000) return 6;
    return 7;
  }

  function difficultyPointsForHit(points) {
    return Math.min(700, Math.max(0, Number(points) || 0));
  }

  function pitchMomentumBonus(speed) {
    const value = Math.max(0, Number(speed) || 0);
    return Math.min(.08, Math.max(0, (value - 360) / 740 * .08));
  }

  function isLuckyHit(randomValue) {
    const roll = Number(randomValue);
    return Number.isFinite(roll) && roll >= 0 && roll < LUCKY_HIT_CHANCE;
  }

  function comboMultiplier(combo) {
    const count = Math.max(0, Math.floor(Number(combo) || 0));
    for (let index = COMBO_STEPS.length - 1; index >= 0; index--) {
      if (count >= COMBO_STEPS[index].min) return COMBO_STEPS[index].multiplier;
    }
    return 1;
  }

  function scoreWithCombo(points, combo) {
    const base = Math.max(0, Number(points) || 0);
    return Math.round(base * comboMultiplier(combo) / 100) * 100;
  }

  function contactEnergy(contact = {}) {
    const tipSpeed = Math.max(0, Number(contact.tipSpeed) || 0);
    const quality = Math.max(0, Math.min(1, Number(contact.quality) || 0));
    const center = Math.max(0, Math.min(1, Number(contact.center) || 0));
    const sweet = Math.max(0, Math.min(1, Number(contact.sweet) || 0));
    const contactT = Math.max(0, Math.min(1, Number(contact.contactT) || 0));
    const batPower = Math.max(0, Number(contact.batPower) || 0);
    const leverT = Math.max(0, Math.min(1, (contactT - .08) / .78));
    const leverSmooth = leverT * leverT * (3 - 2 * leverT);
    const lever = .34 + leverSmooth * .66;
    const accuracy = center * .56 + sweet * .44;
    // The tip velocity is already the player's measured swing speed. Treat the
    // contact point and accuracy as energy-transfer modifiers instead of
    // multiplying the full lever penalty into that speed a second time. This
    // preserves weak handle/mishit contact without turning an ordinary solid
    // swing into a dead ball.
    const leverFactor = .78 + lever * .22;
    const accuracyFactor = .84 + Math.pow(accuracy, .72) * .16;
    const normalizedAccuracy = Math.min(1, accuracy / .65);
    const accuracySmooth = normalizedAccuracy * normalizedAccuracy * (3 - 2 * normalizedAccuracy);
    const mishitFactor = .62 + accuracySmooth * .38;
    const contactSpeed = tipSpeed * lever;
    const rawPower = (tipSpeed / 620) * (.74 + quality * .72) * (1 + batPower)
      * leverFactor * accuracyFactor * mishitFactor;
    const contactPointCeiling = .82 + lever * .18;
    return Object.freeze({
      power: Math.max(.38, Math.min(contactPointCeiling, rawPower)),
      contactSpeed,
      lever,
      accuracy
    });
  }

  function arcadeHitProfile(contact = {}) {
    const rawPower = Math.max(0, Math.min(1, Number(contact.power) || 0));
    const quality = Math.max(0, Math.min(1, Number(contact.quality) || 0));
    const upward = Math.max(-1, Math.min(1, Number(contact.upward) || 0));
    const undercut = Math.max(-1, Math.min(1, Number(contact.undercut) || 0));
    const loftIntent = Math.max(0, Math.min(1, Number(contact.loftIntent) || 0));
    const originalLaunch = Math.max(-12, Math.min(72, Number(contact.launchDegrees) || 0));
    const pitchMomentum = Math.max(0, Math.min(.08, Number(contact.pitchMomentumBonus) || 0));
    const luckyHit = Boolean(contact.luckyHit);
    if (luckyHit) {
      const exitSpeed = FLIGHT_PHYSICS.referenceWidth
        * (ARCADE_PHYSICS.baseExitSpeed + ARCADE_PHYSICS.powerExitSpeed)
        * (1 + pitchMomentum * ARCADE_PHYSICS.pitchMomentumScale);
      return Object.freeze({
        power: 1,
        launchDegrees: LUCKY_HIT_PROFILE.launchDegrees,
        exitSpeed,
        verticalBoost: 1 + ARCADE_PHYSICS.maximumVerticalBoost,
        gravityScale: ARCADE_PHYSICS.minimumGravityScale,
        backspin: 1,
        dragRate: ARCADE_PHYSICS.airDrag
      });
    }

    const power = Math.min(1, ARCADE_PHYSICS.minimumPower
      + (1 - ARCADE_PHYSICS.minimumPower) * Math.pow(rawPower, ARCADE_PHYSICS.powerCurve));
    const solidContact = Math.max(0, Math.min(1, (quality - .32) / .68));
    const topped = upward < -.2 || undercut < -.3 || originalLaunch < 8;
    let launchDegrees = originalLaunch;
    if (!topped) {
      launchDegrees += 2 + loftIntent * ARCADE_PHYSICS.loftAngleAssist + solidContact * 2;
      launchDegrees = Math.max(ARCADE_PHYSICS.minimumFlyAngle, launchDegrees);
    }
    launchDegrees = Math.max(-8, Math.min(ARCADE_PHYSICS.maximumLaunchAngle, launchDegrees));
    const usefulLoft = Math.max(0, Math.min(1, (launchDegrees - 12) / 45));
    const verticalBonus = ARCADE_PHYSICS.baseVerticalBoost
      + usefulLoft * .13 + loftIntent * .06 + solidContact * .025;
    const exitSpeed = FLIGHT_PHYSICS.referenceWidth
      * (ARCADE_PHYSICS.baseExitSpeed + power * ARCADE_PHYSICS.powerExitSpeed)
      * (1 + pitchMomentum * ARCADE_PHYSICS.pitchMomentumScale);
    const gravityScale = Math.max(ARCADE_PHYSICS.minimumGravityScale,
      Math.min(.97, .97 - usefulLoft * .08 - solidContact * .025));
    const backspin = Math.max(-1, Math.min(1,
      undercut * .58 + upward * .34 + usefulLoft * .28));
    return Object.freeze({
      power,
      launchDegrees,
      exitSpeed,
      verticalBoost: 1 + Math.min(ARCADE_PHYSICS.maximumVerticalBoost, verticalBonus),
      gravityScale,
      backspin,
      dragRate: ARCADE_PHYSICS.airDrag * Math.max(.72, Math.min(1.08, exitSpeed / 1900))
    });
  }

  function pitchReadabilityProfile(pitch = {}) {
    const duration = Math.max(.2, Number(pitch.duration) || .8);
    const bossLevel = Math.max(0, Math.min(3, Math.floor(Number(pitch.bossLevel) || 0)));
    const speed = Math.max(0, Math.min(1, (.8 - duration) / .5));
    const boss = bossLevel / 3;
    const intensity = Math.max(0, Math.min(1, speed * .58 + boss * .62));
    return Object.freeze({
      intensity,
      trailLifeScale: 1 + intensity * .72,
      trailAlphaScale: 1 + intensity * .9,
      trailPointBonus: Math.round(intensity * 8),
      outlineAlpha: bossLevel ? .24 + intensity * .36 : intensity * .12,
      releaseFlashLife: .09 + intensity * .09,
      vanishReappearProgress: Math.max(.45, .59 - bossLevel * .035),
      trueTrailAlpha: bossLevel ? .13 + intensity * .19 : 0
    });
  }

  function samplePitchPath(pitch = {}, elapsed = 0) {
    const duration = Math.max(1e-6, Number(pitch.duration) || 1);
    const u = Math.max(0, Math.min(1, (Number(elapsed) || 0) / duration));
    const acceleration = Math.max(0, Math.min(1, Number(pitch.acceleration) || 0));
    const spacing = u * (1 - acceleration) + u * u * acceleration;
    const spacingDerivative = 1 - acceleration + 2 * acceleration * u;
    const curveEnvelope = Math.sin(u * Math.PI);
    const curveDerivative = Math.cos(u * Math.PI) * Math.PI;
    const lateShape = 4 * u * u * u * (1 - u);
    const lateDerivative = 12 * u * u - 16 * u * u * u;
    const wobbleCycles = Math.max(0, Number(pitch.wobbleCycles) || 0);
    const wobblePhase = u * Math.PI * wobbleCycles;
    const wobblePhaseDerivative = Math.PI * wobbleCycles;
    const wobble = Number(pitch.wobble) || 0;
    const depthWobble = Number(pitch.depthWobble) || 0;
    const wobbleValue = Math.sin(wobblePhase) * wobble * curveEnvelope;
    const wobbleDerivative = wobble * (
      Math.cos(wobblePhase) * wobblePhaseDerivative * curveEnvelope
      + Math.sin(wobblePhase) * curveDerivative
    );
    const depthWave = Math.cos(wobblePhase * .86) * depthWobble * curveEnvelope;
    const depthWaveDerivative = depthWobble * (
      -Math.sin(wobblePhase * .86) * wobblePhaseDerivative * .86 * curveEnvelope
      + Math.cos(wobblePhase * .86) * curveDerivative
    );
    const startX = Number(pitch.startX) || 0;
    const startY = Number(pitch.startY) || 0;
    const targetX = Number(pitch.targetX) || 0;
    const targetY = Number(pitch.targetY) || 0;
    const curve = Number(pitch.curve) || 0;
    const lateBreak = Number(pitch.lateBreak) || 0;
    const pitchDepth = Number(pitch.pitchDepth) || 0;
    return Object.freeze({
      u,
      x: startX + (targetX - startX) * spacing,
      y: startY + (targetY - startY) * spacing + curveEnvelope * curve + lateShape * lateBreak + wobbleValue,
      depth: pitchDepth * u + depthWave,
      vx: ((targetX - startX) * spacingDerivative) / duration,
      vy: ((targetY - startY) * spacingDerivative + curveDerivative * curve + lateDerivative * lateBreak + wobbleDerivative) / duration,
      depthV: (pitchDepth + depthWaveDerivative) / duration
    });
  }

  function closestPointOnSegment3d(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = (end.z || 0) - (start.z || 0);
    const lengthSquared = dx * dx + dy * dy + dz * dz;
    const t = lengthSquared > 1e-12
      ? Math.max(0, Math.min(1, (
        (point.x - start.x) * dx
        + (point.y - start.y) * dy
        + ((point.z || 0) - (start.z || 0)) * dz
      ) / lengthSquared))
      : 0;
    const x = start.x + dx * t;
    const y = start.y + dy * t;
    const z = (start.z || 0) + dz * t;
    return Object.freeze({
      t, x, y, z,
      distance: Math.hypot(point.x - x, point.y - y, (point.z || 0) - z)
    });
  }

  function sweptPointSegmentContact(pointFrom, pointTo, segmentFrom, segmentTo, radius = 0) {
    const safeRadius = Math.max(.001, Number(radius) || 0);
    const pointTravel = Math.hypot(
      pointTo.x - pointFrom.x,
      pointTo.y - pointFrom.y,
      (pointTo.z || 0) - (pointFrom.z || 0)
    );
    const startTravel = Math.hypot(
      segmentTo.start.x - segmentFrom.start.x,
      segmentTo.start.y - segmentFrom.start.y,
      (segmentTo.start.z || 0) - (segmentFrom.start.z || 0)
    );
    const endTravel = Math.hypot(
      segmentTo.end.x - segmentFrom.end.x,
      segmentTo.end.y - segmentFrom.end.y,
      (segmentTo.end.z || 0) - (segmentFrom.end.z || 0)
    );
    const steps = Math.max(2, Math.min(160, Math.ceil((pointTravel + Math.max(startTravel, endTravel)) / (safeRadius * .28))));
    const sampleAt = (sweep) => {
      const mix = (left, right, key) => (Number(left[key]) || 0) + ((Number(right[key]) || 0) - (Number(left[key]) || 0)) * sweep;
      const point = {
        x: mix(pointFrom, pointTo, "x"),
        y: mix(pointFrom, pointTo, "y"),
        z: mix(pointFrom, pointTo, "z")
      };
      const start = {
        x: mix(segmentFrom.start, segmentTo.start, "x"),
        y: mix(segmentFrom.start, segmentTo.start, "y"),
        z: mix(segmentFrom.start, segmentTo.start, "z")
      };
      const end = {
        x: mix(segmentFrom.end, segmentTo.end, "x"),
        y: mix(segmentFrom.end, segmentTo.end, "y"),
        z: mix(segmentFrom.end, segmentTo.end, "z")
      };
      const closest = closestPointOnSegment3d(point, start, end);
      return { ...closest, sweep, point, start, end };
    };
    let best = null;
    for (let index = 0; index <= steps; index++) {
      const sweep = index / steps;
      const sample = sampleAt(sweep);
      if (!best || sample.distance < best.distance) best = sample;
      if (sample.distance > safeRadius) continue;
      if (index === 0) return Object.freeze(sample);
      let low = (index - 1) / steps;
      let high = sweep;
      for (let iteration = 0; iteration < 14; iteration++) {
        const middle = (low + high) * .5;
        if (sampleAt(middle).distance <= safeRadius) high = middle;
        else low = middle;
      }
      return Object.freeze(sampleAt(high));
    }
    return best ? Object.freeze(best) : null;
  }

  function timeToHorizontalPosition(state = {}, targetX, maxSeconds = Infinity) {
    const x = Number(state.x) || 0;
    const vx = Number(state.vx) || 0;
    const target = Number(targetX) || 0;
    const delta = target - x;
    if (Math.abs(delta) < 1e-9) return 0;
    if (vx === 0 || Math.sign(delta) !== Math.sign(vx)) return null;
    const dragRate = Math.max(1e-9, Number(state.dragRate) || FLIGHT_PHYSICS.airDrag);
    const remaining = 1 - delta * dragRate / vx;
    if (remaining <= 0 || remaining > 1) return null;
    const time = -Math.log(remaining) / dragRate;
    return time <= Math.max(0, Number(maxSeconds)) ? time : null;
  }

  function isFoulContact(contact = {}) {
    if (contact.luckyHit) return false;
    const quality = Math.max(0, Number(contact.quality) || 0);
    const power = Math.max(0, Number(contact.power) || 0);
    const center = Math.max(0, Number(contact.center) || 0);
    const sweet = Math.max(0, Number(contact.sweet) || 0);
    const direction = Math.max(0, Number(contact.direction) || 0);
    const poorCenter = center < .22;
    const poorSweetSpot = sweet < .23;
    const glancingDirection = direction < .11;
    const mishitIndicators = Number(poorCenter) + Number(poorSweetSpot) + Number(glancingDirection);
    return quality < .52 && power < .62 && mishitIndicators >= 2;
  }

  function nextBossDuel(difficultyScore, completedLevels = []) {
    const score = Math.max(0, Number(difficultyScore) || 0);
    const completed = new Set(Array.from(completedLevels || [], Number));
    return BOSS_DUELS.find((duel) => score >= duel.min && !completed.has(duel.level)) || null;
  }

  function battingStyle(stats = {}) {
    const hits = Math.max(0, Number(stats.hits) || 0);
    const contacts = Math.max(hits, Number(stats.contacts) || 0, 1);
    const ratio = (value, total = hits || 1) => Math.max(0, Number(value) || 0) / Math.max(1, total);
    if ((Number(stats.luckyHits) || 0) > 0) return BATTING_STYLES.LUCKY_SLUGGER;
    if ((Number(stats.twoStrikeFouls) || 0) >= 3) return BATTING_STYLES.SURVIVOR;
    if (hits >= 3 && ratio((Number(stats.perfectHits) || 0) + (Number(stats.barrelHits) || 0), contacts) >= .5) {
      return BATTING_STYLES.CONTACT_MASTER;
    }
    if (hits >= 3 && ratio(stats.highHits) >= .55) return BATTING_STYLES.LAUNCHER;
    if (hits >= 3 && ratio(stats.hardHits) >= .55) return BATTING_STYLES.POWER_HITTER;
    return BATTING_STYLES.BALANCED;
  }

  function advanceFlight(state, duration) {
    const x = Number(state.x) || 0;
    const z = Number(state.z) || 0;
    const vx = Number(state.vx) || 0;
    const vz = Number(state.vz) || 0;
    const gravityScale = Math.max(.2, Number(state.gravityScale) || 1);
    const backspin = Math.max(-1, Math.min(1, Number(state.backspin) || 0));
    const dt = Math.max(0, Number(duration) || 0);
    const initialSpeed = Math.max(0, Number(state.aeroSpeed) || Math.hypot(vx, vz));
    const speedRatio = Math.max(.25, Math.min(1.2, initialSpeed / 900));
    const dragRate = Math.max(1e-6, Number(state.dragRate)
      || FLIGHT_PHYSICS.airDrag * Math.max(.45, Math.min(1.35, initialSpeed / 900)));
    const liftAcceleration = Number.isFinite(state.liftAcceleration)
      ? state.liftAcceleration
      : FLIGHT_PHYSICS.gravity * (
        FLIGHT_PHYSICS.backspinLift * Math.max(0, backspin)
        - FLIGHT_PHYSICS.topspinDrop * Math.max(0, -backspin)
      ) * speedRatio;
    const verticalAcceleration = -FLIGHT_PHYSICS.gravity * gravityScale + liftAcceleration;
    const decay = Math.exp(-dragRate * dt);
    const accelerationVelocity = verticalAcceleration / dragRate;
    const distanceFactor = (1 - decay) / dragRate;
    const nextVx = vx * decay;
    const nextVz = vz * decay + accelerationVelocity * (1 - decay);
    const nextX = x + vx * distanceFactor;
    const nextZ = z + (vz - accelerationVelocity) * distanceFactor + accelerationVelocity * dt;
    return {
      x: nextX, z: nextZ, vx: nextVx, vz: nextVz,
      gravityScale, backspin, aeroSpeed: initialSpeed, dragRate, liftAcceleration
    };
  }

  function predictFloorContact(state, floor = 0, maxSeconds = 8) {
    let elapsed = 0;
    let current = { ...state };
    const limit = Math.max(0, Number(maxSeconds) || 0);
    if ((Number(current.z) || 0) <= floor) return { ...current, time: 0 };
    while (elapsed < limit) {
      const dt = Math.min(FLIGHT_PHYSICS.fixedStep, limit - elapsed);
      const next = advanceFlight(current, dt);
      if (next.z <= floor) {
        let low = 0;
        let high = dt;
        for (let index = 0; index < 14; index++) {
          const middle = (low + high) * .5;
          if (advanceFlight(current, middle).z > floor) low = middle;
          else high = middle;
        }
        const contact = advanceFlight(current, high);
        return {
          ...contact,
          z: floor,
          time: elapsed + high
        };
      }
      current = next;
      elapsed += dt;
    }
    return null;
  }

  function batTierIndexForScore(score) {
    const value = Math.max(0, Number(score) || 0);
    for (let index = BAT_TIER_UNLOCKS.length - 1; index >= 0; index--) {
      if (value >= BAT_TIER_UNLOCKS[index].min) return index;
    }
    return 0;
  }

  return Object.freeze({
    HOME_RUN_REWARDS,
    BAT_TIER_UNLOCKS,
    FLIGHT_PHYSICS,
    ARCADE_PHYSICS,
    LUCKY_HIT_CHANCE,
    LUCKY_LAUNCH_DEGREES,
    LUCKY_HIT_PROFILE,
    COMBO_STEPS,
    BOSS_DUELS,
    BATTING_STYLES,
    compareVersions,
    edgeReward,
    scoreForBall,
    pitchStageForScore,
    difficultyPointsForHit,
    pitchMomentumBonus,
    isLuckyHit,
    comboMultiplier,
    scoreWithCombo,
    contactEnergy,
    arcadeHitProfile,
    pitchReadabilityProfile,
    samplePitchPath,
    closestPointOnSegment3d,
    sweptPointSegmentContact,
    timeToHorizontalPosition,
    isFoulContact,
    nextBossDuel,
    battingStyle,
    advanceFlight,
    predictFloorContact,
    batTierIndexForScore
  });
});
