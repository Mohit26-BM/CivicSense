// Reports made without a signal wait here, on the phone, until they can be sent.

const DB = "sudhaar", STORE = "outbox";
export const CHANGED = "outbox-changed";

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const phoneStore = {
  all: () => run("readonly", (s) => s.getAll()),
  put: (item) => run("readwrite", (s) => s.put(item)),
  remove: (id) => run("readwrite", (s) => s.delete(id)),
};

const changed = () => globalThis.dispatchEvent?.(new Event(CHANGED));

export async function save(userId, photo, fields, store = phoneStore) {
  await store.put({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId, createdAt: Date.now(), photo, fields, error: null });
  changed();
}

export async function waiting(userId, store = phoneStore) {
  return (await store.all()).filter((item) => item.userId === userId).sort((a, b) => a.createdAt - b.createdAt);
}

export async function discard(id, store = phoneStore) {
  await store.remove(id);
  changed();
}

// The server said these will never be accepted as they are.
const REFUSED = [400, 413, 422];
let sending = null;

// Send what is waiting, oldest first. Only one run at a time, so nothing goes twice.
export function sendAll(userId, send, store = phoneStore) {
  if (sending) return sending;
  sending = (async () => {
    let sent = 0;
    for (const item of await waiting(userId, store)) {
      if (item.error) continue;
      try {
        await send(item);
        await store.remove(item.id);
        sent += 1;
      } catch (err) {
        const status = err.response?.status;
        if (status === 409) {
          await store.remove(item.id); // already reported
        } else if (REFUSED.includes(status)) {
          await store.put({ ...item, error: err.response.data?.detail ?? "Not accepted" });
        } else {
          break; // no signal, signed out or the server is busy: try again later
        }
      }
    }
    changed();
    return sent;
  })().finally(() => {
    sending = null;
  });
  return sending;
}
