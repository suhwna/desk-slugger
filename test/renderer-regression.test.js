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

test("prestige and combo auras illuminate the complete bat silhouette", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  const prestigeStart = source.indexOf("if (tier.prestige) {");
  const comboStart = source.indexOf("if (combo >= 3)", prestigeStart);
  const bodyStart = source.indexOf("ctx.strokeStyle = rim", comboStart);
  const prestigeAura = source.slice(prestigeStart, comboStart);
  const comboAura = source.slice(comboStart, bodyStart);
  const wholeBatStroke = /moveTo\(bat\.x1, bat\.y1\); ctx\.lineTo\(bat\.x2, bat\.y2\)/;
  assert.match(prestigeAura, wholeBatStroke);
  assert.match(comboAura, wholeBatStroke);
});

test("a foul immediately breaks the current hit combo", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  const foulStart = source.indexOf("function beginFoulBall");
  const swingStart = source.indexOf("function checkSwing", foulStart);
  const foulHandler = source.slice(foulStart, swingStart);
  assert.match(foulHandler, /runStats\.fouls\+\+;[\s\S]*?combo = 0;[\s\S]*?ball\.hit = true;/);
});
