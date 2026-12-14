import { test } from "node:test";
import assert from "node:assert/strict";
import { passwordChecks, passwordStrength, suggestUsername } from "./accounts.js";

test("weak passwords score 1", () => {
  for (const weak of ["short1", "onlyletters", "password123", "Qwerty@2026", "aaaaaaa1", "meera2026xy"]) {
    assert.equal(passwordStrength(weak, "Meera K", "meera@example.com"), 1, weak);
  }
});

test("longer and more varied passwords score higher", () => {
  assert.equal(passwordStrength(""), 0);
  assert.equal(passwordStrength("monsoon42"), 2);
  assert.equal(passwordStrength("rainy-Morning-42"), 4);
  assert.ok(passwordChecks("rainy-Morning-42").every((c) => c.pass));
});

test("suggested names fit the rules", () => {
  assert.match(suggestUsername(), /^[a-z]+-[a-z]+-\d+$/);
});
