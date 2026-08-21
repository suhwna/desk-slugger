"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

global.window = {
  matchMedia: () => ({ matches: true })
};
require("../motion.js");

test("every authored motion resolves to a complete finite rig", () => {
  const motion = global.window.StickMotion;
  const requiredJoints = [
    "head", "neck", "shoulder", "hip", "elbowL", "handL", "elbowR", "handR",
    "kneeL", "footL", "kneeR", "footR"
  ];
  for (const [name, clip] of Object.entries(motion.clips)) {
    for (const progress of [0, .125, .25, .5, .75, .875, 1]) {
      const pose = motion.resolvedPose(name, clip.duration * progress);
      for (const joint of requiredJoints) {
        assert.equal(Array.isArray(pose[joint]), true, `${name}.${joint} missing`);
        assert.equal(pose[joint].length, 2, `${name}.${joint} dimension`);
        assert.equal(pose[joint].every(Number.isFinite), true, `${name}.${joint} finite`);
      }
    }
  }
});

test("boss telegraph remains without emotional reaction clips", () => {
  const clips = global.window.StickMotion.clips;
  assert.ok(clips.pitcherBossSet, "pitcherBossSet missing");
  for (const name of ["pitcherFrustrated", "batterClutch", "batterCelebrate", "catcherCheer"]) {
    assert.equal(clips[name], undefined, `${name} should be removed`);
  }
});
