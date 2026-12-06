import * as store from './store.js';
import * as L from './logic.js';

const APP_VERSION = '1.4.0';
const VISC = ['0W-20', '5W-30', '10W-40', '50', '60'];
const OIL_TYPES = ['全合成', '部分合成', '鉱物油'];
const STATUS = { active: '稼働中', stored: '保管中', restore: 'レストア中' };
// 車両カードの色（背景は薄く、文字は読みやすく）：[値, 名前, 背景, 枠線, 見本の色]
const COLORS = [
  ['white', '白', '#FFFFFF', '#E4E4E0', '#FFFFFF'],
  ['black', '黒', '#E9EAEC', '#C6C9CE', '#2B2D31'],
  ['silver', 'シルバー', '#F0F3F6', '#D2D8DF', '#A9B1BA'],
  ['red', '赤', '#FCEDEC', '#F0C6C2', '#C0392B'],
  ['gold', 'ゴールド', '#FAF4E1', '#E6D49E', '#C9A646'],
  ['blue', '青', '#ECF2FB', '#C8D8F0', '#2A62B0'],
  ['green', '緑', '#EDF6EF', '#C7E2CD', '#2E7D4F'],
];
function colorOf(v) { return COLORS.find((c) => c[0] === v.color) || COLORS[0]; }
function colorDot(v, size = 12) {
  const c = colorOf(v);
  return `<span aria-hidden="true" style="display:inline-block;flex:none;width:${size}px;height:${size}px;border-radius:50%;background:${c[4]};border:1px solid ${c[0] === 'white' ? '#B9B9B4' : c[4]}"></span>`;
}
const SCHEDULE_SUGGEST = ['ミッションオイル交換', 'デフオイル交換', 'トランスファーオイル交換', 'ブレーキフルード交換', 'クーラント交換', 'プラグ交換', 'バッテリー交換', 'タイヤ交換', 'チェーン清掃・給油', 'キャブのオーバーホール'];

const app = document.getElementById('app');
const tabbar = document.getElementById('tabbar');
let all = null;
let index = {};
let visited = 0;
const ui = { schedKind: 'all', schedVehicle: 'all', recVehicle: 'all', recType: 'all', vehicleTab: 'summary' };

// ---------- 共通 ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = app) => root.querySelector(sel);
const $$ = (sel, root = app) => Array.from(root.querySelectorAll(sel));
const fmt = L.fmtInt;
const fmt1 = (n) => (n === null || n === undefined || !Number.isFinite(Number(n)) ? '—' : Number(n).toFixed(1));
const WD = ['日', '月', '火', '水', '木', '金', '土'];
function md(s) { const d = L.parseDate(s); return d ? `${d.getMonth() + 1}月${d.getDate()}日` : ''; }
function ymdJa(s) { const d = L.parseDate(s); return d ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : '—'; }
function slash(s) { const d = L.parseDate(s); return d ? `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}` : ''; }

const ICON = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  fuel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 21h13"/><path d="M15 9h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/><path d="M7 7h5v4H7z"/></svg>',
  oil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',
  wrench: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/></svg>',
};

async function loadAll() {
  all = {};
  for (const c of store.COLLECTIONS) all[c] = await store.list(c);
  index = L.buildIndex(all);
}

function vehicles() {
  return [...all.vehicles].sort((a, b) => (L.num(a.order) ?? 999) - (L.num(b.order) ?? 999) || (a.createdAt || '').localeCompare(b.createdAt || ''));
}
function vname(id) { return index[id] ? index[id].vehicle.name : '（削除済み）'; }
function kindLabel(v) { return v.kind === 'bike' ? 'バイク' : '車'; }

function params() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, q] = h.split('?');
  const parts = path.split('/');
  const p = Object.fromEntries(new URLSearchParams(q || ''));
  return { page: parts[0] || '', id: parts[1] || null, q: p };
}

function goBack(fallback = '#/') {
  if (visited > 1 && history.length > 1) history.back();
  else location.hash = fallback;
}

let toastTimer = null;
function toast(msg, undo) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">取り消す</button>' : ''}`;
  el.hidden = false;
  if (undo) el.querySelector('button').onclick = async () => { el.hidden = true; await undo(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, undo ? 5000 : 2200);
}

function setChrome(tab) {
  document.body.classList.toggle('no-tab', !tab);
  $$('a', tabbar).forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  window.scrollTo(0, 0);
}

function bar(title, right = '') {
  return `<div class="bar"><button class="icon-btn" data-back aria-label="戻る">${ICON.back}</button><h1>${esc(title)}</h1><div style="min-width:44px;display:flex;justify-content:flex-end">${right}</div></div>`;
}
function bindBack(fallback) { const b = $('[data-back]'); if (b) b.onclick = () => goBack(fallback); }

// チップ・セグメント
function chips(name, opts, value, cls = '') {
  return `<div class="chips ${cls}" data-chips="${name}" data-value="${esc(value ?? '')}">${opts.map((o) => {
    const [val, label] = Array.isArray(o) ? o : [o, o];
    return `<button type="button" class="chip ${cls.includes('wrap') ? 'sq' : ''} ${String(val) === String(value) ? 'on' : ''}" data-val="${esc(val)}">${esc(label)}</button>`;
  }).join('')}</div>`;
}
function seg(name, opts, value, cls = '') {
  return `<div class="seg ${cls}" data-seg="${name}" data-value="${esc(value ?? '')}" role="group">${opts.map(([val, label]) =>
    `<button type="button" class="${String(val) === String(value) ? 'on' : ''}" data-val="${esc(val)}" aria-pressed="${String(val) === String(value)}">${esc(label)}</button>`).join('')}</div>`;
}
function bindPick(attr, name, cb) {
  const box = $(`[data-${attr}="${name}"]`);
  if (!box) return;
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-val]');
    if (!b) return;
    box.dataset.value = b.dataset.val;
    $$('[data-val]', box).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    if (cb) cb(b.dataset.val);
  });
}
const pickVal = (attr, name) => { const b = $(`[data-${attr}="${name}"]`); return b ? b.dataset.value : ''; };
function vehicleChips(selected) {
  return chips('vehicle', vehicles().map((v) => [v.id, v.name]), selected);
}
function defaultVehicle(q) {
  const vs = vehicles();
  if (q.v && index[q.v]) return q.v;
  const last = localStorage.getItem('lastVehicle');
  if (last && index[last]) return last;
  return vs[0] ? vs[0].id : '';
}
const val = (name) => { const el = app.querySelector(`[name="${name}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };

function field(label, name, value, opt = {}) {
  const { type = 'text', mode, unit, cls = '', help = '', placeholder = '', list } = opt;
  const input = `<input name="${name}" type="${type}" ${mode ? `inputmode="${mode}"` : ''} ${list ? `list="${list}"` : ''} value="${esc(value ?? '')}" placeholder="${esc(placeholder)}" class="${cls}" autocomplete="off">`;
  return `<label class="field"><span>${esc(label)}</span>${unit ? `<span class="unit-wrap">${input}<span class="unit">${esc(unit)}</span></span>` : input}${help ? `<span class="help" data-help="${name}">${help}</span>` : ''}</label>`;
}
function switchRow(label, name, checked) {
  return `<div class="switch-row"><span>${esc(label)}</span><label class="switch"><input type="checkbox" name="${name}" ${checked ? 'checked' : ''} aria-label="${esc(label)}"><span></span></label></div>`;
}
function noVehicles() {
  return `<div class="card empty">まだ車両が登録されていません。<br>まず台帳から車両を登録してください。</div>
  <div class="actions"><a class="btn" href="#/vehicle-edit/new" style="display:flex;align-items:center;justify-content:center">車両を登録する</a></div>`;
}

// 定期の操作（例：4WDに入れる）をワンタップで記録
async function addAction(vehicleId, actionId) {
  const v = index[vehicleId] && index[vehicleId].vehicle;
  const a = v && L.vehicleActions(v).find((x) => x.id === actionId);
  if (!a) return;
  const now = new Date();
  const doc = await store.put('actionLogs', { vehicleId, actionId, name: a.name, at: now.toISOString(), date: L.ymd(now) });
  await loadAll();
  render();
  toast(`${v.name} の「${a.name}」を記録しました`, async () => { await store.remove('actionLogs', doc.id); await loadAll(); render(); });
}
function bindActions() {
  $$('[data-action]').forEach((b) => { b.onclick = () => addAction(b.dataset.vid, b.dataset.action); });
}

async function addStart(vehicleId) {
  const now = new Date();
  const doc = await store.put('startLogs', { vehicleId, at: now.toISOString(), date: L.ymd(now) });
  localStorage.setItem('lastVehicle', vehicleId);
  await loadAll();
  render();
  toast(`${vname(vehicleId)} の始動を記録しました`, async () => { await store.remove('startLogs', doc.id); await loadAll(); render(); });
}

// オイル交換の表示（超過は赤で「要オイル交換」）
function oilLabel(o) {
  if (!o.known) return { text: '記録なし', cls: '' };
  if (o.level === 'overdue') return { text: '要オイル交換', cls: 'r' };
  if (o.remKm !== null) return { text: `あと${fmt(o.remKm)}km`, cls: o.level === 'soon' ? 'w' : '' };
  if (o.remDays !== null) return { text: `あと${o.remDays}日`, cls: o.level === 'soon' ? 'w' : '' };
  return { text: '間隔未設定', cls: '' };
}
// 車両カードの2行目：残り距離（km）を常に出す。出せないときは理由を出す
function oilKmLine(o, g) {
  const v = g.vehicle;
  if (!o.known) return 'オイル交換の記録がありません（車両の詳細から過去の交換を登録できます）';
  if (L.num(o.last.odo) === null) return '前回のオイル交換にODOが入っていないため、残り距離を計算できません';
  if (!L.num(v.oilIntervalKm)) return '台帳の「オイル交換の間隔（距離）」が未設定のため、残り距離を計算できません';
  const km = o.remKm < 0 ? `${fmt(-o.remKm)}km超過` : `あと${fmt(o.remKm)}km`;
  const days = o.remDays === null ? '' : o.remDays < 0 ? `・期間は${-o.remDays}日超過` : '';
  const b = o.basis;
  return `交換まで ${km}${days}（次回 ${fmt(o.nextOdo)}km − 最新 ${fmt(b.odo)}km${b.date ? `・${md(b.date)} ` : '・'}${b.source}）`;
}
function overText(o) {
  const parts = [];
  if (o.remKm !== null && o.remKm < 0) parts.push(`${fmt(-o.remKm)}km超過`);
  if (o.remDays !== null && o.remDays < 0) parts.push(`${-o.remDays}日超過`);
  return parts.join('／');
}
function basisText(b) {
  if (!b) return '';
  return `最新ODO ${fmt(b.odo)} km（${b.date ? md(b.date) + ' ' : ''}${b.source}）`;
}

// ---------- ホーム ----------
function pageHome() {
  setChrome('home');
  const t = new Date();
  const vs = vehicles();
  let html = `<div class="top"><div><div class="date">${t.getMonth() + 1}月${t.getDate()}日（${WD[t.getDay()]}）</div><h1>ガレージ</h1></div>
    <a class="icon-btn round" href="#/settings" aria-label="設定">${ICON.gear}</a></div>`;
  if (!vs.length) { app.innerHTML = html + noVehicles(); return; }
  const al = L.alerts(index);
  const backupNote = backupReminder();
  if (al.length) {
    html += `<section class="alert"><h2>要対応 ${al.length}件</h2>${al.map((a) =>
      `<a href="#/vehicle/${a.vehicleId}"><span class="${a.text === '要オイル交換' ? 'r' : ''}" style="${a.text === '要オイル交換' ? 'font-weight:700' : ''}">${esc(a.name)}　${esc(a.text)}</span><b class="num ${a.text === '要オイル交換' ? 'r' : ''}">${esc(a.value)}</b></a>`).join('')}</section>`;
  } else {
    html += `<div class="ok-box">対応が必要なものはありません。</div>`;
  }
  if (backupNote) html += `<a class="ok-box" href="#/settings" style="display:block;margin-top:8px">${backupNote}</a>`;
  html += `<div class="qa-row">
    <a class="qa primary" href="#/fuel">${ICON.fuel}給油</a>
    <a class="qa" href="#/oil">${ICON.oil}オイル交換</a>
    <a class="qa" href="#/maint">${ICON.wrench}整備記録</a></div>
    <div class="sec-title big"><span>車両（${vs.length}台）</span><span class="hint">「始動」でワンタップ記録</span></div>
    <div class="vlist">${vs.map(vehicleCard).join('')}</div>`;
  app.innerHTML = html;
  $$('[data-start]').forEach((b) => { b.onclick = () => addStart(b.dataset.start); });
  bindActions();
}

function vehicleCard(v) {
  const g = index[v.id];
  const idle = L.idleDays(g);
  const th = L.num(v.idleThresholdDays);
  const idleW = th && idle !== null && idle >= th && v.status !== 'restore';
  const o = L.oilStatus(g);
  const oilW = o.level === 'overdue' || o.level === 'soon';
  const avg = L.avgKmpl(L.seriesFor(g));
  const ol = oilLabel(o);
  const col = colorOf(v);
  const acts = L.vehicleActions(v).map((a) => ({ a, st: L.actionStatus(g, a) }));
  const actW = acts.some((x) => x.st.due) && v.status !== 'restore';
  const state = o.level === 'overdue' ? 'over' : idleW || oilW || actW ? 'warn' : '';
  return `<div class="vcard ${state}" style="background:${col[2]};${state ? '' : `border-color:${col[3]}`}">
    <a class="main" href="#/vehicle/${v.id}">
      <span class="name">${colorDot(v)}${esc(v.name)}<span class="badge">${kindLabel(v)}${v.status && v.status !== 'active' ? '・' + STATUS[v.status] : ''}</span></span>
      <span class="stats">
        <span>放置 <b class="num ${idleW ? 'w' : ''}">${idle === null ? '記録なし' : idle}</b>${idle === null ? '' : '日'}</span>
        <span>オイル <b class="num ${ol.cls}">${ol.text}</b></span>
        <span>燃費 <b class="num">${avg ? fmt1(avg) : '—'}</b>${L.distFactor(v) !== 1 ? '<span class="small">（補正）</span>' : ''}</span>
        ${acts.map(({ a, st }) => `<span>${esc(a.name)} <b class="num ${st.due && v.status !== 'restore' ? 'w' : ''}">${st.days === null ? '記録なし' : st.days === 0 ? '今日' : st.days + '日前'}</b></span>`).join('')}
      </span><span class="small num ${o.level === 'overdue' ? 'r' : 'muted'}">${esc(oilKmLine(o, g))}</span></a>
    <div class="btn-col">
      <button class="start-btn" data-start="${v.id}" aria-label="${esc(v.name)}のエンジン始動を記録">始動</button>
      ${acts.map(({ a }) => `<button class="start-btn act-btn" data-vid="${v.id}" data-action="${esc(a.id)}" aria-label="${esc(v.name)}の${esc(a.name)}を記録">${esc(a.name)}</button>`).join('')}
    </div></div>`;
}

function backupReminder() {
  const total = all.fuelLogs.length + all.oilChanges.length + all.maintenanceLogs.length;
  if (total < 3) return '';
  const last = localStorage.getItem('lastBackup');
  if (!last) return 'バックアップがまだありません。設定から書き出しておきましょう。';
  const d = L.daysBetween(last.slice(0, 10), L.today());
  return d >= 30 ? `最後のバックアップから${d}日たちました。設定から書き出しておきましょう。` : '';
}

// ---------- 給油 ----------
function pageFuel(id, q) {
  setChrome(null);
  if (!vehicles().length) { app.innerHTML = bar('給油を記録') + noVehicles(); bindBack(); return; }
  const rec = id ? all.fuelLogs.find((r) => r.id === id) : null;
  const vid = rec ? rec.vehicleId : defaultVehicle(q);
  const r = rec || { date: L.today(), full: true };
  app.innerHTML = `${bar(rec ? '給油を編集' : '給油を記録')}
    ${vehicleChips(vid)}
    <div class="form">
      ${field('ODO（総走行距離）', 'odo', r.odo, { mode: 'numeric', unit: 'km', cls: 'big num', help: ' ' })}
      <div class="row2">${field('給油量', 'liters', r.liters, { mode: 'decimal', unit: 'L', cls: 'mid num' })}${field('金額', 'amount', r.amount, { mode: 'numeric', unit: '円', cls: 'mid num' })}</div>
      ${switchRow('満タン', 'full', r.full)}
      ${field('日付', 'date', r.date, { type: 'date' })}
    </div>
    <div class="info"><div><div class="k">今回の燃費（満タン法）</div><div class="v num" id="kmpl">—</div></div><div class="r" id="kmplSide"></div></div>
    <div class="form">${field('メモ（任意）', 'memo', r.memo, { placeholder: 'スタンド名、気づいたことなど' })}</div>
    <div class="actions"><button class="btn" id="save">保存する</button>${rec ? '<button class="btn danger" id="del">この記録を削除</button>' : ''}</div>`;
  bindBack();
  const update = () => {
    const v = pickVal('chips', 'vehicle');
    const g = index[v];
    if (!g) return;
    const others = g.fuel.filter((x) => x.id !== (rec && rec.id));
    const odo = L.num(val('odo'));
    const prev = others.filter((x) => L.num(x.odo) !== null && (odo === null || L.num(x.odo) < odo)).sort((a, b) => L.num(a.odo) - L.num(b.odo)).pop();
    const help = $('[data-help="odo"]');
    const factor = L.distFactor(g.vehicle);
    const diff = prev && odo !== null ? odo - L.num(prev.odo) : null;
    help.textContent = prev ? `前回 ${fmt(prev.odo)} km${diff !== null ? `（+${fmt(diff)} km${factor !== 1 ? `／実距離 約${fmt(diff * factor)} km` : ''}）` : ''}` : '最初の給油記録です（燃費は次の満タンから計算）';
    const cand = { id: '__new', odo, liters: val('liters'), full: val('full'), date: val('date') };
    const series = L.fuelSeries(odo !== null ? [...others, cand] : others, factor);
    const hit = series.find((s) => s.id === '__new');
    const el = $('#kmpl');
    el.classList.toggle('s', !hit);
    el.textContent = hit ? `${fmt1(hit.kmpl)} km/L` : (val('full') ? '—' : '次の満タンで計算');
    const avg = L.avgKmpl(L.fuelSeries(others, factor));
    const liters = L.num(val('liters')), amount = L.num(val('amount'));
    $('#kmplSide').innerHTML = `${avg ? `<span>平均 ${fmt1(avg)} km/L</span>` : ''}${liters && amount ? `<span>単価 ${fmt(amount / liters)} 円/L</span>` : ''}${factor !== 1 ? `<span>距離×${factor} で計算</span>` : ''}`;
  };
  bindPick('chips', 'vehicle', update);
  $$('input').forEach((el) => { el.addEventListener('input', update); el.addEventListener('change', update); });
  update();
  $('#save').onclick = async () => {
    const vehicleId = pickVal('chips', 'vehicle');
    const odo = L.num(val('odo')), liters = L.num(val('liters'));
    if (!vehicleId) return alert('車両を選んでください');
    if (odo === null) return alert('ODOを入力してください');
    if (liters === null || liters <= 0) return alert('給油量を入力してください');
    const cur = L.currentOdo(index[vehicleId]);
    if (!rec && cur !== null && odo < cur && !confirm(`ODOが前回の記録（${fmt(cur)} km）より小さいです。このまま保存しますか？`)) return;
    await store.put('fuelLogs', { ...(rec || {}), vehicleId, odo, liters, amount: L.num(val('amount')), full: val('full'), date: val('date') || L.today(), memo: val('memo') });
    localStorage.setItem('lastVehicle', vehicleId);
    await loadAll();
    toast('給油を保存しました');
    goBack();
  };
  if (rec) $('#del').onclick = () => delRecord('fuelLogs', rec.id);
}

async function delRecord(col, id) {
  if (!confirm('この記録を削除します。元に戻せません。よろしいですか？')) return;
  await store.remove(col, id);
  await loadAll();
  toast('削除しました');
  goBack();
}

// ---------- オイル交換 ----------
function pageOil(id, q) {
  setChrome(null);
  if (!vehicles().length) { app.innerHTML = bar('オイル交換を記録') + noVehicles(); bindBack(); return; }
  const rec = id ? all.oilChanges.find((r) => r.id === id) : null;
  const vid = rec ? rec.vehicleId : defaultVehicle(q);
  const draw = (vehicleId) => {
    const v = index[vehicleId].vehicle;
    const r = rec || {
      date: L.today(), filter: true,
      viscosity: v.oilViscosity || '', type: v.oilType || '',
      qty: L.num(v.oilQtyWithFilter) ?? '',
    };
    const inList = VISC.includes(r.viscosity);
    const viscSel = r.viscosity ? (inList ? r.viscosity : 'その他') : '';
    app.innerHTML = `${bar(rec ? 'オイル交換を編集' : 'オイル交換を記録')}
      ${vehicleChips(vehicleId)}
      <div class="form">
        <div class="row2">${field('ODO', 'odo', r.odo, { mode: 'numeric', unit: 'km', cls: 'mid num' })}${field('日付', 'date', r.date, { type: 'date' })}</div>
        <div class="field"><span>粘度${v.oilViscosity ? `　<b style="color:var(--blue-ink);font-weight:500">指定：${esc(v.oilViscosity)}</b>` : ''}</span>
          ${chips('visc', [...VISC, 'その他'], viscSel, 'wrap')}
          <input name="viscOther" placeholder="粘度を入力（例：20W-50）" value="${esc(inList ? '' : r.viscosity)}" style="${viscSel === 'その他' ? '' : 'display:none'}"></div>
        <div class="field"><span>種類</span>${seg('type', OIL_TYPES.map((x) => [x, x]), r.type)}</div>
        <div class="row2">${field('数量', 'qty', r.qty, { mode: 'decimal', unit: 'L', cls: 'mid num' })}
          <div class="switch-row" style="border-top:none"><span style="font-size:14px">フィルター<br>交換</span><label class="switch"><input type="checkbox" name="filter" ${r.filter ? 'checked' : ''} aria-label="フィルター交換"><span></span></label></div></div>
      </div>
      ${!rec && index[vehicleId].oil.length ? (() => { const p = index[vehicleId].oil[index[vehicleId].oil.length - 1]; return `<a class="small" href="#/oil/${p.id}" style="display:block;margin:8px 20px 0;color:var(--blue)">前回：${esc(slash(p.date))}・${fmt(p.odo)} km・${esc(p.viscosity || '')}（修正する ›）</a>`; })() : ''}
      ${v.oilQtyWithFilter || v.oilQtyWithoutFilter ? `<div class="small muted" style="margin:6px 20px 0">指定量：フィルター交換あり ${esc(v.oilQtyWithFilter || '—')} L ／ なし ${esc(v.oilQtyWithoutFilter || '—')} L（台帳より）</div>` : ''}
      <div class="info" style="display:block"><div class="k">次回の予定（自動で計算）</div><div class="v s" id="next">—</div><div class="k" id="nextSub"></div></div>
      <div class="form">${field('メモ（銘柄など・任意）', 'memo', r.memo, { placeholder: '例：銘柄、抜いたオイルの状態' })}</div>
      <div class="actions"><button class="btn" id="save">保存する</button>${rec ? '<button class="btn danger" id="del">この記録を削除</button>' : ''}</div>`;
    bindBack();
    let qtyTouched = !!rec;
    $('[name="qty"]').addEventListener('input', () => { qtyTouched = true; });
    $('[name="filter"]').addEventListener('change', () => {
      if (qtyTouched) return;
      const q2 = val('filter') ? v.oilQtyWithFilter : v.oilQtyWithoutFilter;
      if (q2) $('[name="qty"]').value = q2;
    });
    bindPick('chips', 'visc', (x) => { $('[name="viscOther"]').style.display = x === 'その他' ? '' : 'none'; });
    bindPick('seg', 'type');
    bindPick('chips', 'vehicle', (nv) => { if (!rec) draw(nv); });
    const upd = () => {
      const ik = L.num(v.oilIntervalKm), im = L.num(v.oilIntervalMonths);
      const odo = L.num(val('odo'));
      const parts = [];
      if (ik && odo !== null) parts.push(`${fmt(odo + ik)} km`);
      if (im && val('date')) parts.push(ymdJa(L.addMonths(val('date'), im)));
      $('#next').textContent = parts.length ? parts.join(' または ') : (ik || im ? 'ODOを入力すると表示します' : '台帳で交換間隔を設定すると表示します');
      $('#nextSub').textContent = ik || im ? `${ik ? fmt(ik) + ' kmごと' : ''}${ik && im ? '／' : ''}${im ? im + 'ヶ月ごと' : ''}${ik && im ? ' の早い方' : ''}` : '';
    };
    $('[name="odo"]').addEventListener('input', upd);
    $('[name="date"]').addEventListener('change', upd);
    upd();
    $('#save').onclick = async () => {
      const odo = L.num(val('odo'));
      if (odo === null) return alert('ODOを入力してください');
      const vs = pickVal('chips', 'visc');
      const viscosity = vs === 'その他' ? val('viscOther') : vs;
      await store.put('oilChanges', { ...(rec || {}), vehicleId, odo, date: val('date') || L.today(), viscosity, type: pickVal('seg', 'type'), qty: L.num(val('qty')), filter: val('filter'), memo: val('memo') });
      localStorage.setItem('lastVehicle', vehicleId);
      await loadAll();
      toast('オイル交換を保存しました');
      goBack();
    };
    if (rec) $('#del').onclick = () => delRecord('oilChanges', rec.id);
  };
  draw(vid);
}

// ---------- 整備記録（予定の「済み」からも開く） ----------
function pageMaint(id, q) {
  setChrome(null);
  if (!vehicles().length) { app.innerHTML = bar('整備記録') + noVehicles(); bindBack(); return; }
  const rec = id ? all.maintenanceLogs.find((r) => r.id === id) : null;
  const sched = q.sid ? all.schedules.find((s) => s.id === q.sid) : null;
  const vid = rec ? rec.vehicleId : sched ? sched.vehicleId : defaultVehicle(q);
  const r = rec || { date: L.today(), title: sched ? sched.title : '' };
  app.innerHTML = `${bar(rec ? '整備記録を編集' : sched ? '予定を完了にする' : '整備記録')}
    ${sched ? `<div class="small muted" style="margin:0 20px 6px">「${esc(sched.title)}」を実施した内容を記録します。</div>` : ''}
    ${vehicleChips(vid)}
    <div class="form">
      ${field('作業内容', 'title', r.title, { placeholder: '例：キャブ清掃、プラグ交換', list: 'suggest' })}
      <div class="row2">${field('ODO', 'odo', r.odo, { mode: 'numeric', unit: 'km', cls: 'mid num' })}${field('日付', 'date', r.date, { type: 'date' })}</div>
      <label class="field"><span>部品（品番・メーカー・価格など）</span><textarea name="parts" placeholder="例：NGK BPR6ES ×1 ¥450">${esc(r.parts)}</textarea></label>
      ${field('費用（合計）', 'cost', r.cost, { mode: 'numeric', unit: '円', cls: 'num' })}
      <label class="field"><span>作業メモ（トルク、気づいたことなど）</span><textarea name="memo">${esc(r.memo)}</textarea></label>
    </div>
    <datalist id="suggest">${SCHEDULE_SUGGEST.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <div class="actions"><button class="btn" id="save">保存する</button>${rec ? '<button class="btn danger" id="del">この記録を削除</button>' : ''}</div>`;
  bindBack();
  bindPick('chips', 'vehicle');
  $('#save').onclick = async () => {
    const vehicleId = pickVal('chips', 'vehicle');
    const title = val('title');
    if (!title) return alert('作業内容を入力してください');
    const date = val('date') || L.today();
    const odo = L.num(val('odo'));
    const saved = await store.put('maintenanceLogs', { ...(rec || {}), vehicleId, title, odo, date, parts: val('parts'), cost: L.num(val('cost')), memo: val('memo'), scheduleId: rec ? rec.scheduleId : (sched ? sched.id : null) });
    if (sched) {
      if (sched.kind === 'periodic') await store.put('schedules', { ...sched, lastDate: date, lastOdo: odo ?? sched.lastOdo });
      else await store.put('schedules', { ...sched, done: true, doneAt: date, doneRecordId: saved.id });
    }
    localStorage.setItem('lastVehicle', vehicleId);
    await loadAll();
    toast(sched ? (sched.kind === 'periodic' ? '記録して次回の予定を更新しました' : '記録して予定を完了にしました') : '整備記録を保存しました');
    goBack();
  };
  if (rec) $('#del').onclick = () => delRecord('maintenanceLogs', rec.id);
}

// ---------- 整備予定 ----------
function scheduleItems(vehicleFilter = 'all', kindFilter = 'all') {
  const items = [];
  for (const v of vehicles()) {
    if (vehicleFilter !== 'all' && v.id !== vehicleFilter) continue;
    const g = index[v.id];
    if (kindFilter !== 'irregular' && (L.num(v.oilIntervalKm) || L.num(v.oilIntervalMonths))) {
      const o = L.oilStatus(g);
      items.push({ oil: true, v, title: 'エンジンオイル交換', kind: 'periodic', st: o.known ? o : { level: 'none', remKm: null, remDays: null, nextOdo: null, nextDate: null }, note: o.known ? '' : 'オイル交換の記録がありません' });
    }
    for (const s of g.schedules) {
      if (s.done) continue;
      const k = s.kind === 'periodic' ? 'periodic' : 'irregular';
      if (kindFilter !== 'all' && kindFilter !== k) continue;
      items.push({ s, v, title: s.title, kind: k, st: L.scheduleStatus(s, g) });
    }
  }
  const rank = { overdue: 0, soon: 1, later: 2, none: 3 };
  const score = (it) => Math.min(it.st.remDays ?? 1e9, it.st.remKm !== null ? it.st.remKm / 30 : 1e9);
  items.sort((a, b) => rank[a.st.level] - rank[b.st.level] || score(a) - score(b));
  return items;
}

function schedRow(it) {
  const st = it.st;
  const warn = st.level === 'overdue' || st.level === 'soon';
  const red = st.level === 'overdue';
  const detail = [];
  if (st.nextDate) detail.push(ymdJa(st.nextDate));
  if (st.nextOdo !== null && st.nextOdo !== undefined) detail.push(`${fmt(st.nextOdo)} km`);
  let due = it.note || (st.level === 'none' ? (it.kind === 'periodic' ? '前回の実施日・ODOを入れると計算します' : '時期未定') : `${L.remainText(st.remKm, st.remDays)}${detail.length ? `（${detail.join('・')}）` : ''}`);
  const editHref = it.oil ? `#/vehicle-edit/${it.v.id}` : `#/schedule-edit/${it.s.id}`;
  const doneHref = it.oil ? `#/oil?v=${it.v.id}` : `#/maint?v=${it.v.id}&sid=${it.s.id}`;
  return `<div class="item"><a class="body" href="${editHref}">
      <span class="tags"><span class="badge">${esc(it.v.name)}</span><span class="badge ${it.kind === 'periodic' ? 'reg' : 'irr'}">${it.kind === 'periodic' ? '定期' : '不定期'}</span></span>
      <span class="t ${red && it.oil ? 'r' : ''}" style="${red && it.oil ? 'font-weight:700' : ''}">${esc(red && it.oil ? '要オイル交換' : it.title)}</span><span class="d ${red ? 'r' : warn ? 'w' : ''}">${esc(due)}</span></a>
    <a class="done-btn" href="${doneHref}" style="display:flex;align-items:center;justify-content:center">済み</a></div>`;
}

function pageSchedule() {
  setChrome('schedule');
  const vs = vehicles();
  let html = `<div class="top"><h1>整備予定</h1><a class="fab-add" href="#/schedule-edit/new" style="display:flex;align-items:center">＋ 予定を追加</a></div>`;
  if (!vs.length) { app.innerHTML = html + noVehicles(); return; }
  html += `${seg('kind', [['all', 'すべて'], ['periodic', '定期'], ['irregular', '不定期']], ui.schedKind, 'mx')}
    <div style="margin-top:8px">${chips('sv', [['all', 'すべての車両'], ...vs.map((v) => [v.id, v.name])], ui.schedVehicle)}</div>`;
  const items = scheduleItems(ui.schedVehicle, ui.schedKind);
  const groups = [
    ['期限切れ・まもなく', items.filter((i) => i.st.level === 'overdue' || i.st.level === 'soon'), 'var(--warn-ink)'],
    ['今後', items.filter((i) => i.st.level === 'later'), ''],
    ['時期未定', items.filter((i) => i.st.level === 'none'), ''],
  ];
  if (!items.length) html += `<div class="card empty">予定はありません。<br>「＋ 予定を追加」から、定期の整備（ミッションオイルなど）や、旧車の不定期の整備を登録できます。</div>`;
  for (const [title, list, color] of groups) {
    if (!list.length) continue;
    html += `<div class="sec-title" style="${color ? `color:${color}` : ''}">${title}（${list.length}）</div><div class="list">${list.map(schedRow).join('')}</div>`;
  }
  html += `<div class="small muted" style="margin:16px 20px 0;line-height:1.6">エンジンオイル交換は、台帳の「オイル交換の間隔」と最後のオイル交換記録から自動で表示します。</div>`;
  app.innerHTML = html;
  bindPick('seg', 'kind', (x) => { ui.schedKind = x; pageSchedule(); });
  bindPick('chips', 'sv', (x) => { ui.schedVehicle = x; pageSchedule(); });
}

function pageScheduleEdit(id, q) {
  setChrome(null);
  if (!vehicles().length) { app.innerHTML = bar('予定を追加') + noVehicles(); bindBack(); return; }
  const rec = id && id !== 'new' ? all.schedules.find((s) => s.id === id) : null;
  const vid = rec ? rec.vehicleId : defaultVehicle(q);
  const r = rec || { kind: 'periodic' };
  app.innerHTML = `${bar(rec ? '予定を編集' : '予定を追加')}
    ${vehicleChips(vid)}
    <div style="margin-top:12px">${seg('kind', [['periodic', '定期（距離・期間ごと）'], ['irregular', '不定期']], r.kind === 'periodic' ? 'periodic' : 'irregular', 'mx')}</div>
    <div class="form">
      ${field('作業内容', 'title', r.title, { placeholder: '例：ミッションオイル交換', list: 'suggest' })}
      <div data-only="periodic">
        <div class="row2">${field('間隔（距離）', 'intervalKm', r.intervalKm, { mode: 'numeric', unit: 'km', cls: 'num', placeholder: '例：20000' })}${field('間隔（期間）', 'intervalMonths', r.intervalMonths, { mode: 'numeric', unit: 'ヶ月', cls: 'num', placeholder: '例：24' })}</div>
        <div class="row2">${field('前回の実施日', 'lastDate', r.lastDate, { type: 'date' })}${field('前回のODO', 'lastOdo', r.lastOdo, { mode: 'numeric', unit: 'km', cls: 'num' })}</div>
      </div>
      <div data-only="irregular">
        <div class="row2">${field('いつまでに（任意）', 'dueDate', r.dueDate, { type: 'date' })}${field('何kmまでに（任意）', 'dueOdo', r.dueOdo, { mode: 'numeric', unit: 'km', cls: 'num' })}</div>
      </div>
      <label class="field"><span>メモ（部品の手配状況など）</span><textarea name="memo">${esc(r.memo)}</textarea></label>
    </div>
    <datalist id="suggest">${SCHEDULE_SUGGEST.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
    <div class="small muted" style="margin:8px 20px 0;line-height:1.6" data-only="periodic">距離と期間は、どちらか片方だけでも設定できます。両方入れると早い方で知らせます。</div>
    <div class="small muted" style="margin:8px 20px 0;line-height:1.6" data-only="irregular">期限を入れなければ「時期未定」として一覧に残ります。</div>
    <div class="actions"><button class="btn" id="save">保存する</button>${rec ? '<button class="btn danger" id="del">この予定を削除</button>' : ''}</div>`;
  bindBack('#/schedule');
  bindPick('chips', 'vehicle');
  const showKind = (k) => $$('[data-only]').forEach((el) => { el.style.display = el.dataset.only === k ? '' : 'none'; });
  bindPick('seg', 'kind', showKind);
  showKind(pickVal('seg', 'kind'));
  $('#save').onclick = async () => {
    const title = val('title');
    if (!title) return alert('作業内容を入力してください');
    const kind = pickVal('seg', 'kind');
    const doc = { ...(rec || {}), vehicleId: pickVal('chips', 'vehicle'), title, kind, memo: val('memo'), done: rec ? !!rec.done : false };
    if (kind === 'periodic') {
      Object.assign(doc, { intervalKm: L.num(val('intervalKm')), intervalMonths: L.num(val('intervalMonths')), lastDate: val('lastDate') || null, lastOdo: L.num(val('lastOdo')) });
      if (!doc.intervalKm && !doc.intervalMonths) return alert('間隔（距離か期間）を入力してください');
    } else {
      Object.assign(doc, { dueDate: val('dueDate') || null, dueOdo: L.num(val('dueOdo')) });
    }
    await store.put('schedules', doc);
    await loadAll();
    toast('予定を保存しました');
    goBack('#/schedule');
  };
  if (rec) $('#del').onclick = async () => {
    if (!confirm('この予定を削除します。よろしいですか？')) return;
    await store.remove('schedules', rec.id); await loadAll(); toast('削除しました'); goBack('#/schedule');
  };
}

// ---------- 記録一覧 ----------
function recordRows(vehicleFilter, typeFilter, limit = 300) {
  const rows = [];
  const kmplById = {};
  for (const id in index) for (const s of L.seriesFor(index[id])) kmplById[s.id] = s.kmpl;
  const ok = (r) => vehicleFilter === 'all' || r.vehicleId === vehicleFilter;
  if (typeFilter === 'all' || typeFilter === 'fuel') for (const r of all.fuelLogs.filter(ok)) rows.push({ sort: r.date + 'b', r, type: 'fuel' });
  if (typeFilter === 'all' || typeFilter === 'oil') for (const r of all.oilChanges.filter(ok)) rows.push({ sort: r.date + 'c', r, type: 'oil' });
  if (typeFilter === 'all' || typeFilter === 'maint') for (const r of all.maintenanceLogs.filter(ok)) rows.push({ sort: r.date + 'd', r, type: 'maint' });
  if (typeFilter === 'all' || typeFilter === 'start') for (const r of all.startLogs.filter(ok)) rows.push({ sort: (r.date || '') + 'a' + (r.at || ''), r, type: 'start' });
  if (typeFilter === 'all' || typeFilter === 'action') for (const r of (all.actionLogs || []).filter(ok)) rows.push({ sort: (r.date || '') + 'a' + (r.at || ''), r, type: 'action' });
  rows.sort((a, b) => b.sort.localeCompare(a.sort));
  return rows.slice(0, limit).map(({ r, type }) => {
    const odo = L.num(r.odo) !== null ? `ODO ${fmt(r.odo)} km` : '';
    const meta = (arr) => arr.filter(Boolean).join('・');
    if (type === 'fuel') {
      const k = kmplById[r.id];
      return item(`#/fuel/${r.id}`, r.vehicleId, '給油', '', `${fmt1(r.liters)} L${r.amount ? `／${fmt(r.amount)} 円` : ''}${r.full ? '' : '（満タンでない）'}`, meta([slash(r.date), odo]), k ? `${fmt1(k)}<span class="small"> km/L</span>` : '');
    }
    if (type === 'oil') return item(`#/oil/${r.id}`, r.vehicleId, 'オイル', '', `${r.viscosity || '粘度未入力'} ${r.type || ''} ${r.qty ? fmt1(r.qty) + ' L' : ''}`, meta([slash(r.date), odo, r.filter ? 'フィルター交換' : '']), '');
    if (type === 'maint') return item(`#/maint/${r.id}`, r.vehicleId, '整備', '', r.title, meta([slash(r.date), odo, r.cost ? `${fmt(r.cost)} 円` : '']), '');
    const t = r.at ? new Date(r.at) : null;
    if (type === 'action') {
      const v = index[r.vehicleId] && index[r.vehicleId].vehicle;
      const a = v && L.vehicleActions(v).find((x) => x.id === r.actionId);
      const nm = a ? a.name : (r.name || '操作');
      return item('', r.vehicleId, '操作', '', r.manual ? `${nm}（手入力）` : nm, meta([slash(r.date), t ? `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}` : '']), '', 'act:' + r.id);
    }
    return item('', r.vehicleId, '始動', '', r.manual ? 'エンジン始動（手入力）' : 'エンジン始動', meta([slash(r.date), t ? `${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}` : '']), '', r.id);
  });
}
function item(href, vehicleId, typeLabel, cls, title, detail, right, startId) {
  const inner = `<span class="body"><span class="tags"><span class="badge">${esc(vname(vehicleId))}</span><span class="badge reg">${typeLabel}</span></span>
    <span class="t">${esc(title)}</span><span class="d">${esc(detail)}</span></span>${right ? `<span class="right num">${right}</span>` : ''}`;
  return href ? `<a class="item" href="${href}">${inner}</a>` : `<button class="item" data-del-start="${startId}" style="width:100%;border:none;background:none;text-align:left;padding:11px 0">${inner}</button>`;
}
function bindStartDelete() {
  $$('[data-del-start]').forEach((b) => { b.onclick = async () => {
    const isAct = b.dataset.delStart.startsWith('act:');
    if (!confirm(isAct ? 'この操作の記録を削除しますか？' : 'この始動記録を削除しますか？')) return;
    if (isAct) await store.remove('actionLogs', b.dataset.delStart.slice(4));
    else await store.remove('startLogs', b.dataset.delStart);
    await loadAll(); render();
  }; });
}

function pageRecords() {
  setChrome('records');
  const vs = vehicles();
  let html = `<div class="top"><h1>記録</h1></div>`;
  if (!vs.length) { app.innerHTML = html + noVehicles(); return; }
  html += `${seg('rt', [['all', 'すべて'], ['fuel', '給油'], ['oil', 'オイル'], ['maint', '整備'], ['start', '始動'], ['action', '操作']], ui.recType, 'mx')}
    <div style="margin:8px 0 12px">${chips('rv', [['all', 'すべての車両'], ...vs.map((v) => [v.id, v.name])], ui.recVehicle)}</div>`;
  const rows = recordRows(ui.recVehicle, ui.recType);
  html += rows.length ? `<div class="list">${rows.join('')}</div><div class="small muted" style="margin:10px 20px 0">記録をタップすると編集・削除できます。</div>` : `<div class="card empty">記録はまだありません。</div>`;
  app.innerHTML = html;
  bindPick('seg', 'rt', (x) => { ui.recType = x; pageRecords(); });
  bindPick('chips', 'rv', (x) => { ui.recVehicle = x; pageRecords(); });
  bindStartDelete();
}

// ---------- 台帳（車両一覧） ----------
function pageVehicles() {
  setChrome('vehicles');
  const vs = vehicles();
  let html = `<div class="top"><h1>台帳</h1><a class="fab-add" href="#/vehicle-edit/new" style="display:flex;align-items:center">＋ 車両を追加</a></div>`;
  if (!vs.length) { app.innerHTML = html + `<div class="card empty">車両を登録すると、ここに一覧が表示されます。</div>`; return; }
  html += `<div class="list">${vs.map((v) => `<a class="item" href="#/vehicle/${v.id}"><span class="body">
      <span class="t" style="font-weight:700;display:flex;align-items:center;gap:8px">${colorDot(v)}${esc(v.name)}</span>
      <span class="d">${esc([kindLabel(v), v.model, v.year, STATUS[v.status || 'active']].filter(Boolean).join('・'))}</span></span>
      <span class="right muted">›</span></a>`).join('')}</div>`;
  app.innerHTML = html;
}

// ---------- 車両の詳細 ----------
function pageVehicle(id) {
  setChrome('vehicles');
  const g = index[id];
  if (!g) { location.hash = '#/vehicles'; return; }
  const v = g.vehicle;
  const tab = ui.vehicleTab;
  let html = `${bar('', `<a class="link-btn" href="#/vehicle-edit/${v.id}" style="display:flex;align-items:center">編集</a>`)}
    <div class="hero"><h1 style="display:flex;align-items:center;gap:10px">${colorDot(v, 16)}${esc(v.name)}</h1><div class="sub">${esc([kindLabel(v), v.model, v.year, v.plate, STATUS[v.status || 'active']].filter(Boolean).join('　'))}</div></div>
    ${seg('vt', [['summary', '概要'], ['records', '記録'], ['ledger', '台帳']], tab, 'mx')}`;
  if (tab === 'summary') html += vehicleSummary(g);
  else if (tab === 'records') {
    const rows = recordRows(v.id, 'all', 100);
    html += `<div style="height:12px"></div>${rows.length ? `<div class="list">${rows.join('')}</div>` : '<div class="card empty">記録はまだありません。</div>'}`;
  } else html += vehicleLedger(v);
  app.innerHTML = html;
  bindBack('#/vehicles');
  bindPick('seg', 'vt', (x) => { ui.vehicleTab = x; pageVehicle(id); });
  $$('[data-all-oil]').forEach((b) => { b.onclick = () => { ui.recType = 'oil'; ui.recVehicle = b.dataset.allOil; location.hash = '#/records'; }; });
  $$('a[href="#oil-history"]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); const t = $('#oil-history'); if (t) t.scrollIntoView({ behavior: 'smooth' }); }; });
  $$('[data-start]').forEach((b) => { b.onclick = () => addStart(b.dataset.start); });
  bindActions();
  bindStartDelete();
}

function vehicleSummary(g) {
  const v = g.vehicle;
  const idle = L.idleDays(g);
  const th = L.num(v.idleThresholdDays);
  const idleW = th && idle !== null && idle >= th && v.status !== 'restore';
  const o = L.oilStatus(g);
  const series = L.seriesFor(g);
  const avg = L.avgKmpl(series);
  const lastS = series[series.length - 1];
  const cur = L.currentOdo(g);
  const basisInfo = L.latestOdo(g);
  const drop = L.fuelDrop(series);
  let oilV = '記録なし', oilS = '';
  if (o.known) {
    if (o.level === 'overdue') { oilV = '要オイル交換'; oilS = overText(o); }
    else {
      oilV = o.remKm !== null ? `あと${fmt(o.remKm)}<small>km</small>` : (o.remDays !== null ? `あと${o.remDays}<small>日</small>` : '間隔未設定');
      oilS = o.nextDate ? `または ${ymdJa(o.nextDate)}まで` : '';
    }
  }
  let html = `<div class="grid2">
    <div class="stat ${idleW ? 'w' : ''}"><span class="k">エンジン未始動</span><span class="v num">${idle === null ? '—' : idle}<small>日</small></span><span class="s">${th ? `目安 ${th}日` : '目安未設定'}${L.lastStartDate(g) ? `／最終 ${md(L.lastStartDate(g))}` : ''}</span></div>
    <a class="stat ${o.level === 'overdue' ? 'r' : o.level === 'soon' ? 'w' : ''}" href="#oil-history"><span class="k">次のオイル交換</span><span class="v num" ${o.level === 'overdue' ? 'style="font-size:19px"' : ''}>${oilV}</span><span class="s">${esc(oilS)}</span></a>
    <div class="stat"><span class="k">平均燃費（直近5回）${L.distFactor(v) !== 1 ? `・距離×${L.distFactor(v)}` : ''}</span><span class="v num">${avg ? fmt1(avg) : '—'}<small> km/L</small></span><span class="s">${lastS ? `前回 ${fmt1(lastS.kmpl)} km/L` : '満タン給油2回で計算'}</span></div>
    <div class="stat"><span class="k">ODO（最新）</span><span class="v num">${cur === null ? '—' : fmt(cur)}<small> km</small></span><span class="s">${basisInfo ? `${basisInfo.date ? md(basisInfo.date) + ' ' : ''}${basisInfo.source}の記録` : ''}</span></div></div>
    ${o.known ? `<div class="small muted" style="margin:8px 20px 0;line-height:1.6">オイル交換までの残りは、前回の交換（${slash(o.last.date)}・${fmt(o.last.odo)} km）＋交換間隔から、最新ODO（給油・整備・オイル交換の記録のうち最大）を差し引いて計算しています。</div>` : ''}`;
  if (series.length) {
    const last = series.slice(-10);
    const max = Math.max(...last.map((s) => s.kmpl)), min = Math.min(...last.map((s) => s.kmpl));
    const base = Math.max(0, min - (max - min) * 0.6 - 0.5);
    const avgAll = L.avgKmpl(series, 10) || 0;
    html += `<div class="card pad"><div style="display:flex;justify-content:space-between;align-items:baseline"><h2 style="font-size:15px">燃費の推移</h2><span class="small muted">km/L・満タン給油ごと</span></div>
      <div class="chart">${last.map((s) => `<div class="c"><span class="num">${fmt1(s.kmpl)}</span><i class="${s.kmpl < avgAll * 0.85 ? 'w' : ''}" style="height:${Math.max(4, Math.round(((s.kmpl - base) / (max - base || 1)) * 80))}px"></i></div>`).join('')}</div>
      ${drop ? `<div class="small" style="color:var(--warn-ink);margin-top:8px">直近の燃費が、それまでの平均より${drop.pct}%低下しています。</div>` : ''}</div>`;
  }
  const oils = [...g.oil].reverse();
  html += `<div class="sec-title" id="oil-history"><span>オイル交換の履歴</span><span class="hint">タップで修正・削除</span></div>`;
  html += oils.length ? `<div class="list">${oils.slice(0, 5).map((r) => `<a class="item" href="#/oil/${r.id}"><span class="body">
      <span class="t num">${esc(slash(r.date))}　${fmt(r.odo)} km</span>
      <span class="d">${esc([r.viscosity, r.type, r.qty ? fmt1(r.qty) + ' L' : '', r.filter ? 'フィルター交換' : ''].filter(Boolean).join('・') || '内容未入力')}</span></span>
      <span class="right muted">修正 ›</span></a>`).join('')}</div>
      ${oils.length > 5 ? `<button class="link-btn" data-all-oil="${v.id}" style="margin:2px 12px 0">すべてのオイル交換を見る（${oils.length}件）</button>` : ''}`
    : `<div class="card empty" style="margin-top:0">オイル交換の記録はまだありません。<br>過去の交換も、日付とODOを入れて登録できます。</div>`;
  html += `<div class="actions" style="margin-top:8px"><a class="btn sub" href="#/oil?v=${v.id}" style="display:flex;align-items:center;justify-content:center">オイル交換を追加（過去の分も可）</a></div>`;
  const acts = L.vehicleActions(v);
  if (acts.length) {
    html += `<div class="grid2">${acts.map((a) => { const st = L.actionStatus(g, a); const w = st.due && v.status !== 'restore';
      return `<div class="stat ${w ? 'w' : ''}"><span class="k">${esc(a.name)}</span><span class="v num">${st.days === null ? '記録なし' : st.days === 0 ? '今日' : st.days + '<small>日前</small>'}</span><span class="s">${st.cycle ? `目安 ${st.cycle}日ごと` : '目安未設定'}${st.last ? `／最終 ${md(st.last)}` : ''}</span>
        <button class="btn blue" style="height:40px;margin-top:8px;font-size:14px" data-vid="${v.id}" data-action="${esc(a.id)}">${esc(a.name)}を記録</button></div>`; }).join('')}</div>`;
  }
  const ex = L.expiries(v);
  if (ex.length) html += `<div class="card" style="padding:0 14px">${ex.map((e) => `<div class="kv ${e.level !== 'later' ? 'w' : ''}"><span class="k">${e.label}</span><span class="v">${ymdJa(e.date)}${e.level !== 'later' ? `（${e.remDays < 0 ? -e.remDays + '日超過' : 'あと' + e.remDays + '日'}）` : ''}</span></div>`).join('')}</div>`;
  const items = scheduleItems(v.id, 'all').slice(0, 5);
  if (items.length) html += `<div class="sec-title">整備予定</div><div class="list">${items.map(schedRow).join('')}</div>`;
  html += `<div class="grid2" style="margin-top:16px">
      <button class="btn blue" data-start="${v.id}">始動を記録</button>
      <a class="btn sub" href="#/schedule-edit/new?v=${v.id}" style="display:flex;align-items:center;justify-content:center">予定を追加</a>
      <a class="btn sub" href="#/fuel?v=${v.id}" style="display:flex;align-items:center;justify-content:center">給油</a>
      <a class="btn sub" href="#/oil?v=${v.id}" style="display:flex;align-items:center;justify-content:center">オイル交換</a></div>
    <div class="actions" style="margin-top:10px"><a class="btn sub" href="#/maint?v=${v.id}" style="display:flex;align-items:center;justify-content:center">整備記録を追加</a></div>`;
  return html;
}

function ledgerSections(v) {
  const car = v.kind !== 'bike';
  const oil = [
    ['指定エンジンオイル', [v.oilViscosity, v.oilType].filter(Boolean).join('・')],
    ['オイル量', v.oilQtyWithFilter || v.oilQtyWithoutFilter ? `交換あり ${v.oilQtyWithFilter || '—'}L／なし ${v.oilQtyWithoutFilter || '—'}L` : ''],
    ['ミッションオイル', v.missionOil],
  ];
  if (car) oil.push(['トランスファーオイル', v.transferOil], ['デフオイル', v.diffOil]);
  return [
    ['基本', [['車種', v.model], ['年式', v.year], ['型式', v.typeCode], ['ナンバー', v.plate], ['状態', STATUS[v.status || 'active']]]],
    ['オイル類', oil],
    ['部品', [['オイルフィルター', v.oilFilterPart], ['プラグ', v.plugPart], ['バッテリー', v.batteryPart], ['タイヤ', v.tire]]],
    ['期限', [['車検', v.inspectionDate ? ymdJa(v.inspectionDate) : ''], ['自賠責', v.jibaisekiDate ? ymdJa(v.jibaisekiDate) : ''], ['任意保険', v.insuranceDate ? ymdJa(v.insuranceDate) : '']]],
    ['管理の設定', [['放置の目安', v.idleThresholdDays ? `${v.idleThresholdDays}日` : ''], ['オイル交換の間隔', [v.oilIntervalKm ? `${fmt(v.oilIntervalKm)}km` : '', v.oilIntervalMonths ? `${v.oilIntervalMonths}ヶ月` : ''].filter(Boolean).join('／')],
      ['燃費の距離補正', L.distFactor(v) !== 1 ? `×${L.distFactor(v)}（メーター距離に掛ける）` : 'なし'],
      ...L.vehicleActions(v).map((a) => [`定期の操作：${a.name}`, a.cycleDays ? `${a.cycleDays}日ごと` : '目安未設定'])]],
  ];
}
function vehicleLedger(v) {
  return ledgerSections(v).map(([title, rows]) => `<div class="sec-title">${title}</div><div class="card" style="margin-top:0;padding:0 14px">${rows.map(([k, x]) =>
    `<div class="kv"><span class="k">${k}</span><span class="v">${x ? esc(x) : '<span class="muted">未入力</span>'}</span></div>`).join('')}</div>`).join('')
    + (v.memo ? `<div class="sec-title">メモ</div><div class="card pad" style="margin-top:0;white-space:pre-wrap;font-size:14px">${esc(v.memo)}</div>` : '');
}

// 定期の操作の入力行（名前・目安の日数・前回の実施日）
function actionRow(a, last) {
  return `<div class="act-row" data-act-id="${esc(a.id)}" style="border-bottom:1px solid var(--line2);padding:4px 0 8px">
    <div class="row2" style="border-top:none">${field('名前（ボタンに表示）', 'actName', a.name, { placeholder: '例：4WD' })}${field('目安（何日ごと）', 'actCycle', a.cycleDays, { mode: 'numeric', unit: '日', cls: 'num', placeholder: '30' })}</div>
    <div class="row2" style="border-top:none">${field('前回の実施日', 'actLast', last || '', { type: 'date' })}
      <div class="field" style="border-top:none;justify-content:flex-end"><button type="button" class="link-btn danger" data-act-del style="align-self:flex-end">この操作を削除</button></div></div></div>`;
}

// ---------- 台帳の編集 ----------
function pageVehicleEdit(id) {
  setChrome(null);
  const rec = id && id !== 'new' ? all.vehicles.find((v) => v.id === id) : null;
  const v = rec || { kind: 'car', status: 'active', idleThresholdDays: 14, oilIntervalKm: 3000, oilIntervalMonths: 6 };
  const inList = VISC.includes(v.oilViscosity);
  const viscSel = v.oilViscosity ? (inList ? v.oilViscosity : 'その他') : '';
  app.innerHTML = `${bar(rec ? '台帳を編集' : '車両を登録')}
    <div class="sec-title">基本</div>
    <div class="form" style="margin-top:0">
      ${field('呼び名（一覧に表示する名前）', 'name', v.name, { placeholder: '例：ハチロク、SR' })}
      <div class="field"><span>区分</span>${seg('kind', [['car', '車'], ['bike', 'バイク']], v.kind)}</div>
      <div class="field"><span>ホームでの色</span>
        <div class="chips wrap" data-chips="color" data-value="${esc(colorOf(v)[0])}">${COLORS.map((c) => `<button type="button" class="chip sq color-chip ${c[0] === colorOf(v)[0] ? 'on' : ''}" data-val="${c[0]}" style="background:${c[2]};border-color:${c[3]}">
          <span aria-hidden="true" style="width:14px;height:14px;border-radius:50%;background:${c[4]};border:1px solid ${c[0] === 'white' ? '#B9B9B4' : c[4]};margin-right:6px"></span>${c[1]}</button>`).join('')}</div></div>
      ${field('車種', 'model', v.model)}
      <div class="row2">${field('年式', 'year', v.year, { placeholder: '例：1983' })}${field('型式', 'typeCode', v.typeCode)}</div>
      ${field('ナンバー', 'plate', v.plate)}
      <div class="field"><span>状態</span>${seg('status', Object.entries(STATUS), v.status || 'active')}<span class="help">レストア中にすると放置日数の通知を止めます。</span></div>
      ${field('現在のODO（登録時）', 'odoAtRegister', v.odoAtRegister, { mode: 'numeric', unit: 'km', cls: 'num', help: '記録がまだない車両の走行距離の基準にします。' })}
    </div>
    <div class="sec-title">オイル類</div>
    <div class="form" style="margin-top:0">
      <div class="field"><span>指定エンジンオイル（粘度）</span>${chips('visc', [...VISC, 'その他'], viscSel, 'wrap')}
        <input name="viscOther" placeholder="粘度を入力（例：20W-50）" value="${esc(inList ? '' : v.oilViscosity)}" style="${viscSel === 'その他' ? '' : 'display:none'}"></div>
      <div class="field"><span>種類</span>${seg('otype', OIL_TYPES.map((x) => [x, x]), v.oilType)}</div>
      <div class="row2">${field('オイル量（フィルター交換あり）', 'oilQtyWithFilter', v.oilQtyWithFilter, { mode: 'decimal', unit: 'L', cls: 'num' })}${field('オイル量（なし）', 'oilQtyWithoutFilter', v.oilQtyWithoutFilter, { mode: 'decimal', unit: 'L', cls: 'num' })}</div>
      ${field('ミッションオイル', 'missionOil', v.missionOil, { placeholder: '例：75W-90 GL-4 2.2L' })}
      <div data-car>${field('トランスファーオイル', 'transferOil', v.transferOil, { placeholder: '例：75W-90 GL-5 1.0L' })}</div>
      <div data-car>${field('デフオイル', 'diffOil', v.diffOil, { placeholder: '例：80W-90 GL-5 1.3L' })}</div>
    </div>
    <div class="sec-title">部品</div>
    <div class="form" style="margin-top:0">
      ${field('オイルフィルター品番', 'oilFilterPart', v.oilFilterPart)}
      ${field('プラグ品番', 'plugPart', v.plugPart)}
      ${field('バッテリー型式', 'batteryPart', v.batteryPart)}
      ${field('タイヤサイズ・空気圧', 'tire', v.tire, { placeholder: '例：185/70R13 前2.0／後2.2' })}
    </div>
    <div class="sec-title">期限</div>
    <div class="form" style="margin-top:0">
      ${field('車検', 'inspectionDate', v.inspectionDate, { type: 'date', help: '車検のない車両は空欄のままにしてください。' })}
      ${field('自賠責', 'jibaisekiDate', v.jibaisekiDate, { type: 'date' })}
      ${field('任意保険の満期', 'insuranceDate', v.insuranceDate, { type: 'date' })}
    </div>
    <div class="sec-title">管理の設定</div>
    <div class="form" style="margin-top:0">
      ${field('前回のエンジン始動日', 'lastStart', rec ? (L.lastStartDate(index[rec.id]) || '') : '', { type: 'date', help: rec ? '新しい日付に変えると、その日の始動記録を追加します。' : '入れておくと、その日から放置日数を数えます。' })}
      ${field('放置の目安（この日数エンジンをかけないと知らせる）', 'idleThresholdDays', v.idleThresholdDays, { mode: 'numeric', unit: '日', cls: 'num' })}
      <div class="row2">${field('オイル交換の間隔（距離）', 'oilIntervalKm', v.oilIntervalKm, { mode: 'numeric', unit: 'km', cls: 'num' })}${field('（期間）', 'oilIntervalMonths', v.oilIntervalMonths, { mode: 'numeric', unit: 'ヶ月', cls: 'num' })}</div>
      ${field('燃費の距離補正（タイヤ外径を変えた場合）', 'distanceFactor', v.distanceFactor, { mode: 'decimal', cls: 'num', placeholder: '例：1.05（空欄なら補正なし）', help: '実際の距離がメーターより5%多いなら 1.05。燃費の計算だけに使い、ODOやオイル交換の距離はメーターのままです。' })}
      ${field('一覧での並び順', 'order', v.order, { mode: 'numeric', cls: 'num', placeholder: '例：1（小さい順）' })}
    </div>
    <div class="sec-title"><span>定期の操作（ボタンで記録）</span><span class="hint">例：4WDに入れる</span></div>
    <div class="form" style="margin-top:0" id="actRows">
      ${L.vehicleActions(v).map((a) => actionRow(a, rec ? L.actionStatus(index[rec.id], a).last : null)).join('')}
      <div class="field" id="actAddWrap" style="border-top:none"><button type="button" class="btn sub" id="actAdd" style="height:44px">＋ 操作を追加</button>
        <span class="help">ホームの車両カードに、名前のボタンが付きます。目安の日数を過ぎると「要対応」に出ます。</span></div>
    </div>
    <div class="sec-title">メモ</div>
    <div class="form" style="margin-top:0"><label class="field" style="border-top:none"><span>メモ</span><textarea name="memo">${esc(v.memo)}</textarea></label></div>
    <div class="actions"><button class="btn" id="save">保存する</button>${rec ? '<button class="btn danger" id="del">この車両を削除</button>' : ''}</div>`;
  bindBack(rec ? `#/vehicle/${rec.id}` : '#/vehicles');
  const bindActDel = () => $$('[data-act-del]').forEach((b) => { b.onclick = () => {
    if (rec && !confirm('この操作を削除します。これまでの記録は「記録」画面に残ります。よろしいですか？')) return;
    b.closest('.act-row').remove(); }; });
  bindActDel();
  $('#actAdd').onclick = () => {
    $('#actAddWrap').insertAdjacentHTML('beforebegin', actionRow({ id: store.newId(), name: '', cycleDays: 30 }, null));
    bindActDel();
    const rows = $$('.act-row'); rows[rows.length - 1].querySelector('input').focus();
  };
  const showCar = (k) => $$('[data-car]').forEach((el) => { el.style.display = k === 'bike' ? 'none' : ''; });
  bindPick('seg', 'kind', showCar);
  showCar(v.kind);
  bindPick('seg', 'status');
  bindPick('seg', 'otype');
  bindPick('chips', 'color');
  bindPick('chips', 'visc', (x) => { $('[name="viscOther"]').style.display = x === 'その他' ? '' : 'none'; });
  $('#save').onclick = async () => {
    const name = val('name');
    if (!name) return alert('呼び名を入力してください');
    const vs = pickVal('chips', 'visc');
    const kind = pickVal('seg', 'kind');
    const doc = { ...(rec || {}), name, kind, status: pickVal('seg', 'status') || 'active' };
    for (const k of ['model', 'year', 'typeCode', 'plate', 'missionOil', 'oilFilterPart', 'plugPart', 'batteryPart', 'tire', 'memo']) doc[k] = val(k);
    doc.transferOil = kind === 'car' ? val('transferOil') : '';
    doc.diffOil = kind === 'car' ? val('diffOil') : '';
    for (const k of ['inspectionDate', 'jibaisekiDate', 'insuranceDate']) doc[k] = val(k) || null;
    for (const k of ['odoAtRegister', 'oilQtyWithFilter', 'oilQtyWithoutFilter', 'idleThresholdDays', 'oilIntervalKm', 'oilIntervalMonths', 'order']) doc[k] = L.num(val(k));
    doc.oilViscosity = vs === 'その他' ? val('viscOther') : vs;
    doc.oilType = pickVal('seg', 'otype');
    doc.color = pickVal('chips', 'color') || 'white';
    // 前回のエンジン始動日：今の最終始動日より新しいときだけ、始動記録として追加する
    const ls = val('lastStart');
    const curStart = rec ? L.lastStartDate(index[rec.id]) : null;
    if (ls && ls > L.today()) return alert('前回のエンジン始動日に、未来の日付は入れられません');
    let addStart = false;
    if (ls && (!curStart || ls > curStart)) addStart = true;
    else if (ls && curStart && ls < curStart && !confirm(`記録済みの最終始動日（${slash(curStart)}）より前の日付です。始動日は変更せずに、ほかの項目だけ保存しますか？\n（始動日を戻したい場合は、「記録」画面で新しい始動記録を削除してください）`)) return;
    // 定期の操作
    const pendingActLogs = [];
    doc.actions = [];
    for (const row of $$('.act-row')) {
      const name = row.querySelector('[name="actName"]').value.trim();
      if (!name) continue;
      const action = { id: row.dataset.actId, name, cycleDays: L.num(row.querySelector('[name="actCycle"]').value) };
      doc.actions.push(action);
      const d = row.querySelector('[name="actLast"]').value;
      if (d) {
        if (d > L.today()) return alert(`「${name}」の前回の実施日に、未来の日付は入れられません`);
        pendingActLogs.push({ action, date: d });
      }
    }
    doc.distanceFactor = L.num(val('distanceFactor'));
    if (doc.distanceFactor !== null && (doc.distanceFactor < 0.8 || doc.distanceFactor > 1.3)) return alert('燃費の距離補正は 0.8〜1.3 の範囲で入れてください（例：1.05）');
    const saved = await store.put('vehicles', doc);
    if (addStart) await store.put('startLogs', { vehicleId: saved.id, date: ls, at: null, manual: true });
    for (const r of pendingActLogs) {
      const cur = rec ? L.actionStatus(index[rec.id], r.action).last : null;
      if (!cur || r.date > cur) await store.put('actionLogs', { vehicleId: saved.id, actionId: r.action.id, name: r.action.name, date: r.date, at: null, manual: true });
    }
    await loadAll();
    toast('台帳を保存しました');
    if (rec) goBack(`#/vehicle/${saved.id}`);
    else location.replace(`#/vehicle/${saved.id}`);
  };
  if (rec) $('#del').onclick = async () => {
    if (!confirm(`「${rec.name}」と、その車両のすべての記録・予定を削除します。元に戻せません。よろしいですか？`)) return;
    const g = index[rec.id];
    for (const [col, key] of [['fuelLogs', 'fuel'], ['oilChanges', 'oil'], ['maintenanceLogs', 'maint'], ['schedules', 'schedules'], ['startLogs', 'starts'], ['actionLogs', 'actions']]) {
      for (const d of g[key]) await store.remove(col, d.id);
    }
    await store.remove('vehicles', rec.id);
    await loadAll();
    toast('車両を削除しました');
    location.replace('#/vehicles');
  };
}

// ---------- 設定 ----------
async function pageSettings() {
  setChrome(null);
  const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => false) : false;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const last = localStorage.getItem('lastBackup');
  const counts = `車両 ${all.vehicles.length}台／給油 ${all.fuelLogs.length}件／オイル交換 ${all.oilChanges.length}件／整備 ${all.maintenanceLogs.length}件／予定 ${all.schedules.length}件／始動 ${all.startLogs.length}件／操作 ${(all.actionLogs || []).length}件`;
  app.innerHTML = `${bar('設定')}
    <div class="sec-title">バックアップ</div>
    <div class="card pad" style="margin-top:0;font-size:14px;line-height:1.7">
      データはこのiPhoneの中だけに保存されています。機種変更やSafariのデータ削除に備えて、ときどき書き出してください。<br>
      <span class="muted">最後の書き出し：${last ? ymdJa(last.slice(0, 10)) : 'まだありません'}</span><br>
      <span class="muted small">${counts}</span></div>
    <div class="actions"><button class="btn" id="export">データを書き出す（バックアップ）</button>
      <label class="btn sub" style="display:flex;align-items:center;justify-content:center">バックアップから戻す<input type="file" id="import" accept=".json,application/json" style="display:none"></label></div>
    <div class="sec-title">保存の状態</div>
    <div class="card" style="margin-top:0;padding:0 14px">
      <div class="kv"><span class="k">ホーム画面から起動</span><span class="v">${standalone ? 'はい' : 'いいえ（ホーム画面に追加してください）'}</span></div>
      <div class="kv"><span class="k">データの保護</span><span class="v">${persisted ? '有効' : '未確認'}</span></div>
      <div class="kv"><span class="k">バージョン</span><span class="v">${APP_VERSION}</span></div>
    </div>
    <div class="sec-title">その他</div>
    <div class="actions" style="margin-top:0"><button class="btn danger" id="wipe">すべてのデータを削除</button></div>`;
  bindBack();
  $('#export').onclick = async () => {
    const data = await store.exportAll();
    const name = `garage-log-${L.today().replace(/-/g, '')}.json`;
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: name });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      }
      localStorage.setItem('lastBackup', new Date().toISOString());
      toast('書き出しました');
      pageSettings();
    } catch (e) {
      if (e && e.name !== 'AbortError') alert('書き出しに失敗しました：' + e.message);
    }
  };
  $('#import').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (!confirm('今のデータをすべて消して、このバックアップの内容に置き換えます。よろしいですか？')) return;
      await store.importAll(obj, 'replace');
      await loadAll();
      toast('バックアップから戻しました');
      location.hash = '#/';
    } catch (err) {
      alert('読み込めませんでした：' + err.message);
    }
  };
  $('#wipe').onclick = async () => {
    if (!confirm('すべての車両・記録・予定を削除します。元に戻せません。よろしいですか？')) return;
    if (!confirm('本当に削除しますか？（バックアップを書き出していない場合、データは戻りません）')) return;
    await store.clearAll();
    await loadAll();
    toast('すべて削除しました');
    location.hash = '#/';
  };
}

// ---------- ルーター ----------
function render() {
  const { page, id, q } = params();
  const routes = {
    '': () => pageHome(),
    schedule: () => pageSchedule(),
    records: () => pageRecords(),
    vehicles: () => pageVehicles(),
    vehicle: () => pageVehicle(id),
    'vehicle-edit': () => pageVehicleEdit(id),
    fuel: () => pageFuel(id, q),
    oil: () => pageOil(id, q),
    maint: () => pageMaint(id, q),
    'schedule-edit': () => pageScheduleEdit(id, q),
    settings: () => pageSettings(),
  };
  (routes[page] || routes[''])();
}

window.addEventListener('hashchange', () => { visited++; render(); });

(async function start() {
  try {
    await loadAll();
  } catch (e) {
    app.innerHTML = `<div class="card empty">データを読み込めませんでした。<br>${esc(e.message)}</div>`;
    return;
  }
  visited = 1;
  render();
  store.requestPersist();
})();
