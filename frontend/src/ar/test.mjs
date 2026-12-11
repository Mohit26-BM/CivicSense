// Run with:  npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { answer, currentItem, newGame, ITEMS, ROUND, BINS } from "./sorting.js";
import { bearingDegrees, cameraHeading, distanceMetres, smoothHeading, turnTo } from "./geo.js";

const close = (actual, expected, slack = 0.5) =>
  assert.ok(Math.abs(turnTo(actual, expected)) <= slack, `${actual} is not ${expected}`);

test("every item belongs to a bin", () => {
  assert.ok(ITEMS.every((item) => item.bin in BINS));
});

test("a round scores right and wrong answers and then ends", () => {
  let game = newGame(() => 0.3);
  assert.equal(game.items.length, ROUND);
  assert.equal(new Set(game.items.map((i) => i.name)).size, ROUND);
  game = answer(game, currentItem(game).bin);
  assert.equal(game.score, 1);
  game = answer(game, "nonsense");
  assert.equal(game.score, 1);
  assert.equal(game.last.correct, false);
  while (currentItem(game)) game = answer(game, currentItem(game).bin);
  assert.equal(game.score, ROUND - 1);
  assert.equal(answer(game, "wet"), game);
});

test("bearings and distance", () => {
  close(bearingDegrees(28.6, 77.2, 28.7, 77.2), 0);
  close(bearingDegrees(28.6, 77.2, 28.6, 77.3), 90);
  close(bearingDegrees(28.6, 77.2, 28.5, 77.2), 180);
  const metres = distanceMetres(28.6, 77.2, 28.601, 77.2);
  assert.ok(metres > 110 && metres < 112, String(metres));
});

test("heading of an upright phone", () => {
  close(cameraHeading(0, 90, 0), 0); // facing north
  close(cameraHeading(270, 90, 0), 90); // east
  close(cameraHeading(180, 90, 0), 180); // south
  close(cameraHeading(90, 90, 0), 270); // west
  close(cameraHeading(0, 70, 0), 0); // tilted a little back, still north
});

test("turns and smoothing go the short way", () => {
  assert.equal(turnTo(10, 350), 20);
  assert.equal(turnTo(350, 10), -20);
  close(smoothHeading(350, 10, 0.5), 0);
  assert.equal(smoothHeading(null, 123), 123);
});
