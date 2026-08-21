"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("foul effects calculate their profile before the arcade hit conversion", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  const foulBranch = source.slice(
    source.indexOf("if (GameRules.isFoulContact"),
    source.indexOf("const arcade = GameRules.arcadeHitProfile")
  );
  assert.match(foulBranch, /const foulStrengthIndex = hitStrengthIndex/);
  assert.match(foulBranch, /const foulTrajectory = trajectoryIndex/);
  assert.match(foulBranch, /strengthIndex: foulStrengthIndex/);
  assert.match(foulBranch, /trajectoryIndex: foulTrajectory/);
  assert.doesNotMatch(foulBranch, /\n\s*strengthIndex,\s*\n/);
});
