// データ保存層（第1段階：iPhoneの中＝IndexedDBに保存）
// 第2段階では、このファイルの中身だけを Firestore 版に差し替える。
// 画面側は list / get / put / remove / exportAll / importAll だけを使うこと。

export const COLLECTIONS = [
  'vehicles',        // 車両（台帳）
  'fuelLogs',        // 給油
  'oilChanges',      // オイル交換
  'maintenanceLogs', // 整備記録
  'schedules',       // 整備予定（定期・不定期）
  'startLogs',       // エンジン始動記録
  'actionLogs',      // 定期の操作（4WDに入れる など）の記録
];

const DB_NAME = 'garage-log';
const DB_VERSION = 2; // 2: actionLogs を追加
let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of COLLECTIONS) {
        if (!db.objectStoreNames.contains(name)) {
          const os = db.createObjectStore(name, { keyPath: 'id' });
          if (name !== 'vehicles') os.createIndex('vehicleId', 'vehicleId');
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(name, mode, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(name, mode);
    const os = t.objectStore(name);
    let result;
    Promise.resolve(fn(os)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function newId() {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

// ---- 公開API（Firestore版も同じ形にする） ----

export async function list(collection) {
  return tx(collection, 'readonly', (os) => reqToPromise(os.getAll()));
}

export async function get(collection, id) {
  return tx(collection, 'readonly', (os) => reqToPromise(os.get(id)));
}

export async function put(collection, doc) {
  const now = new Date().toISOString();
  const d = { ...doc };
  if (!d.id) d.id = newId();
  if (!d.createdAt) d.createdAt = now;
  d.updatedAt = now;
  await tx(collection, 'readwrite', (os) => reqToPromise(os.put(d)));
  return d;
}

export async function remove(collection, id) {
  await tx(collection, 'readwrite', (os) => reqToPromise(os.delete(id)));
}

// 全データを1つのオブジェクトにまとめる（バックアップ・Firebase移行用）
export async function exportAll() {
  const out = { app: 'garage-log', version: 1, exportedAt: new Date().toISOString(), data: {} };
  for (const c of COLLECTIONS) out.data[c] = await list(c);
  return out;
}

// バックアップから戻す（mode: 'replace' は全消去してから入れる）
export async function importAll(obj, mode = 'replace') {
  if (!obj || obj.app !== 'garage-log' || !obj.data) throw new Error('このアプリのバックアップファイルではありません');
  for (const c of COLLECTIONS) {
    const docs = Array.isArray(obj.data[c]) ? obj.data[c] : [];
    await tx(c, 'readwrite', (os) => {
      if (mode === 'replace') os.clear();
      for (const d of docs) if (d && d.id) os.put(d);
    });
  }
}

export async function clearAll() {
  for (const c of COLLECTIONS) await tx(c, 'readwrite', (os) => os.clear());
}

// iPhoneにデータを消されにくくする（ホーム画面追加時に有効）
export async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (e) { /* 対応していない環境 */ }
  return false;
}
