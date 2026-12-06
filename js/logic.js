// 計算ロジック（燃費・放置日数・予定・アラート）。保存方法には依存しない。

export const SOON_KM = 300;     // 残り何km以下で「まもなく」
export const SOON_DAYS = 30;    // 残り何日以下で「まもなく」
export const EXPIRY_DAYS = 45;  // 自賠責・任意保険を何日前から知らせるか
export const INSPECTION_DAYS = 75; // 車検を何日前から知らせるか（2ヶ月前から受検できるので、予約・準備の分を見込む）

export function today() {
  const d = new Date();
  return ymd(d);
}

export function ymd(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseDate(s) {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export function daysBetween(a, b) {
  const da = parseDate(a), db = parseDate(b);
  if (!da || !db) return null;
  return Math.round((db - da) / 86400000);
}

export function addMonths(s, n) {
  const d = parseDate(s);
  if (!d || !n) return null;
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + Number(n));
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return ymd(d);
}

export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/[,，\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

// 全データを車両ごとに振り分ける
export function buildIndex(all) {
  const by = {};
  for (const v of all.vehicles) {
    by[v.id] = { vehicle: v, fuel: [], oil: [], maint: [], schedules: [], starts: [], actions: [] };
  }
  const push = (arr, key) => {
    for (const d of arr) if (by[d.vehicleId]) by[d.vehicleId][key].push(d);
  };
  push(all.fuelLogs, 'fuel');
  push(all.oilChanges, 'oil');
  push(all.maintenanceLogs, 'maint');
  push(all.schedules, 'schedules');
  push(all.startLogs, 'starts');
  push(all.actionLogs || [], 'actions');
  for (const id in by) {
    const g = by[id];
    const byDateOdo = (a, b) => (a.date || '').localeCompare(b.date || '') || ((num(a.odo) || 0) - (num(b.odo) || 0));
    g.fuel.sort(byDateOdo);
    g.oil.sort(byDateOdo);
    g.maint.sort(byDateOdo);
    g.starts.sort((a, b) => (a.at || '').localeCompare(b.at || ''));
    g.actions.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.at || '').localeCompare(b.at || ''));
  }
  return by;
}

// いちばん新しい（大きい）ODOと、その元になった記録（給油・整備・オイル交換・登録時）
export function latestOdo(g) {
  let best = null;
  const take = (arr, source) => {
    for (const r of arr) {
      const o = num(r.odo);
      if (o === null) continue;
      if (!best || o > best.odo || (o === best.odo && (r.date || '') > (best.date || ''))) best = { odo: o, date: r.date || null, source };
    }
  };
  take(g.fuel, '給油');
  take(g.maint, '整備');
  take(g.oil, 'オイル交換');
  const base = num(g.vehicle.odoAtRegister);
  if (base !== null && (!best || base > best.odo)) best = { odo: base, date: null, source: '登録時' };
  return best;
}

export function currentOdo(g) {
  const l = latestOdo(g);
  return l ? l.odo : null;
}

// 距離の補正係数（タイヤ外径を変えた車両用）。燃費の計算だけに使う。
export function distFactor(v) {
  const f = num(v && v.distanceFactor);
  return f && f >= 0.8 && f <= 1.3 ? f : 1;
}

// 車両の燃費（補正係数込み）
export function seriesFor(g) {
  return fuelSeries(g.fuel, distFactor(g.vehicle));
}

// 満タン法の燃費。満タンでない給油は次の満タンでまとめて計算する。
// factor：メーター読みの距離に掛ける補正係数（例：1.05）
export function fuelSeries(fuelLogs, factor = 1) {
  const logs = [...fuelLogs].sort((a, b) => (num(a.odo) || 0) - (num(b.odo) || 0) || (a.date || '').localeCompare(b.date || ''));
  const out = [];
  let lastFullOdo = null;
  let acc = 0;
  for (const l of logs) {
    const odo = num(l.odo), liters = num(l.liters);
    if (odo === null) continue;
    acc += liters || 0;
    if (l.full) {
      if (lastFullOdo !== null && odo > lastFullOdo && acc > 0) {
        const meterKm = odo - lastFullOdo;
        const km = meterKm * factor;
        out.push({ id: l.id, date: l.date, odo, meterKm, km, liters: acc, kmpl: km / acc });
      }
      lastFullOdo = odo;
      acc = 0;
    }
  }
  return out;
}

export function avgKmpl(series, n = 5) {
  const s = series.slice(-n);
  const km = s.reduce((a, x) => a + x.km, 0);
  const l = s.reduce((a, x) => a + x.liters, 0);
  return l > 0 ? km / l : null;
}

// 直近の燃費が、それ以前（最大5回）の平均より15%以上悪いか
export function fuelDrop(series) {
  if (series.length < 4) return null;
  const last = series[series.length - 1];
  const prevAvg = avgKmpl(series.slice(0, -1), 5);
  if (!prevAvg) return null;
  const ratio = last.kmpl / prevAvg;
  return ratio <= 0.85 ? { last: last.kmpl, prevAvg, pct: Math.round((1 - ratio) * 100) } : null;
}

// 給油を記録した日も「エンジンをかけた日」とみなす
export function lastStartDate(g) {
  let best = null;
  for (const s of g.starts) { const d = (s.date || s.at || '').slice(0, 10); if (d && (!best || d > best)) best = d; }
  for (const f of g.fuel) { if (f.date && (!best || f.date > best)) best = f.date; }
  return best;
}

export function idleDays(g, t = today()) {
  const d = lastStartDate(g);
  return d ? daysBetween(d, t) : null;
}

function level(remKm, remDays) {
  const vals = [];
  if (remKm !== null) vals.push(remKm < 0 ? 'overdue' : remKm <= SOON_KM ? 'soon' : 'later');
  if (remDays !== null) vals.push(remDays < 0 ? 'overdue' : remDays <= SOON_DAYS ? 'soon' : 'later');
  if (vals.includes('overdue')) return 'overdue';
  if (vals.includes('soon')) return 'soon';
  if (vals.length) return 'later';
  return 'none';
}

// エンジンオイルの次回（台帳の交換間隔と最後のオイル交換から計算）
export function oilStatus(g, t = today()) {
  const v = g.vehicle;
  const last = g.oil[g.oil.length - 1];
  if (!last) return { known: false, level: 'none' };
  const ik = num(v.oilIntervalKm), im = num(v.oilIntervalMonths);
  const nextOdo = ik && num(last.odo) !== null ? num(last.odo) + ik : null;
  const nextDate = im ? addMonths(last.date, im) : null;
  const basis = latestOdo(g);
  const cur = basis ? basis.odo : null;
  const remKm = nextOdo !== null && cur !== null ? nextOdo - cur : null;
  const remDays = nextDate ? daysBetween(t, nextDate) : null;
  return { known: true, last, nextOdo, nextDate, remKm, remDays, basis, level: level(remKm, remDays) };
}

// 整備予定1件の状況
export function scheduleStatus(s, g, t = today()) {
  let nextOdo = null, nextDate = null;
  if (s.kind === 'periodic') {
    if (num(s.intervalKm) && num(s.lastOdo) !== null) nextOdo = num(s.lastOdo) + num(s.intervalKm);
    if (num(s.intervalMonths) && s.lastDate) nextDate = addMonths(s.lastDate, num(s.intervalMonths));
  } else {
    nextOdo = num(s.dueOdo);
    nextDate = s.dueDate || null;
  }
  const cur = g ? currentOdo(g) : null;
  const remKm = nextOdo !== null && cur !== null ? nextOdo - cur : null;
  const remDays = nextDate ? daysBetween(t, nextDate) : null;
  return { nextOdo, nextDate, remKm, remDays, level: level(remKm, remDays) };
}

// 定期の操作（例：4WDに入れる）。台帳の actions：[{ id, name, cycleDays }]
export function vehicleActions(v) {
  return Array.isArray(v.actions) ? v.actions.filter((a) => a && a.id && a.name) : [];
}
export function actionStatus(g, action, t = today()) {
  const logs = g.actions.filter((l) => l.actionId === action.id);
  const last = logs.length ? logs[logs.length - 1].date : null;
  const days = last ? daysBetween(last, t) : null;
  const cycle = num(action.cycleDays);
  const due = cycle && days !== null && days >= cycle;
  return { last, days, cycle, due, count: logs.length };
}

export function expiries(v, t = today()) {
  const items = [
    ['車検', v.inspectionDate, INSPECTION_DAYS],
    ['自賠責', v.jibaisekiDate, EXPIRY_DAYS],
    ['任意保険', v.insuranceDate, EXPIRY_DAYS],
  ];
  return items.filter(([, d]) => d).map(([label, date, warnDays]) => {
    const rem = daysBetween(t, date);
    return { label, date, remDays: rem, level: rem < 0 ? 'overdue' : rem <= warnDays ? 'soon' : 'later' };
  });
}

// ホームの「要対応」一覧
export function alerts(index, t = today()) {
  const out = [];
  for (const id in index) {
    const g = index[id];
    const v = g.vehicle;
    if (v.status === 'retired') continue;
    const th = num(v.idleThresholdDays);
    const idle = idleDays(g, t);
    if (v.status !== 'restore' && th && idle !== null && idle >= th) {
      out.push({ vehicleId: id, name: v.name, text: 'エンジン未始動', value: `${idle}日（目安${th}日）`, level: 'overdue', sort: 0 });
    }
    const o = oilStatus(g, t);
    if (o.level === 'overdue' || o.level === 'soon') {
      out.push({ vehicleId: id, name: v.name, text: o.level === 'overdue' ? '要オイル交換' : 'オイル交換', value: o.level === 'overdue' ? overdueText(o.remKm, o.remDays) : remainText(o.remKm, o.remDays), level: o.level, sort: 1 });
    }
    for (const s of g.schedules) {
      if (s.done) continue;
      const st = scheduleStatus(s, g, t);
      if (st.level === 'overdue' || st.level === 'soon') {
        out.push({ vehicleId: id, name: v.name, text: s.title, value: remainText(st.remKm, st.remDays), level: st.level, sort: 2 });
      }
    }
    for (const e of expiries(v, t)) {
      if (e.level !== 'later') {
        out.push({ vehicleId: id, name: v.name, text: `${e.label}の期限`, value: e.remDays < 0 ? `${-e.remDays}日超過` : `あと${e.remDays}日`, level: e.level, sort: 3 });
      }
    }
    for (const a of vehicleActions(v)) {
      const st = actionStatus(g, a, t);
      if (v.status !== 'restore' && st.due) {
        out.push({ vehicleId: id, name: v.name, text: a.name, value: `${st.days}日（目安${st.cycle}日）`, level: 'overdue', sort: 0.5 });
      }
    }
    const drop = fuelDrop(seriesFor(g));
    if (drop) {
      out.push({ vehicleId: id, name: v.name, text: '燃費が低下', value: `平均より${drop.pct}%低い`, level: 'soon', sort: 4 });
    }
  }
  out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'overdue' ? -1 : 1) || a.sort - b.sort);
  return out;
}

export function overdueText(remKm, remDays) {
  const parts = [];
  if (remKm !== null && remKm < 0) parts.push(`${fmtInt(-remKm)}km超過`);
  if (remDays !== null && remDays < 0) parts.push(`${-remDays}日超過`);
  return parts.join('／');
}

export function remainText(remKm, remDays) {
  const parts = [];
  if (remKm !== null) parts.push(remKm < 0 ? `${fmtInt(-remKm)}km超過` : `あと${fmtInt(remKm)}km`);
  if (remDays !== null) parts.push(remDays < 0 ? `${-remDays}日超過` : `あと${remDays}日`);
  return parts.join('／') || '時期未定';
}

export function fmtInt(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  return Math.round(Number(n)).toLocaleString('ja-JP');
}
