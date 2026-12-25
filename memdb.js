/* In-memory implementation of the same document API as the platform `db` capability.
   Used (a) as a clearly-labelled session-only fallback and (b) by the automated browser tests. */
(function (root) {
  const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  function merge(a, b) {
    const out = { ...a };
    for (const k of Object.keys(b)) out[k] = isObj(b[k]) && isObj(a[k]) ? merge(a[k], b[k]) : clone(b[k]);
    return out;
  }
  function createMemDb(opts) {
    opts = opts || {};
    const docs = new Map();
    const listeners = new Set();
    const delay = opts.delay || 0;
    const hooks = [];
    const fire = () => hooks.forEach((h) => h()) || setTimeout(() => listeners.forEach((f) => f()), delay);
    const meta = { fromCache: false, hasPendingWrites: false };
    const snapDoc = (path) => ({ id: path.split('/').pop(), exists: true, data: () => clone(docs.get(path)), metadata: meta });
    const childPaths = (col) => [...docs.keys()].filter((p) => p.startsWith(col + '/') && p.split('/').length === col.split('/').length + 1).sort();
    function docRef(path) {
      if (path.split('/').length % 2) throw new TypeError('document path needs an even number of segments: ' + path);
      return {
        id: path.split('/').pop(), path,
        async get() { return docs.has(path) ? snapDoc(path) : { id: path.split('/').pop(), exists: false, data: () => undefined, metadata: meta }; },
        async set(d) { if (!isObj(d)) throw { code: 'invalid_argument', message: 'body' }; docs.set(path, clone(d)); fire(); },
        async update(d) { if (!docs.has(path)) throw { code: 'invalid_argument', message: 'missing document' }; docs.set(path, merge(docs.get(path), d)); fire(); },
        async delete() { docs.delete(path); fire(); },
        onSnapshot(next) { let last; const f = () => { const s = docs.has(path) ? JSON.stringify(docs.get(path)) : null; if (s === last) return; last = s; next(docs.has(path) ? snapDoc(path) : { id: path.split('/').pop(), exists: false, data: () => undefined, metadata: meta }); }; listeners.add(f); setTimeout(f, delay); return () => listeners.delete(f); },
        collection(p) { return colRef(path + '/' + p); },
      };
    }
    function colRef(path) {
      if (!(path.split('/').length % 2)) throw new TypeError('collection path needs an odd number of segments: ' + path);
      const snapshot = () => { const d = childPaths(path).map(snapDoc); return { docs: d, size: d.length, empty: !d.length, metadata: meta, docChanges: () => [] }; };
      return {
        path, doc: (id) => docRef(path + '/' + (id || Math.random().toString(36).slice(2))),
        async get() { return snapshot(); },
        onSnapshot(next) { let last; const f = () => { const s = JSON.stringify(childPaths(path).map((p) => docs.get(p))); if (s === last) return; last = s; next(snapshot()); }; listeners.add(f); setTimeout(f, delay); return () => listeners.delete(f); },
      };
    }
    return { doc: docRef, collection: colRef, _docs: docs, _onChange: (h) => hooks.push(h) };
  }
  root.createMemDb = createMemDb;
})(typeof window !== 'undefined' ? window : globalThis);
