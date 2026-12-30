// Progress lives in one record in IndexedDB. Content updates never touch it.
const FORMAT = 1;

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("gam", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function run(mode, action) {
  return open().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction("kv", mode);
    const req = action(tx.objectStore("kv"));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  }));
}

function fresh() {
  return { format: FORMAT, streak: null, words: {}, today: { day: null, count: 0 }, exam: "2027-04-11", synced: null };
}

async function load() {
  const saved = await run("readonly", s => s.get("progress"));
  if (!saved) return fresh();
  if (saved.format > FORMAT) throw new Error("This progress was saved by a newer version of the app.");
  return { ...fresh(), ...saved };
}

const save = progress => run("readwrite", s => s.put(progress, "progress"));

export { load, save };
