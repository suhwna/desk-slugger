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

test("cinematic AI sprites retain procedural fallbacks", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.match(source, /aiPlaneSprite\.src = "assets\/cinematic-plane\.png"/);
  assert.match(source, /aiBurningPlaneSprite\.src = "assets\/cinematic-plane-burning\.png"/);
  assert.match(source, /aiMoonSprite\.src = "assets\/cinematic-moon\.png"/);
  assert.match(source, /aiDamagedMoonSprite\.src = "assets\/cinematic-moon-damaged\.png"/);
  assert.match(source, /function cachedPlaneSprite\(\)/);
  assert.match(source, /function cachedBurningPlaneSprite\(\)/);
  assert.match(source, /function cachedMoonSprite\(radius\)/);
  assert.match(source, /function cachedDamagedMoonSprite\(radius\)/);
  assert.match(source, /globalCompositeOperation = "destination-in"/);
  assert.match(source, /if \(!burningPlane\)/);
  assert.match(source, /if \(!damagedMoon\)/);
  assert.match(source, /const size = clamp\(field\.playWidth \* \.094, 96, 168\)/);
  assert.ok(packageJson.build.files.includes("assets/*.png"));
  assert.ok(fs.statSync(path.join(__dirname, "..", "icon.ico")).size > 100000);
  assert.ok(fs.statSync(path.join(__dirname, "..", "icon-tray.png")).size > 1000);
  assert.ok(fs.statSync(path.join(__dirname, "..", "assets", "cinematic-plane.png")).size > 10000);
  assert.ok(fs.statSync(path.join(__dirname, "..", "assets", "cinematic-moon.png")).size > 10000);
  assert.ok(fs.statSync(path.join(__dirname, "..", "assets", "cinematic-plane-burning.png")).size > 10000);
  assert.ok(fs.statSync(path.join(__dirname, "..", "assets", "cinematic-moon-damaged.png")).size > 10000);
});

test("batted balls retain a visible strength-specific flight signature", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  assert.match(source, /function battedFlightEffect\(strengthIndex, trajectory, power, luckyHit = false, foul = false\)/);
  assert.match(source, /kind: trajectory >= 5 \? "electric" : "fire"/);
  assert.match(source, /kind: "plasma"/);
  assert.match(source, /function addFlightSignatureImpact\(/);
  assert.match(source, /function drawBattedFlightEffect\(/);
  assert.match(source, /drawBattedFlightEffect\(shown, screenY, battedTrail, visibility\)/);
  assert.match(source, /function drawFlightEffectPreview\(\)/);
  assert.match(source, /flightEffectPreview = \{ profile, started: performance\.now\(\), duration: 1\.35 \}/);
  assert.match(source, /ball\.trail = \[\];[\s\S]*?ball\.flightEffect = null;/);
  assert.match(source, /const drawTrajectoryRibbon = \(/);
  assert.match(source, /function flightEffectTrailProfile\(kind\)/);
  assert.match(source, /const drawTrajectoryNodes = \(/);
});

test("strong contact gets its own visible impact and longer perfect hit-stop", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "renderer.js"), "utf8");
  assert.match(source, /let impactSignatures = \[\];/);
  assert.match(source, /precisionFreezeFrames = perfectContact \? \.75/);
  assert.match(source, /impactSignatures\.push\(\{ kind: profile\.kind/);
  assert.match(source, /for \(const signature of impactSignatures\)/);
  assert.match(source, /signature\.kind === "fire"/);
  assert.match(source, /signature\.kind === "electric"/);
  assert.match(source, /signature\.kind === "plasma"/);
  assert.match(source, /const RENDER_PIXEL_BUDGET = 6_600_000/);
  assert.match(source, /effectDensity = clamp\(dpr \/ nativeDpr, \.55, 1\)/);
});
