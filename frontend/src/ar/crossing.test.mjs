import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENES, ROUNDS, newGame, currentScene, decide, next } from "./crossing.js";

test("there are times to cross and times to wait", () => {
  assert.ok(SCENES.filter((s) => s.cross).length >= 2 && SCENES.filter((s) => !s.cross).length >= 4);
});

test("when it is safe to cross, every vehicle stops", () => {
  for (const scene of SCENES.filter((s) => s.cross)) {
    assert.notEqual(scene.signal, "stop", scene.id);
    assert.ok(scene.cars.every((c) => c.stops), scene.id);
  }
});

test("a full game scores each round once", () => {
  let game = newGame(() => 0.3);
  for (let i = 0; i < ROUNDS; i++) {
    game = decide(game, currentScene(game).cross);
    game = decide(game, !currentScene(game).cross); // a second tap changes nothing
    game = next(game);
  }
  assert.equal(game.score, ROUNDS);
  assert.equal(currentScene(game), null);
  assert.equal(next(game), game);
});
