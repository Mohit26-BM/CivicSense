// The road-crossing game, independent of how it is drawn.
// India drives on the left: traffic in the nearer lane comes from your right.

export const SCENES = [
  { id: "clear", signal: "walk", cars: [{ lane: "near", stops: true }, { lane: "far", stops: true }], cross: true,
    why: "The walk signal is on and both lanes have stopped. Still look both ways as you go." },
  { id: "red", signal: "stop", cars: [{ lane: "near" }, { lane: "far" }], cross: false,
    why: "The signal is red for you and traffic is moving. Wait for the green figure." },
  { id: "jumper", signal: "walk", cars: [{ lane: "near", bike: true }, { lane: "far", stops: true }], cross: false,
    why: "A two-wheeler is not stopping. A green signal does not stop a vehicle: your eyes do." },
  { id: "empty-red", signal: "stop", cars: [], cross: false,
    why: "The road looks empty, but the signal is red. A vehicle can arrive faster than you can cross." },
  { id: "turning", signal: "walk", cars: [{ lane: "near", stops: true }, { lane: "far" }], cross: false,
    why: "The far lane has not stopped. Check every lane, not only the one in front of you." },
  { id: "ambulance", signal: "walk", cars: [{ lane: "near", stops: true }, { lane: "far", ambulance: true }], cross: false,
    why: "An ambulance is coming with its siren on. Let it pass first." },
  { id: "zebra-clear", signal: "none", cars: [{ lane: "near", stops: true }], cross: true,
    why: "The car has stopped for you at the zebra crossing and the other lane is empty. Cross, and keep looking." },
  { id: "zebra-close", signal: "none", cars: [{ lane: "near" }], cross: false,
    why: "That car is close and still moving. It cannot stop in time. Wait until it has stopped or gone." },
];

export const ROUNDS = SCENES.length;

export function newGame(random = Math.random) {
  const scenes = [...SCENES];
  for (let i = scenes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [scenes[i], scenes[j]] = [scenes[j], scenes[i]];
  }
  return { scenes, index: 0, score: 0, answer: null };
}

export const currentScene = (game) => game.scenes[game.index] ?? null;

// Answer the scene on screen; it stays there until next() so the result can be read.
export function decide(game, cross) {
  const scene = currentScene(game);
  if (!scene || game.answer) return game;
  const correct = scene.cross === cross;
  return { ...game, score: game.score + (correct ? 1 : 0), answer: { cross, correct } };
}

export const next = (game) => (game.answer ? { ...game, index: game.index + 1, answer: null } : game);
