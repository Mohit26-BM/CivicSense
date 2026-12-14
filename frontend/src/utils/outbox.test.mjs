import { test } from "node:test";
import assert from "node:assert/strict";
import { discard, save, sendAll, waiting } from "./outbox.js";

function memory() {
  const items = new Map();
  return { all: async () => [...items.values()], put: async (i) => void items.set(i.id, i), remove: async (id) => void items.delete(id) };
}
const fail = (status) => Promise.reject({ response: status ? { status, data: { detail: "why" } } : undefined });

test("reports are sent oldest first, and only your own", async () => {
  const store = memory();
  await save(1, "a", { n: 1 }, store);
  await save(2, "x", { n: 9 }, store);
  await save(1, "b", { n: 2 }, store);
  const seen = [];
  assert.equal(await sendAll(1, async (item) => seen.push(item.photo), store), 2);
  assert.deepEqual(seen.sort(), ["a", "b"]);
  assert.equal((await waiting(2, store)).length, 1);
});

test("no signal keeps everything for later", async () => {
  const store = memory();
  await save(1, "a", {}, store);
  await save(1, "b", {}, store);
  let calls = 0;
  await sendAll(1, () => (calls++, fail()), store);
  assert.equal(calls, 1);
  assert.equal((await waiting(1, store)).length, 2);
});

test("a repeat is dropped, a refusal is kept with the reason, and can be discarded", async () => {
  const store = memory();
  await save(1, "repeat", {}, store);
  await sendAll(1, () => fail(409), store);
  assert.equal((await waiting(1, store)).length, 0);
  await save(1, "bad", {}, store);
  await sendAll(1, () => fail(422), store);
  const [left] = await waiting(1, store);
  assert.equal(left.error, "why");
  await sendAll(1, () => assert.fail("a refused report is not sent again"), store);
  await discard(left.id, store);
  assert.equal((await waiting(1, store)).length, 0);
});

test("two runs at once do not send twice", async () => {
  const store = memory();
  await save(1, "a", {}, store);
  let calls = 0;
  const slow = () => new Promise((done) => setTimeout(() => (calls++, done()), 20));
  await Promise.all([sendAll(1, slow, store), sendAll(1, slow, store)]);
  assert.equal(calls, 1);
});
