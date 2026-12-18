/* =========================================================
   Appmas × Darkkit — Phase 1 interactive prototype
   One shared in-memory state drives all 5 role screens,
   mimicking Supabase Realtime in the real system.
   ========================================================= */
(() => {
'use strict';

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const U = (id, w = 200) => `https://images.unsplash.com/photo-${id}?w=${w}&q=70&auto=format&fit=crop`;
const T = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const P = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const S$ = v => 'S/ ' + (Math.round(v * 100) / 100).toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = n => { let x = Math.sin(n * 9301 + 49297) * 233280; return x - Math.floor(x); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- static catalogue ---------------- */
const LINES = [
  { id: 'mama', name: 'Platos de Mamá', price: 11, note: 'Entrada + refresco + postre' },
  { id: 'abuela', name: 'Platos de Abuela', price: 15, note: 'Entrada + refresco + postre' },
  { id: 'fit', name: 'Línea Fit', price: 16, note: 'Sin entrada · configurable' }
];
const ENTRADAS = { A: 'Papa a la huancaína', B: 'Sopa de casa', C: 'Ensalada fresca', D: 'Causa limeña' };
const ING = {
  lentejas: { name: 'Lentejas', unit: 'base · olla', max: 15 },
  frejoles: { name: 'Frejoles', unit: 'base · olla', max: 15 },
  filete: { name: 'Filete de pollo', unit: 'proteína · nevera', max: 10 },
  pollo: { name: 'Pollo al horno', unit: 'proteína · nevera', max: 8 }
};
const DISHES = [
  { id: 'aji', name: 'Ají de gallina', line: 'mama', img: '1588166524941-3bf61a9c41db', stock: 14 },
  { id: 'tallarin', name: 'Tallarines rojos', line: 'mama', img: '1563379926898-05f4575a45d8', stock: 12 },
  { id: 'chaufa', name: 'Arroz chaufa', line: 'mama', img: '1512058564366-18510be2db19', stock: 9 },
  { id: 'albond', name: 'Albóndigas en salsa', line: 'mama', img: '1529042410759-befb1204b468', stock: 6 },
  { id: 'len-fil', name: 'Lentejas + filete de pollo', line: 'mama', combo: ['lentejas', 'filete'], img: '1547592180-85f173990554' },
  { id: 'fri-fil', name: 'Frejoles + filete de pollo', line: 'mama', combo: ['frejoles', 'filete'], img: '1432139555190-58524dae6a55' },
  { id: 'len-pol', name: 'Lentejas + pollo al horno', line: 'mama', combo: ['lentejas', 'pollo'], img: '1626074353765-517a681e40be' },
  { id: 'lomo', name: 'Lomo saltado', line: 'abuela', img: '1600891964092-4316c288032e', stock: 10 },
  { id: 'ceviche', name: 'Ceviche clásico', line: 'abuela', img: '1535399831218-d5bd36d1a6b3', stock: 7 },
  { id: 'costilla', name: 'Costillas BBQ', line: 'abuela', img: '1544025162-d76694265947', stock: 5 },
  { id: 'quinua', name: 'Bowl de quinua', line: 'fit', price: 16, img: '1512621776951-a57141f2eefd', stock: 6 },
  { id: 'ensalada', name: 'Ensalada de pollo', line: 'fit', price: 18, img: '1546069901-ba9599a7e63c', stock: 5 }
];
const DMAP = Object.fromEntries(DISHES.map(d => [d.id, d]));
const ZONES = ['Norte', 'Sur', 'Este', 'Oeste'];
const ZPOS = { Norte: [400, 95], Sur: [400, 372], Este: [640, 232], Oeste: [175, 232] };
const SLOTS = [720, 750, 780, 810, 840, 870];

/* ---------------- state ---------------- */
const S = {
  time: 630,
  cfg: {
    brand: 'Appmas', accent: '#e8b04a',
    shifts: { Desayuno: false, Almuerzo: true, Cena: false },
    cashFrom: 540, fastFrom: 705, closeAt: 885, preventaStart: 1020, cutoff: 630,
    perDriver: 12, surcharge: 4,
    pay: { yape: true, plin: true, card: true, cash: true },
    bills: { 10: false, 20: true, 50: true, 100: true, 200: false }
  },
  drivers: [
    { id: 'M1', name: 'Moto 1 · Jorge', from: 660, to: 900, on: true, float: 50 },
    { id: 'M2', name: 'Moto 2 · Luis', from: 660, to: 900, on: true, float: 50 },
    { id: 'MT', name: 'Mototaxi · Carlos', from: 720, to: 780, on: true, float: 50, note: 'refuerzo 1 h' }
  ],
  baseUsed: { 720: 22, 750: 36, 780: 21, 810: 14, 840: 6, 870: 2 },
  stock: {}, ing: {}, paused: {},
  orders: [], nextN: 1041, soldLog: [], saldo: 0,
  me: { name: 'Tú (demo)', phone: '+51 9•• ••• 214', zone: 'Norte', addr: 'Av. Alfredo Mendiola 6232', ref: 'UCV · puerta 2', cashBlocked: false },
  printer: { on: true, bridge: 'android-bt', auto: true, jobs: [], busy: false },
  drvSeq: [], mgrZone: 'Todas', mgrSel: new Set(), demandRange: 'day'
};
function resetStock() {
  DISHES.forEach(d => { if (!d.combo) S.stock[d.id] = d.stock; });
  Object.keys(ING).forEach(k => S.ing[k] = ING[k].max);
  S.paused = {}; S.soldLog = [];
}
resetStock();

/* seed orders: accumulated pre-orders + a few delivered (for cash report) */
const SEED = [
  ['Rosa Quispe', 'Norte', 'Jr. Los Pinos 142', 'aji', 750, 'yape', null, 'Sin ají', 'boleta', '45781236', 'Rosa Quispe', 'M1'],
  ['Diego Huamán', 'Norte', 'Av. Naranjal 880', 'lomo', 720, 'card', null, '', null, '', '', 'M1'],
  ['Lucía Torres', 'Sur', 'Calle Las Gardenias 55', 'len-fil', 720, 'plin', null, 'Poca sal', 'factura', '20601234567', 'Torres & Asoc. SAC', 'M2'],
  ['Martín Rojas', 'Este', 'Av. Túpac Amaru 2100', 'ceviche', 780, 'yape', null, '', null, '', '', 'MT'],
  ['Camila Flores', 'Oeste', 'Jr. Huánuco 310', 'quinua', 750, 'card', null, 'Sin cebolla', null, '', '', 'M2'],
  ['Jorge Mendoza', 'Norte', 'Av. Universitaria 9150', 'tallarin', 780, 'cash', 50, '', 'boleta', '70123456', 'Jorge Mendoza', 'M1'],
  ['Valeria Chávez', 'Sur', 'Calle Los Olivos 18', 'fri-fil', 810, 'cash', 20, 'Tocar timbre 2', null, '', '', null],
  ['Andrés Ramos', 'Este', 'Av. Los Alisos 455', 'albond', 810, 'yape', null, '', 'factura', '20553311224', 'Ramos Ingenieros EIRL', null],
  ['Sofía Vargas', 'Oeste', 'Jr. Ancash 77', 'chaufa', 720, 'cash', 20, '', null, '', '', 'MT'],
  ['Renzo Paredes', 'Norte', 'Calle Santa Rosa 300', 'len-pol', 840, 'plin', null, 'Extra crema', null, '', '', null]
];
function mkOrder(o) {
  const n = S.nextN++;
  return Object.assign({
    n, created: S.time, status: 'pend', printed: false, driver: null, emitted: false,
    entrada: 'A', notes: '', doc: null, bill: null, change: 0, preorder: false, mine: false, wait: 0, waitStart: null, yapeDoor: false
  }, o);
}
SEED.forEach((r, i) => {
  const d = DMAP[r[3]], price = d.price || LINES.find(l => l.id === d.line).price;
  const o = mkOrder({
    name: r[0], zone: r[1], addr: r[2], items: [{ id: d.id, name: d.name, price, qty: 1 }], total: price,
    slot: r[4], pay: r[5], bill: r[6], change: r[6] ? r[6] - price : 0, notes: r[7],
    doc: r[8] ? { type: r[8], id: r[9], rs: r[10] } : null, driver: r[11], preorder: r[5] !== 'cash',
    created: r[5] === 'cash' ? 545 + i * 7 : 1030 + i * 11 - 1440, phone: '+51 9' + String(10000000 + Math.floor(hash(i) * 89999999)).slice(0, 8)
  });
  if (r[5] === 'card') o.total = +(price * (1 + S.cfg.surcharge / 100)).toFixed(2);
  if (d.combo) d.combo.forEach(k => S.ing[k]--); else S.stock[d.id]--;
  S.orders.push(o);
});
/* delivered earlier today by M2 / MT (for cash reconciliation) */
[['Karla Soto', 'Sur', 'aji', 'cash', 20, 'M2'], ['Pedro Cruz', 'Sur', 'lomo', 'cash', 50, 'M2'], ['Ana Ríos', 'Este', 'chaufa', 'cash', 11, 'MT'], ['Luis Neyra', 'Oeste', 'tallarin', 'yape', null, 'M2'], ['Mía Salas', 'Este', 'costilla', 'cash', 20, 'MT', true]].forEach((r, i) => {
  const d = DMAP[r[2]], price = d.price || LINES.find(l => l.id === d.line).price;
  S.orders.push(mkOrder({ name: r[0], zone: r[1], addr: 'Lima', items: [{ id: d.id, name: d.name, price, qty: 1 }], total: price, slot: 720, pay: r[6] ? 'yape' : r[3], bill: r[4], change: r[4] ? r[4] - price : 0, driver: r[5], status: 'delivered', printed: true, seedDelivered: true, yapeDoor: !!r[6], created: 560 + i * 5, phone: '+51 9' + (20000000 + i) }));
});

/* ---------------- rules engine (all from config) ---------------- */
function mode(t = S.time) {
  const c = S.cfg;
  if (!c.shifts.Almuerzo) return 'noshift';
  if (t >= c.preventaStart || t < c.cashFrom) return 'preventa';
  if (t < c.fastFrom) return 'sched';
  if (t < c.closeAt) return 'fast';
  return 'closed';
}
const MODE_LABEL = { preventa: 'Pre-order', sched: 'Scheduled', fast: 'Fast ~30 min', closed: 'Closed', noshift: 'No active shift' };
const MODE_ES = { preventa: 'Preventa · pago adelantado', sched: 'Programado', fast: 'Rápido ~30 min', closed: 'Cerrado', noshift: 'Sin turno activo' };
function slotCap(t) { return S.drivers.filter(d => d.on && t >= d.from && t < d.to).length * S.cfg.perDriver; }
function slotUsed(t) { return (S.baseUsed[t] || 0) + S.orders.filter(o => o.slot === t && !['cancelled', 'rejected'].includes(o.status) && !o.seedDelivered).length; }
function slotOpen(t) {
  const m = mode();
  if (m === 'closed' || m === 'noshift') return false;
  if (m !== 'preventa' && t < S.time + 30) return false;
  return slotUsed(t) < slotCap(t);
}
function slotTimeOk(t) { const m = mode(); return m === 'preventa' || t >= S.time + 30; }
function cashOK() { const m = mode(); return S.cfg.pay.cash && (m === 'sched' || m === 'fast') && !S.me.cashBlocked; }
function dishAvail(d) {
  if (S.paused[d.id]) return 0;
  if (d.combo) return Math.min(...d.combo.map(k => S.ing[k]));
  return S.stock[d.id];
}
function needsOf(items) {
  const n = {};
  items.forEach(it => {
    const d = DMAP[it.id];
    if (d.combo) d.combo.forEach(k => n['i:' + k] = (n['i:' + k] || 0) + it.qty);
    else n['d:' + d.id] = (n['d:' + d.id] || 0) + it.qty;
    if (S.paused[d.id]) n.paused = 1;
  });
  return n;
}
function fits(items) {
  const n = needsOf(items);
  if (n.paused) return false;
  return Object.entries(n).every(([k, v]) => k === 'paused' || (k[0] === 'i' ? S.ing[k.slice(2)] >= v : S.stock[k.slice(2)] >= v));
}
/* atomic reserve — mirrors a single Postgres transaction with row locks */
function reserve(items) {
  if (!fits(items)) return false;
  const before = DISHES.map(d => [d, dishAvail(d)]);
  items.forEach(it => { const d = DMAP[it.id]; if (d.combo) d.combo.forEach(k => S.ing[k] -= it.qty); else S.stock[d.id] -= it.qty; });
  before.forEach(([d, b]) => { if (b > 0 && dishAvail(d) === 0) S.soldLog.push({ dish: d.name, t: S.time }); });
  return true;
}
function release(items) { items.forEach(it => { const d = DMAP[it.id]; if (d.combo) d.combo.forEach(k => S.ing[k] += it.qty); else S.stock[d.id] += it.qty; }); }

function placeOrder(o) {
  if (!reserve(o.items)) return null;
  const ord = mkOrder(o);
  S.orders.push(ord);
  if (S.printer.auto) enqueue(ord);
  return ord;
}

/* ---------------- toasts ---------------- */
function toast(msg, icon = '✓') {
  const el = document.createElement('div');
  el.className = 'toast'; el.innerHTML = `<i>${icon}</i><span>${msg}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 3600);
  const all = $$('.toast'); if (all.length > 3) all[0].remove();
}

/* =========================================================
   CUSTOMER APP
   ========================================================= */
const C = { line: 'mama', cart: [], base: 'lentejas', protein: 'filete', slot: null, pay: null, bill: null, upload: false, doc: 'none', docId: '', docRs: '', entrada: 'A', step: 'menu' };
function linePrice(d) { return d.price || LINES.find(l => l.id === d.line).price; }
function cartTotal() {
  const sub = C.cart.reduce((a, it) => a + it.price * it.qty, 0);
  return C.pay === 'card' ? +(sub * (1 + S.cfg.surcharge / 100)).toFixed(2) : sub;
}
function addToCart(id) {
  const d = DMAP[id];
  const ex = C.cart.find(i => i.id === id);
  const test = C.cart.map(i => ({ ...i })); if (ex) test.find(i => i.id === id).qty++; else test.push({ id, qty: 1 });
  if (!fits(test)) { toast(`${d.name}: no more stock`, '⚠'); return; }
  if (ex) ex.qty++; else C.cart.push({ id, name: d.name, price: linePrice(d), qty: 1 });
  toast(`${d.name} added`, '＋');
}
function renderCustomer() {
  const root = $('#custApp'); if (!root) return;
  const sc = root.querySelector('.app__scroll'); const top = sc ? sc.scrollTop : 0;
  const m = mode(), brand = esc(S.cfg.brand);
  const open = m !== 'closed' && m !== 'noshift';
  const line = LINES.find(l => l.id === C.line);
  const dishes = DISHES.filter(d => d.line === C.line && !d.combo);
  const combos = DISHES.filter(d => d.combo);
  const comboId = DISHES.find(d => d.combo && d.combo[0] === C.base && d.combo[1] === C.protein);
  if (C.slot && !slotOpen(C.slot)) C.slot = null;
  if (C.pay === 'cash' && !cashOK()) C.pay = null;
  if (C.pay && !S.cfg.pay[C.pay]) C.pay = null;
  const total = cartTotal();
  const bills = Object.keys(S.cfg.bills).filter(b => S.cfg.bills[b]).map(Number).filter(b => b >= total);
  const mine = S.orders.filter(o => o.mine).slice(-3).reverse();
  const canPay = C.cart.length && (C.slot || m === 'fast') && C.pay && (C.pay === 'yape' || C.pay === 'plin' ? C.upload : true) && (C.pay !== 'cash' || C.bill) && open;

  let h = `<div class="app__scroll">
  <div class="app__top"><div class="app__brand">${brand}<small>Darkkit · Sede Lima Norte · RUC 20612345678</small></div><span class="app__mode ${open ? '' : 'closed'}">${MODE_ES[m]}</span></div>
  <div class="app__hero"><img src="${U('1504674900247-0877df9cc836', 600)}" alt=""><div><b>${m === 'preventa' && S.time >= S.cfg.preventaStart ? 'Carta de mañana publicada' : 'Almuerzo de hoy'}</b><span>${line.note} · ${S.me.addr}</span></div></div>`;
  if (!open) {
    h += `<p class="note-warn" style="font-size:12px;margin:10px 0">${m === 'noshift' ? 'El turno de Almuerzo está desactivado desde el Panel Admin.' : `Pedidos cerrados. La carta de mañana se publica a las ${T(S.cfg.preventaStart)}.`}</p>`;
  }
  h += `<div class="chips">${LINES.map(l => `<button class="chip ${l.id === C.line ? 'on' : ''}" data-line="${l.id}">${l.name} · S/${l.id === 'fit' ? '16–18' : l.price}</button>`).join('')}</div>`;
  dishes.forEach(d => {
    const a = dishAvail(d);
    h += `<div class="dish ${a <= 0 ? 'out' : ''}"><img src="${U(d.img, 120)}" alt="" loading="lazy"><div class="dish__t"><b>${d.name}${a <= 0 ? '<span class="tag-out">AGOTADO</span>' : ''}</b><span>${S$(linePrice(d))} · <span class="stk ${a <= 3 ? 'low' : ''}">${S.paused[d.id] ? 'pausado' : a + ' disp.'}</span></span></div><button class="dish__add" data-add="${d.id}" ${open && a > 0 ? '' : 'disabled'} aria-label="Add">+</button></div>`;
  });
  if (C.line === 'mama') {
    h += `<div class="sect-t"><span>Combinaciones sugeridas</span><span>stock compartido</span></div>`;
    combos.forEach(d => {
      const a = dishAvail(d);
      h += `<div class="dish ${a <= 0 ? 'out' : ''}"><img src="${U(d.img, 120)}" alt="" loading="lazy"><div class="dish__t"><b>${d.name}${a <= 0 ? '<span class="tag-out">AGOTADO</span>' : ''}</b><span>${S$(11)} · <span class="stk ${a <= 3 ? 'low' : ''}">${a} disp.</span></span></div><button class="dish__add" data-add="${d.id}" ${open && a > 0 ? '' : 'disabled'}>+</button></div>`;
    });
    h += `<div class="combo"><h5>Arma tu combinado</h5><p>Base + proteína en 2 clics</p>
      <div class="chips">${['lentejas', 'frejoles'].map(k => `<button class="chip ${C.base === k ? 'on' : ''}" data-base="${k}" ${S.ing[k] <= 0 ? 'disabled' : ''}>${ING[k].name} · ${S.ing[k]}</button>`).join('')}</div>
      <div class="chips">${['filete', 'pollo'].map(k => `<button class="chip ${C.protein === k ? 'on' : ''}" data-protein="${k}" ${S.ing[k] <= 0 ? 'disabled' : ''}>${ING[k].name} · ${S.ing[k]}</button>`).join('')}</div>
      <button class="combo__go" data-add="${comboId ? comboId.id : ''}" ${comboId && dishAvail(comboId) > 0 && open ? '' : 'disabled'}>${comboId && dishAvail(comboId) > 0 ? 'Agregar combinado · S/ 11.00' : 'Combinación agotada'}</button></div>`;
  }
  if (C.line !== 'fit') {
    h += `<div class="sect-t"><span>Entrada (incluida)</span><span>1 toque</span></div><div class="chips">${Object.keys(ENTRADAS).map(k => `<button class="chip ${C.entrada === k ? 'on' : ''}" data-entrada="${k}">${k} · ${ENTRADAS[k]}</button>`).join('')}</div>`;
  }
  /* slots */
  h += `<div class="sect-t"><span>Hora de entrega</span><span>tolerancia ±15 min</span></div><div class="slots">`;
  SLOTS.forEach(t => {
    const cap = slotCap(t), used = Math.min(slotUsed(t), cap), full = used >= cap, timeOk = slotTimeOk(t), ok = slotOpen(t);
    h += `<button class="slot ${C.slot === t ? 'on' : ''} ${ok ? '' : 'full'}" data-slot="${t}" ${ok ? '' : 'disabled'}>${T(t)}<small>${!timeOk ? 'pasado' : full ? 'LLENO' : (cap - used) + ' cupos'}</small><i style="width:${cap ? used / cap * 100 : 100}%"></i></button>`;
  });
  h += `</div>`;
  if (m === 'fast') h += `<p style="font-size:10.5px;color:#8a8176;margin-top:6px">Sin elegir hora → entrega rápida ~30 min (sujeto a stock y cupo).</p>`;
  /* payment */
  h += `<div class="sect-t"><span>Pago</span><span>${m === 'preventa' ? 'solo adelantado' : ''}</span></div><div class="pay">
    <button data-pay="yape" class="${C.pay === 'yape' ? 'on' : ''}" ${S.cfg.pay.yape ? '' : 'disabled'}>Yape<small>captura obligatoria</small></button>
    <button data-pay="plin" class="${C.pay === 'plin' ? 'on' : ''}" ${S.cfg.pay.plin ? '' : 'disabled'}>Plin<small>captura obligatoria</small></button>
    <button data-pay="card" class="${C.pay === 'card' ? 'on' : ''}" ${S.cfg.pay.card ? '' : 'disabled'}>Tarjeta<small>+${S.cfg.surcharge}% recargo</small></button>
    <button data-pay="cash" class="${C.pay === 'cash' ? 'on' : ''}" ${cashOK() ? '' : 'disabled'}>Efectivo<small>${S.me.cashBlocked ? 'restringido' : cashOK() ? 'contra entrega' : 'desde ' + T(S.cfg.cashFrom)}</small></button></div>`;
  if (S.me.cashBlocked) h += `<p class="note-warn">Efectivo restringido por rechazo previo en puerta. Paga por adelantado.</p>`;
  if (C.pay === 'yape' || C.pay === 'plin') h += `<div class="upload ${C.upload ? 'ok' : ''}" data-upload>${C.upload ? '✓ Captura subida · se audita al cierre del turno' : '⬆ Subir captura de ' + (C.pay === 'yape' ? 'Yape' : 'Plin')}</div>`;
  if (C.pay === 'cash') {
    h += `<div class="bills"><button class="chip ${C.bill === total ? 'on' : ''}" data-bill="${total}">Exacto</button>${bills.filter(b => b !== total).map(b => `<button class="chip ${C.bill === b ? 'on' : ''}" data-bill="${b}">S/ ${b}</button>`).join('')}</div>`;
    if (C.bill) h += `<div class="change">Vuelto a llevar: ${S$(C.bill - total)} · se imprime en la comanda</div>`;
  }
  h += `<div class="sect-t"><span>Comprobante</span><span>opcional</span></div><div class="chips">${[['none', 'Sin comprobante'], ['boleta', 'Boleta (DNI)'], ['factura', 'Factura (RUC)']].map(([k, l]) => `<button class="chip ${C.doc === k ? 'on' : ''}" data-doc="${k}">${l}</button>`).join('')}</div>`;
  if (C.doc !== 'none') h += `<div class="inv-opt"><input data-docid placeholder="${C.doc === 'boleta' ? 'DNI' : 'RUC'}" value="${esc(C.docId)}"><input data-docrs placeholder="${C.doc === 'boleta' ? 'Nombre' : 'Razón social'}" value="${esc(C.docRs)}"></div>`;
  if (C.cart.length) h += `<div class="sect-t"><span>Tu pedido</span></div><div class="cart-lines">${C.cart.map((it, i) => `<div><span>${it.qty}× ${it.name}</span><span>${S$(it.price * it.qty)}<button data-rm="${i}" aria-label="Remove">×</button></span></div>`).join('')}</div>`;
  if (mine.length) {
    h += `<div class="sect-t"><span>Mis pedidos</span><span>saldo a favor ${S$(S.saldo)}</span></div><div class="myorders">`;
    mine.forEach(o => {
      const canCancel = S.time < S.cfg.cutoff && ['pend'].includes(o.status) || (S.time < S.cfg.cutoff && o.status === 'pend');
      const st = { pend: 'Recibido', bag: 'En mochila', route: 'En camino', arrived: 'En puerta', delivered: 'Entregado ✓', cancelled: 'Cancelado', rejected: 'Rechazado' }[o.status];
      h += `<div class="myo"><span><b>#${o.n}</b> · ${T(o.slot)} · ${st}${o.printed && o.status === 'pend' ? ' · en cocina' : ''}</span>${o.status === 'pend' ? (S.time < S.cfg.cutoff ? `<button data-cancel="${o.n}">Cancelar</button>` : '<small style="color:#8a8176">cancelación bloqueada</small>') : ''}</div>`;
    });
    h += `</div>`;
  }
  const hint = !open ? '' : !C.cart.length ? 'Agrega un plato para empezar' : !(C.slot || m === 'fast') ? 'Elige una hora de entrega' : !C.pay ? 'Elige un medio de pago' : (C.pay === 'yape' || C.pay === 'plin') && !C.upload ? 'Sube la captura del pago' : C.pay === 'cash' && !C.bill ? '¿Con qué billete pagas?' : '';
  h += `${hint ? `<p style="font-size:10.5px;color:#8a8176;text-align:center;margin-top:12px">→ ${hint}</p>` : ''}<div style="height:14px"></div><div class="cart"><div class="cart__info">${C.cart.reduce((a, i) => a + i.qty, 0)} plato(s)${C.pay === 'card' ? ' · incl. recargo' : ''}<b>${S$(total)}</b></div><button class="cart__go" data-confirm ${canPay ? '' : 'disabled'}>Confirmar pedido</button></div></div>`;
  root.innerHTML = h;
  const nsc = root.querySelector('.app__scroll'); nsc.scrollTop = top;
}
function bindCustomer() {
  const root = $('#custApp');
  root.addEventListener('click', e => {
    const b = e.target.closest('button,[data-upload]'); if (!b) return;
    const ds = b.dataset;
    if (ds.line) C.line = ds.line;
    else if (ds.add) addToCart(ds.add);
    else if (ds.base) C.base = ds.base;
    else if (ds.protein) C.protein = ds.protein;
    else if (ds.entrada) C.entrada = ds.entrada;
    else if (ds.slot) C.slot = +ds.slot;
    else if (ds.pay) { C.pay = ds.pay; C.upload = false; C.bill = null; }
    else if (ds.upload !== undefined) { C.upload = true; toast('Screenshot uploaded to Storage', '🖼'); }
    else if (ds.bill) C.bill = +ds.bill;
    else if (ds.doc) C.doc = ds.doc;
    else if (ds.rm) C.cart.splice(+ds.rm, 1);
    else if (ds.cancel) cancelOrder(+ds.cancel);
    else if (ds.confirm !== undefined) return confirmCustomer();
    renderCustomer();
  });
  root.addEventListener('input', e => {
    if (e.target.dataset.docid !== undefined) C.docId = e.target.value;
    if (e.target.dataset.docrs !== undefined) C.docRs = e.target.value;
  });
}
function nextFastSlot() { const t0 = Math.ceil((S.time + 30) / 30) * 30; return SLOTS.find(t => t >= t0 && slotUsed(t) < slotCap(t)); }
function confirmCustomer() {
  const slot = C.slot || (mode() === 'fast' ? nextFastSlot() : null);
  if (!slot) { toast('No slot available, choose another time', '⚠'); return; }
  if (slotUsed(slot) >= slotCap(slot)) { toast(`${T(slot)} just filled up. Next one suggested.`, '⚠'); C.slot = null; renderAll(); return; }
  const total = cartTotal();
  const o = placeOrder({
    name: S.me.name, phone: S.me.phone, zone: S.me.zone, addr: S.me.addr + ' · ' + S.me.ref, items: C.cart.map(i => ({ ...i })), total, slot,
    pay: C.pay, bill: C.pay === 'cash' ? C.bill : null, change: C.pay === 'cash' ? +(C.bill - total).toFixed(2) : 0,
    doc: C.doc !== 'none' ? { type: C.doc, id: C.docId || (C.doc === 'boleta' ? '70451234' : '20609876543'), rs: C.docRs || (C.doc === 'boleta' ? 'Cliente demo' : 'Empresa Demo SAC') } : null,
    entrada: C.entrada, notes: 'Pedido desde la demo', mine: true, driver: 'M1', preorder: mode() === 'preventa'
  });
  if (!o) { toast('Stock changed while you were ordering. Cart updated.', '⚠'); C.cart = []; renderAll(); return; }
  S.drvSeq.push(o.n);
  toast(`Order #${o.n} accepted · ${T(slot)} · kitchen notified`, '🔔');
  setTimeout(() => toast(S.printer.auto ? 'Ticket sent to the TP-250 automatically' : 'Waiting for batch print in the kitchen', '🖨'), 900);
  Object.assign(C, { cart: [], slot: null, pay: null, bill: null, upload: false, doc: 'none', docId: '', docRs: '' });
  renderAll();
}
function cancelOrder(n) {
  const o = S.orders.find(x => x.n === n); if (!o || o.status !== 'pend') return;
  if (S.time >= S.cfg.cutoff) { toast('Kitchen cutoff passed: cancellation is blocked', '⚠'); return; }
  o.status = 'cancelled'; release(o.items);
  if (o.pay !== 'cash') S.saldo += o.total;
  S.printer.jobs = S.printer.jobs.filter(j => j !== n);
  toast(`#${n} cancelled · stock returned${o.pay !== 'cash' ? ' · ' + S$(o.total) + ' credit' : ''}`, '↺');
  renderAll();
}

/* =========================================================
   INVENTORY
   ========================================================= */
function renderInventory() {
  const pots = $('#invPots'), grid = $('#invDishes'); if (!pots) return;
  pots.innerHTML = Object.keys(ING).map(k => `<div class="pot ${S.ing[k] <= 0 ? 'zero' : ''}"><div class="pot__row"><h4>${ING[k].name}<small>${ING[k].unit}</small></h4><span class="pot__n">${S.ing[k]}</span></div><div class="pot__bar"><i style="width:${Math.max(0, S.ing[k]) / ING[k].max * 100}%"></i></div><div class="pot__btns"><button data-ing="${k}" data-d="1">+1</button><button data-ing="${k}" data-d="5">+5</button><button data-ing="${k}" data-d="-1">−1</button></div></div>`).join('');
  const show = ['lomo', 'aji', 'len-fil', 'fri-fil', 'len-pol', 'ceviche'];
  grid.innerHTML = show.map(id => {
    const d = DMAP[id], a = dishAvail(d);
    const kind = d.combo ? `shared: ${ING[d.combo[0]].name} + ${ING[d.combo[1]].name}` : 'direct stock';
    return `<div class="idish ${a <= 0 ? 'blocked' : ''}"><span class="kind">${d.combo ? 'Combo' : 'Direct'}</span><img src="${U(d.img, 420)}" alt="" loading="lazy"><span class="stamp">${S.paused[id] ? 'PAUSADO' : 'AGOTADO'}</span><div class="idish__b"><b>${d.name}</b><span>${kind}</span><div class="idish__s"><em>${a} available</em><button data-sell="${id}">Sell 1</button></div></div></div>`;
  }).join('');
}
function bindInventory() {
  $('#invPots').addEventListener('click', e => {
    const b = e.target.closest('[data-ing]'); if (!b) return;
    const k = b.dataset.ing; S.ing[k] = Math.max(0, Math.min(99, S.ing[k] + +b.dataset.d));
    renderAll();
  });
  $('#invDishes').addEventListener('click', e => {
    const b = e.target.closest('[data-sell]'); if (!b) return;
    sellQuick(b.dataset.sell, 1);
  });
  $('#sell7').addEventListener('click', () => { const n = Math.min(S.ing.filete, S.ing.lentejas); if (n > 0) sellQuick('len-fil', n); else toast('Fillet is already at 0. Try +5 to restock', '⛔'); });
  $('#invReset').addEventListener('click', () => { resetStock(); toast('Stock reset to the morning count', '↺'); renderAll(); });
}
function sellQuick(id, qty) {
  const d = DMAP[id]; const m = mode();
  const pay = m === 'preventa' ? 'yape' : 'cash';
  const items = [{ id, name: d.name, price: linePrice(d), qty }];
  if (!fits(items)) { toast(`Not enough stock for ${qty} × ${d.name}`, '⚠'); return; }
  const z = ZONES[Math.floor(Math.random() * 4)];
  const slot = SLOTS.find(t => slotUsed(t) < slotCap(t)) || SLOTS[SLOTS.length - 1];
  const total = linePrice(d) * qty;
  const o = placeOrder({ name: 'Mostrador demo', phone: '+51 9•• ••• 000', zone: z, addr: 'Pedido rápido', items, total, slot, pay, bill: pay === 'cash' ? Math.ceil(total / 50) * 50 : null, change: pay === 'cash' ? Math.ceil(total / 50) * 50 - total : 0 });
  if (o) {
    const blocked = d.combo ? d.combo.filter(k => S.ing[k] === 0) : [];
    toast(blocked.length ? `${ING[blocked[0]].name} hit 0 → every dish using it is now blocked` : `Sold ${qty} × ${d.name}`, blocked.length ? '⛔' : '✓');
  }
  renderAll();
}

/* =========================================================
   KITCHEN + PRINT BRIDGE
   ========================================================= */
const BRIDGE = { 'android-bt': 'Android · Bluetooth', 'android-wifi': 'Android · Wi-Fi :9100', 'pc-usb': 'PC · USB', 'pc-lan': 'PC · LAN :9100' };
function enqueue(o) { if (!S.printer.jobs.includes(o.n)) S.printer.jobs.push(o.n); pump(); }
function pump() {
  const p = S.printer;
  if (!p.on || p.busy || !p.jobs.length) { renderJobs(); return; }
  p.busy = true;
  const n = p.jobs.shift();
  const o = S.orders.find(x => x.n === n);
  renderJobs();
  $('#printerLed').classList.add('busy');
  if (o && o.status !== 'cancelled') printTicket(o);
  setTimeout(() => {
    if (o) o.printed = true;
    p.busy = false; $('#printerLed').classList.remove('busy');
    renderKitchen(); pump();
  }, reduced ? 200 : 1100);
}
function ticketHTML(o) {
  const it = o.items.map(i => `<div class="row"><span>${i.qty}x ${esc(i.name)}</span><span>${(i.price * i.qty).toFixed(2)}</span></div>`).join('');
  const pay = { yape: 'YAPE (adelantado)', plin: 'PLIN (adelantado)', card: 'TARJETA (adelantado)', cash: 'EFECTIVO c/entrega' }[o.pay];
  const ent = o.items.some(i => DMAP[i.id] && DMAP[i.id].line !== 'fit') ? `${o.entrada} · ${ENTRADAS[o.entrada]}` : '—';
  return `<h6>${esc(S.cfg.brand).toUpperCase()} · DARKKIT</h6><div class="c">Sede Lima Norte · comanda interna</div><hr>
  <div class="row"><span>Fecha</span><span>17/12/2026</span></div>
  <div class="row big"><span>PEDIDO</span><span>#${o.n}</span></div>
  <div class="row"><span>Registro</span><span>${o.created < 0 ? T(o.created + 1440) + ' (ayer)' : T(o.created)}</span></div>
  <div class="row"><span>Zona/UCV</span><span>${o.zone}</span></div>
  <div class="row"><span>Lote/Ref</span><span>L${T(o.slot).replace(':', '')}-${o.n % 100}</span></div><hr>
  <div>Entrada: ${ent}</div>${it}
  ${o.notes ? `<div>Solicitud: <b>${esc(o.notes)}</b></div>` : ''}<hr>
  <div class="row big"><span>ENTREGA</span><span class="hl">${T(o.slot)}</span></div>
  <div class="row"><span>Pago</span><span>${pay}</span></div>
  <div class="row big"><span>MONTO</span><span>S/ ${o.total.toFixed(2)}</span></div>
  ${o.pay === 'cash' ? `<div class="row big"><span>VUELTO A LLEVAR</span><span class="hl">S/ ${o.change.toFixed(2)}</span></div><div class="row"><span>Paga con</span><span>S/ ${o.bill}</span></div>` : ''}
  ${o.doc ? `<hr><div class="row"><span>${o.doc.type === 'boleta' ? 'BOLETA DNI' : 'FACTURA RUC'}</span><span>${esc(o.doc.id)}</span></div><div>${esc(o.doc.rs)}</div>` : ''}<hr>
  <div>${esc(o.name)} · ${esc(o.phone)}</div><div class="c" style="margin-top:4px">— ${BRIDGE[S.printer.bridge]} —</div>`;
}
function printTicket(o) {
  const out = $('#ticketOut');
  $$('.ticket', out).forEach(t => { t.style.transition = 'transform .9s cubic-bezier(.16,1,.3,1), opacity .9s'; t.style.transform = 'translateY(70%) rotate(3deg)'; t.style.opacity = '0'; setTimeout(() => t.remove(), 900); });
  const t = document.createElement('div'); t.className = 'ticket'; t.innerHTML = ticketHTML(o);
  out.appendChild(t);
  requestAnimationFrame(() => requestAnimationFrame(() => { t.style.transition = 'transform 1s steps(14)'; t.style.transform = 'translateY(0)'; }));
}
function renderJobs() {
  const q = $('#jobQueue'); if (!q) return;
  q.innerHTML = S.printer.jobs.length ? S.printer.jobs.map(n => `<span class="job">job #${n} ${S.printer.on ? 'queued' : 'waiting'}</span>`).join('') : `<span class="muted" style="font-size:.74rem">print_jobs queue empty · ${BRIDGE[S.printer.bridge]}</span>`;
}
function renderKitchen() {
  const list = $('#kitchenQueue'); if (!list) return;
  const live = S.orders.filter(o => !['cancelled', 'delivered', 'rejected'].includes(o.status));
  const pend = live.filter(o => !o.printed && !S.printer.jobs.includes(o.n));
  $('#batchCount').textContent = `(${pend.length})`;
  $('#batchPrint').disabled = !pend.length;
  const groups = {};
  live.slice().sort((a, b) => a.slot - b.slot || a.n - b.n).forEach(o => (groups[o.slot] = groups[o.slot] || []).push(o));
  list.innerHTML = Object.keys(groups).map(t => {
    const pack = +t - 50;
    return `<div class="kslot"><div class="kslot__h"><span>Delivery <b>${T(+t)}</b></span><span>plate &amp; pack ≈ ${T(pack)}</span></div>${groups[t].map(o => {
      const st = S.printer.jobs.includes(o.n) ? (S.printer.on ? ['print', 'printing'] : ['queued', 'queued · offline']) : !o.printed ? ['pend', 'not printed'] : o.status === 'pend' ? ['print', 'printed'] : ['bag', { bag: 'in bag', route: 'on route', arrived: 'at door' }[o.status]];
      return `<div class="korder ${o._new ? 'new' : ''}"><span class="korder__n">#${o.n}</span><div class="korder__d"><b>${o.items.map(i => i.qty + '× ' + i.name).join(', ')}</b><span>${o.zone} · ${o.pay.toUpperCase()}${o.notes ? ' · <span class="notes">' + esc(o.notes) + '</span>' : ''}</span></div><span class="kst kst--${st[0]}">${st[1]}</span></div>`;
    }).join('')}</div>`;
  }).join('');
  live.forEach(o => delete o._new);
  const on = S.printer.on;
  $('#printerStatus').textContent = on ? `● Printer online · ${BRIDGE[S.printer.bridge]}` : '● Printer offline · jobs are held';
  $('#printerStatus').classList.toggle('off', !on);
  $('#printerLed').classList.toggle('off', !on);
  $('#togglePrinter').textContent = on ? 'Disconnect printer' : 'Reconnect printer';
  renderJobs();
}
function bindKitchen() {
  $('#batchPrint').addEventListener('click', () => {
    const pend = S.orders.filter(o => !['cancelled', 'delivered', 'rejected'].includes(o.status) && !o.printed && !S.printer.jobs.includes(o.n)).sort((a, b) => a.slot - b.slot || a.n - b.n);
    pend.forEach(o => S.printer.jobs.push(o.n));
    toast(`${pend.length} pre-orders queued, sorted by delivery time`, '🖨');
    renderKitchen(); pump();
  });
  $('#autoPrint').addEventListener('change', e => { S.printer.auto = e.target.checked; toast(e.target.checked ? 'Auto-print ON: new orders print instantly' : 'Auto-print OFF: new orders wait for batch', '⚙'); });
  $('#simIncoming').addEventListener('click', () => simIncoming(true));
  $('#bridgeSel').addEventListener('change', e => { S.printer.bridge = e.target.value; toast(`Bridge switched to ${BRIDGE[e.target.value]}. Same template, no code change.`, '🔁'); renderKitchen(); });
  $('#togglePrinter').addEventListener('click', () => {
    S.printer.on = !S.printer.on;
    toast(S.printer.on ? 'Printer reconnected. Flushing queued jobs' : 'Printer disconnected. New jobs will wait in the queue', S.printer.on ? '✓' : '⚠');
    renderKitchen(); pump();
  });
}
const NAMES = ['Paola Gutiérrez', 'Miguel Castillo', 'Daniela Ruiz', 'César Palacios', 'Fiorella León', 'Kevin Alarcón', 'Milagros Ponce', 'Hugo Benites', 'Gabriela Soto', 'Álvaro Medina'];
function simIncoming(manual) {
  const m = mode();
  if (m === 'closed' || m === 'noshift') { if (manual) toast('Store is closed at this simulated time. Move the clock.', '⏱'); return; }
  const av = DISHES.filter(d => dishAvail(d) > 0);
  const slots = SLOTS.filter(slotOpen);
  if (!av.length || !slots.length) { if (manual) toast('No stock or no free slots', '⚠'); return; }
  const d = av[Math.floor(Math.random() * av.length)];
  const pays = ['yape', 'plin', 'card'].filter(p => S.cfg.pay[p]); if (cashOK()) pays.push('cash', 'cash');
  const pay = pays[Math.floor(Math.random() * pays.length)];
  const price = linePrice(d); const total = pay === 'card' ? +(price * (1 + S.cfg.surcharge / 100)).toFixed(2) : price;
  const bill = pay === 'cash' ? [20, 50].find(b => b >= total) : null;
  const o = placeOrder({
    name: NAMES[Math.floor(Math.random() * NAMES.length)], phone: '+51 9•• ••• ' + (100 + Math.floor(Math.random() * 899)), zone: ZONES[Math.floor(Math.random() * 4)], addr: 'Lima Norte',
    items: [{ id: d.id, name: d.name, price, qty: 1 }], total, slot: slots[Math.floor(Math.random() * Math.min(3, slots.length))], pay, bill, change: bill ? bill - total : 0,
    notes: ['', '', 'Sin ají', 'Sin cebolla', 'Extra arroz'][Math.floor(Math.random() * 5)], doc: Math.random() < .3 ? { type: 'boleta', id: String(40000000 + Math.floor(Math.random() * 9999999)), rs: 'Cliente' } : null
  });
  if (o) { o._new = true; if (manual) toast(`New order #${o.n} · ${d.name} · ${o.zone}`, '🔔'); }
  renderAll();
}

/* =========================================================
   DRIVER APP (Moto 1 · Jorge)
   ========================================================= */
const FLOW = ['pend', 'bag', 'route', 'arrived', 'delivered'];
let waitTimer = null;
function drvOrders() {
  const mine = S.orders.filter(o => o.driver === 'M1' && !['cancelled'].includes(o.status));
  mine.forEach(o => { if (!S.drvSeq.includes(o.n)) S.drvSeq.push(o.n); });
  const zoneRank = { Norte: 0, Oeste: 1, Este: 2, Sur: 3 };
  const active = mine.filter(o => !['delivered', 'rejected'].includes(o.status));
  const manual = S.drvSeq.filter(n => active.some(o => o.n === n));
  const ordered = manual.map(n => active.find(o => o.n === n));
  if (!S._manualOrder) ordered.sort((a, b) => a.slot - b.slot || zoneRank[a.zone] - zoneRank[b.zone]);
  return { active: ordered, done: mine.filter(o => ['delivered', 'rejected'].includes(o.status)) };
}
function renderDriver() {
  const root = $('#drvApp'); if (!root) return;
  const sc = root.querySelector('.app__scroll'); const top = sc ? sc.scrollTop : 0;
  const { active, done } = drvOrders();
  const cash = done.filter(o => o.pay === 'cash' && o.status === 'delivered');
  let h = `<div class="app__scroll"><div class="drv-top"><div><b>Hola, Jorge</b><span>Moto 1 · turno ${T(S.drivers[0].from)}–${T(S.drivers[0].to)}</span></div><span class="gps">GPS en vivo</span></div>
  <div class="drv-map"><svg viewBox="0 0 300 120"><rect width="300" height="120" fill="#1d1915"/>${[20, 50, 80, 110].map(y => `<path d="M0 ${y} Q150 ${y + 14} 300 ${y - 6}" stroke="#2a2520" stroke-width="5" fill="none"/>`).join('')}${[40, 120, 200, 260].map(x => `<path d="M${x} 0 L${x + 16} 120" stroke="#2a2520" stroke-width="4"/>`).join('')}
  <polyline points="150,60 ${active.map((o, i) => `${60 + i * 60 + (o.n % 7) * 4},${20 + (o.n * 37) % 80}`).join(' ')}" fill="none" stroke="${S.cfg.accent}" stroke-width="2.5" stroke-dasharray="5 4"/>
  <circle cx="150" cy="60" r="7" fill="#fff"/><circle cx="150" cy="60" r="3.5" fill="#0d0b09"/>
  ${active.map((o, i) => `<g><circle cx="${60 + i * 60 + (o.n % 7) * 4}" cy="${20 + (o.n * 37) % 80}" r="9" fill="${o.pay === 'cash' ? S.cfg.accent : '#3fa66b'}"/><text x="${60 + i * 60 + (o.n % 7) * 4}" y="${24 + (o.n * 37) % 80}" font-size="10" font-weight="800" text-anchor="middle" fill="#0d0b09">${i + 1}</text></g>`).join('')}</svg></div>
  <div class="sect-t" style="color:#8a8176"><span>Ruta sugerida · ${active.length} paradas</span><span>GPS + historial</span></div>`;
  if (!active.length) h += `<p style="font-size:12px;color:#a39b8f;padding:10px 0">No active orders. Place one in the customer app, or assign some from the manager map.</p>`;
  active.forEach((o, i) => {
    const si = FLOW.indexOf(o.status);
    const wa = encodeURIComponent(o.status === 'arrived' ? `Hola ${o.name.split(' ')[0]}, soy Jorge de Darkkit. ¡Estoy en tu puerta con tu pedido #${o.n}!` : `Hola ${o.name.split(' ')[0]}, soy Jorge de Darkkit. Tu pedido #${o.n} va en camino, llego en ~10 min.`);
    const next = { pend: ['bag', 'Cargado en mochila'], bag: ['route', 'Yendo a este punto'], route: ['arrived', 'Llegué al punto'], arrived: ['delivered', 'Entregado ✓'] }[o.status];
    h += `<div class="dorder ${o.pay !== 'cash' ? 'prepaid' : ''} ${i === 0 ? 'active' : ''}">
      <div class="dorder__h"><div><b>${i + 1}. #${o.n} · ${esc(o.name)}</b><span>${esc(o.addr)} · Zona ${o.zone} · ${T(o.slot)}</span></div><span class="dpill ${o.pay === 'cash' ? 'cash' : 'paid'}">${o.pay === 'cash' ? 'COBRAR ' + S$(o.total) : 'PAGADO · entregar'}</span></div>
      ${o.pay === 'cash' ? `<div class="vuelto"><span>Vuelto a llevar<br><small style="font-weight:600">paga con S/ ${o.bill}</small></span><b>${S$(o.change)}</b></div>` : ''}
      <div class="steps">${FLOW.slice(1).map((s, k) => `<i class="${si > k ? 'on' : ''}"></i>`).join('')}</div>
      <div class="dact">${next ? `<button class="primary" data-go="${o.n}" data-to="${next[0]}">${next[1]}</button>` : ''}
        <a class="wa" href="https://wa.me/?text=${wa}" target="_blank" rel="noopener">WhatsApp (wa.me)</a>
        ${o.status === 'arrived' ? `<button data-wait="${o.n}">${o.waitStart != null ? 'Cliente salió' : 'Cliente demora'}</button>` : `<button data-up="${o.n}" ${i === 0 ? 'disabled' : ''}>↑ Mover parada</button>`}
        ${o.status === 'arrived' && o.pay === 'cash' ? `<button data-yape="${o.n}">Cambió a Yape 📷</button><button class="warn" data-reject="${o.n}">Rechazo en puerta</button>` : ''}
      </div>${o.waitStart != null || o.wait ? `<div class="timer">⏱ espera: ${fmtWait(o)}</div>` : ''}</div>`;
  });
  if (done.length) {
    h += `<div class="sect-t" style="color:#8a8176"><span>Entregados hoy</span><span>efectivo ${S$(cash.reduce((a, o) => a + o.total, 0))}</span></div>`;
    done.slice(-4).reverse().forEach(o => h += `<div class="dorder done"><div class="dorder__h"><div><b>#${o.n} · ${esc(o.name)}</b><span>${o.status === 'rejected' ? 'Rechazado en puerta' : 'Entregado'}${o.yapeDoor ? ' · cambió a Yape' : ''}${o.wait ? ' · esperó ' + fmtWait(o) : ''}</span></div><span class="dpill ${o.pay === 'cash' ? 'cash' : 'paid'}">${o.pay.toUpperCase()}</span></div></div>`);
  }
  h += `</div>`;
  root.innerHTML = h;
  root.querySelector('.app__scroll').scrollTop = top;
}
function fmtWait(o) { const s = o.wait + (o.waitStart != null ? Math.floor((Date.now() - o.waitStart) / 1000) : 0); return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; }
function bindDriver() {
  $('#drvApp').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const ds = b.dataset; const o = S.orders.find(x => x.n === +(ds.go || ds.wait || ds.up || ds.yape || ds.reject)); if (!o) return;
    if (ds.go) {
      if (o.waitStart != null) { o.wait += Math.floor((Date.now() - o.waitStart) / 1000); o.waitStart = null; }
      o.status = ds.to;
      if (ds.to === 'bag') o.printed = true;
      const msg = { bag: `#${o.n} loaded in bag`, route: `#${o.n} on the way. Customer notified`, arrived: `#${o.n} at the door. Customer notified`, delivered: `#${o.n} delivered${o.pay === 'cash' ? ' · ' + S$(o.total) + ' in cash' : ''}` }[ds.to];
      toast(msg, { bag: '🎒', route: '🛵', arrived: '📍', delivered: '✓' }[ds.to]);
      if (o.mine && ds.to === 'route') setTimeout(() => toast('Customer app: "Tu repartidor está en camino"', '📱'), 700);
      if (o.mine && ds.to === 'arrived') setTimeout(() => toast('Customer app: "Repartidor en puerta"', '📱'), 700);
    } else if (ds.wait) {
      if (o.waitStart == null) { o.waitStart = Date.now(); toast('Customer-delay timer started (wait time is logged)', '⏱'); }
      else { o.wait += Math.floor((Date.now() - o.waitStart) / 1000); o.waitStart = null; }
    } else if (ds.up) {
      S._manualOrder = true;
      const { active } = drvOrders(); const ids = active.map(x => x.n); const i = ids.indexOf(o.n);
      if (i > 0) { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; S.drvSeq = ids.concat(S.drvSeq.filter(n => !ids.includes(n))); toast('Route reordered by the rider', '↕'); }
    } else if (ds.yape) {
      o.yapeDoor = true; o.pay = 'yape'; o.change = 0; o.status = 'delivered';
      toast(`#${o.n}: switched to Yape at door. Photo saved, excluded from cash`, '📷');
    } else if (ds.reject) {
      o.status = 'rejected'; release(o.items);
      if (o.mine) { S.me.cashBlocked = true; toast('Rejected on cash → this customer must prepay from now on', '⛔'); }
      else toast(`#${o.n} rejected at door. Customer restricted to prepaid`, '⛔');
    }
    renderAll();
  });
  setInterval(() => { if (S.orders.some(o => o.waitStart != null)) renderDriver(); }, 1000);
}

/* =========================================================
   MANAGER PANEL
   ========================================================= */
function renderManager() {
  renderMap(); renderZoneList(); renderCash(); renderInvoice(); renderDemand();
}
let mapBuilt = false;
function buildMapBase() {
  const svg = $('#map');
  let g = `<defs><pattern id="blk" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#efe8dc"/><rect x="3" y="3" width="34" height="34" rx="4" fill="#e6ddcf"/></pattern></defs>
  <rect width="800" height="460" fill="url(#blk)"/>
  <path d="M0 0 L70 0 Q40 120 60 230 Q85 340 30 460 L0 460Z" fill="#c9d8d6"/>
  <text x="18" y="250" font-size="11" fill="#7d9391" font-weight="700" transform="rotate(-90 18 250)" letter-spacing="3">OCÉANO PACÍFICO</text>
  <path d="M80 140 Q400 110 790 170" stroke="#fff" stroke-width="12" fill="none"/><path d="M80 320 Q420 300 790 350" stroke="#fff" stroke-width="12" fill="none"/>
  <path d="M300 0 Q330 230 280 460" stroke="#fff" stroke-width="12" fill="none"/><path d="M540 0 Q500 240 560 460" stroke="#fff" stroke-width="10" fill="none"/>
  <path d="M400 0 L400 460 M70 232 L800 232" stroke="#b8741a" stroke-width="1.5" stroke-dasharray="6 6" opacity=".5"/>
  ${ZONES.map(z => `<text x="${z === 'Este' ? 735 : z === 'Oeste' ? 150 : ZPOS[z][0]}" y="${z === 'Norte' ? 30 : z === 'Sur' ? 445 : 340}" text-anchor="middle" font-family="Fraunces,serif" font-size="20" fill="#14110e" opacity=".55">${z}</text>`).join('')}
  <g id="mapZoneHL"></g><g id="mapPins"></g><g id="mapDrivers"></g>
  <g transform="translate(400 232)"><circle r="22" fill="#14110e"/><circle r="30" fill="none" stroke="#14110e" stroke-opacity=".25" stroke-width="2"><animate attributeName="r" values="22;44" dur="2s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".4;0" dur="2s" repeatCount="indefinite"/></circle><text y="5" text-anchor="middle" font-size="12" font-weight="800" fill="#e8b04a">SEDE</text></g>`;
  svg.innerHTML = g; mapBuilt = true;
}
function pinPos(o) { const [x, y] = ZPOS[o.zone]; return [x + (hash(o.n) - .5) * 170, y + (hash(o.n * 3) - .5) * 110]; }
function renderMap() {
  if (!mapBuilt) buildMapBase();
  const live = S.orders.filter(o => !['cancelled', 'delivered', 'rejected'].includes(o.status));
  const z = S.mgrZone;
  $('#mapZoneHL').innerHTML = z === 'Todas' ? '' : (() => { const r = { Norte: [70, 0, 730, 232], Sur: [70, 232, 730, 228], Este: [400, 0, 400, 460], Oeste: [70, 0, 330, 460] }[z]; return `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${S.cfg.accent}" opacity=".12"/>`; })();
  $('#mapPins').innerHTML = live.map(o => {
    const [x, y] = pinPos(o); const dim = z !== 'Todas' && o.zone !== z; const sel = S.mgrSel.has(o.n);
    const col = o.driver ? '#14110e' : '#d6452b';
    return `<g transform="translate(${x} ${y})" opacity="${dim ? .25 : 1}" style="cursor:pointer" data-pin="${o.n}"><path d="M0 0 C-10 -12 -12 -18 -12 -24 A12 12 0 1 1 12 -24 C12 -18 10 -12 0 0Z" fill="${col}" stroke="${sel ? S.cfg.accent : '#fff'}" stroke-width="${sel ? 4 : 2}"/><text y="-20" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff">${o.n % 1000}</text></g>`;
  }).join('');
}
let drvAnim = null, mapVisible = false;
function animateDrivers(ts) {
  const g = $('#mapDrivers');
  if (g && mapVisible) {
    const t = ts / 1000;
    g.innerHTML = S.drivers.filter(d => d.on).map((d, i) => {
      const zc = ZPOS[['Norte', 'Sur', 'Este'][i]];
      const x = 400 + (zc[0] - 400) * (.55 + .35 * Math.sin(t * .4 + i)), y = 232 + (zc[1] - 232) * (.55 + .35 * Math.sin(t * .4 + i)) + Math.cos(t * .7 + i) * 22;
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="14" fill="${S.cfg.accent}" opacity=".25"/><circle r="8" fill="${S.cfg.accent}" stroke="#14110e" stroke-width="2"/><text x="14" y="4" font-size="11" font-weight="800" fill="#14110e">${d.id}</text></g>`;
    }).join('');
  }
  drvAnim = requestAnimationFrame(animateDrivers);
}
function renderZoneList() {
  $('#zoneBtns').innerHTML = ['Todas', ...ZONES].map(z => `<button class="${S.mgrZone === z ? 'on' : ''}" data-zone="${z}">${z}</button>`).join('');
  const live = S.orders.filter(o => !['cancelled', 'delivered', 'rejected'].includes(o.status) && (S.mgrZone === 'Todas' || o.zone === S.mgrZone)).sort((a, b) => a.slot - b.slot);
  $('#zoneList').innerHTML = live.map(o => `<label class="zl"><input type="checkbox" data-sel="${o.n}" ${S.mgrSel.has(o.n) ? 'checked' : ''}><b>#${o.n}</b><span>${o.zone} · ${T(o.slot)}</span><em>${o.driver ? S.drivers.find(d => d.id === o.driver).name.split(' · ')[0] : 'unassigned'}</em></label>`).join('') || '<p class="muted">No orders in this zone.</p>';
  const sel = $('#assignDrv'); const v = sel.value;
  sel.innerHTML = S.drivers.map(d => `<option value="${d.id}">${d.name}</option>`).join(''); if (v) sel.value = v;
}
function renderCash() {
  const rows = S.drivers.map(d => {
    const del = S.orders.filter(o => o.driver === d.id && o.status === 'delivered');
    const cash = del.filter(o => o.pay === 'cash');
    const recv = cash.reduce((a, o) => a + (o.bill || o.total), 0), chg = cash.reduce((a, o) => a + o.change, 0), sales = cash.reduce((a, o) => a + o.total, 0);
    const yd = del.filter(o => o.yapeDoor);
    return { d, n: del.length, recv, chg, sales, yd: yd.reduce((a, o) => a + o.total, 0), exp: d.float + recv - chg };
  });
  const tot = k => rows.reduce((a, r) => a + r[k], 0);
  $('#cashPane').innerHTML = `<div class="cash-head"><div class="kpi"><span>Starting float</span><b>${S$(S.drivers.reduce((a, d) => a + d.float, 0))}</b></div><div class="kpi"><span>+ Bills received</span><b>${S$(tot('recv'))}</b></div><div class="kpi"><span>− Change given</span><b>${S$(tot('chg'))}</b></div><div class="kpi" style="background:#14110e;color:#f4efe6"><span style="color:#e8b04a">= Expected in cash</span><b>${S$(tot('exp'))}</b></div></div>
  <div class="tbl-wrap"><table class="tbl"><tr><th>Rider</th><th class="num">Delivered</th><th class="num">Float</th><th class="num">Bills received</th><th class="num">Change given</th><th class="num">Switched to Yape</th><th class="num">Expected cash</th><th></th></tr>
  ${rows.map(r => `<tr><td><b>${r.d.name}</b>${r.d.note ? `<br><small class="muted">${r.d.note}</small>` : ''}</td><td class="num">${r.n}</td><td class="num">${S$(r.d.float)}</td><td class="num">${S$(r.recv)}</td><td class="num">− ${S$(r.chg)}</td><td class="num">${S$(r.yd)}</td><td class="num"><b>${S$(r.exp)}</b></td><td class="ok">✓ balanced</td></tr>`).join('')}
  <tr class="tot"><td>Total</td><td class="num">${tot('n')}</td><td class="num">${S$(S.drivers.reduce((a, d) => a + d.float, 0))}</td><td class="num">${S$(tot('recv'))}</td><td class="num">− ${S$(tot('chg'))}</td><td class="num">${S$(tot('yd'))}</td><td class="num">${S$(tot('exp'))}</td><td></td></tr></table></div>
  <p class="muted" style="font-size:.82rem;margin-top:.8rem">Formula: starting float + cash collected − change given. Orders switched to Yape at the door are excluded and need a photo. Yape/Plin screenshots are audited after the shift, without blocking the kitchen.</p>`;
}
function renderInvoice() {
  const rows = S.orders.filter(o => o.doc && o.status !== 'cancelled').sort((a, b) => a.created - b.created);
  const pending = rows.filter(o => !o.emitted).length;
  $('#invBadge').textContent = pending;
  $('#invoicePane').innerHTML = `<div class="tbl-wrap"><table class="tbl"><tr><th>Time</th><th>Order</th><th>Type</th><th>DNI / RUC</th><th>Name / Company</th><th class="num">Amount</th><th>WhatsApp</th><th></th></tr>
  ${rows.map(o => `<tr><td>${o.created < 0 ? T(o.created + 1440) + '*' : T(o.created)}</td><td><b>#${o.n}</b></td><td>${o.doc.type === 'boleta' ? 'Boleta' : 'Factura'}</td><td style="font-family:var(--mono)">${esc(o.doc.id)}</td><td>${esc(o.doc.rs)}</td><td class="num">${S$(o.total)}</td><td style="font-family:var(--mono);font-size:.78rem">${esc(o.phone)}</td><td><button class="emit ${o.emitted ? 'done' : ''}" data-emit="${o.n}">${o.emitted ? 'Issued ✓' : 'Mark as issued'}</button></td></tr>`).join('')}</table></div>
  <p class="muted" style="font-size:.82rem;margin-top:.8rem">${pending} pending before the 15:00 close. No SUNAT integration: each branch issues the receipt externally, and this tab tracks which ones are done. (* = pre-order placed yesterday)</p>`;
}
function renderDemand() {
  const counts = {};
  S.orders.filter(o => o.status !== 'cancelled').forEach(o => o.items.forEach(i => counts[i.name] = (counts[i.name] || 0) + i.qty));
  const mult = { day: 1, week: 6, month: 26 }[S.demandRange];
  const base = { 'Ají de gallina': 9, 'Lomo saltado': 8, 'Lentejas + filete de pollo': 7, 'Ceviche clásico': 5, 'Tallarines rojos': 4, 'Arroz chaufa': 4, 'Bowl de quinua': 2 };
  const all = {}; Object.keys(base).forEach(k => all[k] = base[k] * mult + (counts[k] || 0)); Object.keys(counts).forEach(k => { if (!(k in all)) all[k] = counts[k]; });
  const top = Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, 7); const max = top[0][1];
  const log = S.soldLog.length ? S.soldLog : [{ dish: 'Costillas BBQ (yesterday)', t: 742 }, { dish: 'Ceviche clásico (yesterday)', t: 768 }];
  $('#demandPane').innerHTML = `<div class="seg">${[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => `<button class="${S.demandRange === k ? 'on' : ''}" data-range="${k}">${l}</button>`).join('')}</div>
  <div class="demand"><div>${top.map(([n, v]) => `<div class="bar-row"><span>${n}</span><div class="bar"><i style="width:${v / max * 100}%"></i></div><b>${v}</b></div>`).join('')}</div>
  <div class="soldout"><h5>Sold-out log (stock = 0)</h5>${log.slice(-6).reverse().map(l => `<div><span>${l.dish}</span><b>${T(l.t)}</b></div>`).join('')}<p class="muted" style="font-size:.78rem;margin-top:.7rem">Shows which dishes sell out first, to plan tomorrow's kitchen production.</p></div></div>`;
}
function bindManager() {
  $('#mgrTabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('#mgrTabs button').forEach(x => x.classList.toggle('on', x === b));
    $$('.panel .tab').forEach(t => t.classList.toggle('on', t.dataset.pane === b.dataset.tab));
  });
  $('#zoneBtns').addEventListener('click', e => { const b = e.target.closest('[data-zone]'); if (!b) return; S.mgrZone = b.dataset.zone; S.mgrSel = new Set(S.orders.filter(o => !['cancelled', 'delivered', 'rejected'].includes(o.status) && b.dataset.zone !== 'Todas' && o.zone === b.dataset.zone && !o.driver).map(o => o.n)); renderMap(); renderZoneList(); });
  $('#zoneList').addEventListener('change', e => { const n = +e.target.dataset.sel; e.target.checked ? S.mgrSel.add(n) : S.mgrSel.delete(n); renderMap(); });
  $('#map').addEventListener('click', e => { const g = e.target.closest('[data-pin]'); if (!g) return; const n = +g.dataset.pin; S.mgrSel.has(n) ? S.mgrSel.delete(n) : S.mgrSel.add(n); renderMap(); renderZoneList(); });
  $('#assignBtn').addEventListener('click', () => {
    if (!S.mgrSel.size) { toast('Select orders on the map or in the list first', '☝'); return; }
    const id = $('#assignDrv').value, d = S.drivers.find(x => x.id === id);
    S.mgrSel.forEach(n => { const o = S.orders.find(x => x.n === n); if (o) o.driver = id; });
    toast(`${S.mgrSel.size} order(s) batched to ${d.name}${id === 'M1' ? '. Check the driver app' : ''}`, '🛵');
    S.mgrSel.clear(); renderAll();
  });
  $('#invoicePane').addEventListener('click', e => { const b = e.target.closest('[data-emit]'); if (!b) return; const o = S.orders.find(x => x.n === +b.dataset.emit); o.emitted = !o.emitted; renderInvoice(); });
  $('#demandPane').addEventListener('click', e => { const b = e.target.closest('[data-range]'); if (!b) return; S.demandRange = b.dataset.range; renderDemand(); });
}

/* =========================================================
   ADMIN (config → everything)
   ========================================================= */
function renderAdmin() {
  const c = S.cfg;
  $('#adminPanel').innerHTML = `
  <div class="agroup"><h5>Brand identity</h5>
    <div class="arow"><span>Platform name<small>shown in apps, tickets &amp; this page</small></span><input type="text" data-cfg="brand" value="${esc(c.brand)}" maxlength="18"></div>
    <div class="arow"><span>Main colour<small>try it: the whole site recolours</small></span><input type="color" data-cfg="accent" value="${c.accent}"></div></div>
  <div class="agroup"><h5>Shifts (N per day)</h5><div class="shifts">${Object.keys(c.shifts).map(s => `<button class="shift ${c.shifts[s] ? 'on' : ''}" data-shift="${s}"><i></i>${s === 'Desayuno' ? 'Breakfast' : s === 'Almuerzo' ? 'Lunch' : 'Dinner'}</button>`).join('')}</div><p class="muted" style="font-size:.76rem;margin-top:.5rem">Phase 1: only Lunch is active. The others are ready in the database.</p></div>
  <div class="agroup"><h5>Hours &amp; windows</h5>
    <div class="arow"><span>Cash on delivery from</span><input type="time" data-time="cashFrom" value="${T(c.cashFrom)}"></div>
    <div class="arow"><span>Fast mode (~30 min) from</span><input type="time" data-time="fastFrom" value="${T(c.fastFrom)}"></div>
    <div class="arow"><span>Close orders at</span><input type="time" data-time="closeAt" value="${T(c.closeAt)}"></div>
    <div class="arow"><span>Publish tomorrow's menu (pre-order)</span><input type="time" data-time="preventaStart" value="${T(c.preventaStart)}"></div>
    <div class="arow"><span>Kitchen cutoff<small>customers can cancel before this time</small></span><input type="time" data-time="cutoff" value="${T(c.cutoff)}"></div></div>
  <div class="agroup"><h5>Riders &amp; slot capacity</h5>
    <div class="arow"><span>Max orders per 30-min slot, per rider<small>commercial limit shown in the app</small></span><input type="number" min="1" max="30" data-cfg="perDriver" value="${c.perDriver}"></div>
    <div class="drivers">${S.drivers.map(d => `<div class="drvrow"><label class="switch"><input type="checkbox" data-drv="${d.id}" ${d.on ? 'checked' : ''}><span></span></label><span>${d.name}<br><small>${T(d.from)}–${T(d.to)}${d.note ? ' · ' + d.note : ''}</small></span></div>`).join('')}</div>
    <div class="cap-note" id="capNote"></div></div>
  <div class="agroup"><h5>Payments</h5>
    ${[['yape', 'Yape'], ['plin', 'Plin'], ['card', 'Card'], ['cash', 'Cash on delivery']].map(([k, l]) => `<div class="arow"><span>${l}</span><label class="switch"><input type="checkbox" data-pay="${k}" ${c.pay[k] ? 'checked' : ''}><span></span></label></div>`).join('')}
    <div class="arow"><span>Card surcharge %</span><input type="number" min="0" max="10" step="0.5" data-cfg="surcharge" value="${c.surcharge}"></div>
    <div class="arow"><span>Bill options for change</span><div class="billchips">${Object.keys(c.bills).map(b => `<button class="${c.bills[b] ? 'on' : ''}" data-billc="${b}">S/${b}</button>`).join('')}</div></div></div>`;
  renderCapNote();
}
function renderCapNote() {
  const el = $('#capNote'); if (!el) return;
  el.innerHTML = 'Live capacity: ' + SLOTS.map(t => `${T(t)} <b>${slotCap(t)}</b>`).join(' · ') + '<br><span class="muted">Turning a rider on or off recalculates the slots in the app right away.</span>';
}
function applyBrand() {
  $$('[data-brand]').forEach(e => e.textContent = S.cfg.brand);
  const a = S.cfg.accent; const r = parseInt(a.slice(1, 3), 16), g = parseInt(a.slice(3, 5), 16), b = parseInt(a.slice(5, 7), 16);
  const l = v => Math.round(v + (255 - v) * .35);
  document.documentElement.style.setProperty('--gold', a);
  document.documentElement.style.setProperty('--gold2', `rgb(${l(r)},${l(g)},${l(b)})`);
}
function bindAdmin() {
  const p = $('#adminPanel');
  p.addEventListener('input', e => {
    const t = e.target, ds = t.dataset;
    if (ds.cfg === 'brand') { S.cfg.brand = t.value || 'Appmas'; applyBrand(); renderCustomer(); }
    else if (ds.cfg === 'accent') { S.cfg.accent = t.value; applyBrand(); renderMap(); }
  });
  p.addEventListener('change', e => {
    const t = e.target, ds = t.dataset;
    if (ds.time && t.value) { S.cfg[ds.time] = P(t.value); toast('Rule updated. All apps use it now', '⚙'); }
    else if (ds.cfg === 'perDriver') S.cfg.perDriver = Math.max(1, +t.value || 1);
    else if (ds.cfg === 'surcharge') S.cfg.surcharge = Math.max(0, +t.value || 0);
    else if (ds.drv) { S.drivers.find(d => d.id === ds.drv).on = t.checked; toast('Slot capacity recalculated', '🛵'); }
    else if (ds.pay) S.cfg.pay[ds.pay] = t.checked;
    else return;
    renderCapNote(); renderAll(false);
  });
  p.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.shift) { S.cfg.shifts[b.dataset.shift] = !S.cfg.shifts[b.dataset.shift]; b.classList.toggle('on'); toast(`${b.textContent.trim()} shift ${S.cfg.shifts[b.dataset.shift] ? 'enabled' : 'disabled'}`, '⚙'); }
    if (b.dataset.billc) { S.cfg.bills[b.dataset.billc] = !S.cfg.bills[b.dataset.billc]; b.classList.toggle('on'); }
    renderAll(false);
  });
}

/* =========================================================
   CLOCK
   ========================================================= */
function renderClock() {
  $('#clockTime').textContent = T(S.time);
  $('#clockMode').textContent = MODE_LABEL[mode()];
  $('#clockRange').value = S.time;
  $$('#rulesList li').forEach(li => li.classList.toggle('on', li.dataset.rule === mode()));
}
function bindClock() {
  const r = $('#clockRange');
  r.addEventListener('input', () => { S.time = +r.value; renderAll(); });
  let iv = null;
  $('#clockPlay').addEventListener('click', e => {
    if (iv) { clearInterval(iv); iv = null; e.currentTarget.textContent = '▶'; return; }
    e.currentTarget.textContent = '❚❚';
    iv = setInterval(() => { S.time = S.time >= 1140 ? 360 : S.time + 15; renderAll(); }, 700);
  });
}

/* =========================================================
   RENDER ALL
   ========================================================= */
function renderAll() {
  renderClock(); renderCustomer(); renderInventory(); renderKitchen(); renderDriver(); renderManager(); renderCapNote();
}

/* =========================================================
   MOTION / FILM LAYER
   ========================================================= */
function buildMarquee() {
  const items = ['aji', 'lomo', 'ceviche', 'len-fil', 'quinua', 'tallarin', 'costilla', 'chaufa'].map(id => DMAP[id]);
  const one = items.map(d => `<span class="mq-item"><img src="${U(d.img, 180)}" alt="" loading="lazy">${d.name} <small>S/ ${linePrice(d)}</small></span><span class="mq-sep">✦</span>`).join('');
  $('#marquee').innerHTML = one + one;
}
function splitWords(el) {
  const walk = node => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return;
          if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
          const o = document.createElement('span'); o.className = 'sw'; const i = document.createElement('span'); i.textContent = w; o.appendChild(i); frag.appendChild(o);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        if (n.tagName === 'EM') { const o = document.createElement('span'); o.className = 'sw'; n.replaceWith(o); const i = document.createElement('span'); i.appendChild(n); o.appendChild(i); }
        else walk(n);
      }
    });
  };
  walk(el);
}
function lazyVideos() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) {
      if (!v.src && v.dataset.src) { v.src = v.dataset.src; }
      const p = v.play(); if (p) p.catch(() => {});
    } else v.pause();
  }), { rootMargin: '200px' });
  $$('video[data-src]').forEach(v => io.observe(v));
  const hv = $('#heroVideo');
  new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? hv.play().catch(() => {}) : hv.pause())).observe(hv);
  const mio = new IntersectionObserver(es => es.forEach(e => mapVisible = e.isIntersecting));
  mio.observe($('#map'));
}
function cursorFx() {
  if (matchMedia('(hover:none)').matches) return;
  const c = $('#cursor'); let x = 0, y = 0, cx = 0, cy = 0;
  addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; c.style.opacity = 1; });
  (function loop() { cx += (x - cx) * .2; cy += (y - cy) * .2; c.style.transform = `translate(${cx}px,${cy}px) translate(-50%,-50%)`; requestAnimationFrame(loop); })();
  document.addEventListener('mouseover', e => c.classList.toggle('big', !!e.target.closest('a,button,.rcard,.idish,.scene')));
  $$('.magnetic').forEach(b => {
    b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener('mouseleave', () => b.style.transform = '');
  });
  $$('.tilt').forEach(w => {
    const ph = w.querySelector('.phone');
    w.addEventListener('mousemove', e => { const r = w.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5; ph.style.transform = `rotateY(${px * 10}deg) rotateX(${-py * 8}deg)`; });
    w.addEventListener('mouseleave', () => ph.style.transform = '');
  });
}
function navFx(lenis) {
  const nav = $('#nav'); let last = 0;
  const links = $$('.nav__links a');
  const secs = links.map(a => $(a.getAttribute('href')));
  const onScroll = y => {
    nav.classList.toggle('scrolled', y > 40);
    const cz = $('#customer'), az = $('#arch');
    if (cz && az) $('#clock').classList.toggle('inzone', cz.getBoundingClientRect().top < innerHeight * .6 && az.getBoundingClientRect().top > innerHeight * .5);
    nav.classList.toggle('hide', y > last && y > 600 && !$('#mnav').classList.contains('on'));
    last = y;
    let cur = -1; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .4) cur = i; });
    links.forEach((a, i) => a.classList.toggle('on', i === cur));
  };
  if (lenis) lenis.on('scroll', e => onScroll(e.scroll)); else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
  $('#burger').addEventListener('click', () => { $('#burger').classList.toggle('on'); $('#mnav').classList.toggle('on'); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); const t = id === '#top' ? 0 : $(id); if (t === null) return;
    e.preventDefault(); $('#burger').classList.remove('on'); $('#mnav').classList.remove('on');
    if (lenis) lenis.scrollTo(t, { duration: 1.6, offset: id === '#top' ? 0 : -10 }); else (t === 0 ? scrollTo({ top: 0, behavior: 'smooth' }) : t.scrollIntoView({ behavior: 'smooth' }));
  }));
}

function motion() {
  const hasG = window.gsap && window.ScrollTrigger;
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true, wheelMultiplier: .95 });
    if (hasG) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })();
  }
  navFx(lenis);
  /* prevent page scroll hijack inside device screens */
  $$('.app, .kq__list, .zone-list').forEach(el => el.setAttribute('data-lenis-prevent', ''));

  if (!hasG) { $('#loader').remove(); document.body.classList.remove('loading'); $('#clock').classList.add('show'); return; }
  gsap.registerPlugin(ScrollTrigger);

  /* split headings */
  $$('.split').forEach(splitWords);

  /* ---- intro film ---- */
  const tl = gsap.timeline();
  tl.to('.loader__word span', { y: 0, duration: 1, stagger: .06, ease: 'expo.out' })
    .to('.loader__bar i', { width: '100%', duration: .9, ease: 'power2.inOut' }, '<.2')
    .to('.loader__word span', { y: '-110%', duration: .7, stagger: .03, ease: 'expo.in' }, '+=.15')
    .to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut', onComplete: () => { $('#loader').remove(); document.body.classList.remove('loading'); } }, '-=.25')
    .fromTo('.hero__media video', { scale: 1.35 }, { scale: 1.12, duration: 2.4, ease: 'expo.out' }, '<')
    .to('.hero__title .line > span', { y: 0, duration: 1.4, stagger: .12, ease: 'expo.out' }, '<.25')
    .fromTo('.hero__eyebrow, .hero__lede, .hero__ctas, .hero__stats > div', { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: .08, ease: 'expo.out' }, '<.4')
    .add(() => { $('#clock').classList.add('show'); countUp(); }, '<.3');
  document.body.classList.add('loading');

  /* ---- hero scroll: camera push + letterbox ---- */
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
    .to('.hero__media', { yPercent: 25, scale: 1.08, ease: 'none' }, 0)
    .to('.hero__content', { yPercent: -30, opacity: 0, ease: 'none' }, 0)
    .to('.hero__stats', { opacity: 0, y: -40, ease: 'none' }, 0)
    .to('.hero__letterbox--t', { yPercent: -100, ease: 'none' }, 0)
    .to('.hero__letterbox--b', { yPercent: 100, ease: 'none' }, 0);

  /* ---- split heading reveal ---- */
  $$('.split').forEach(h => gsap.fromTo(h.querySelectorAll('.sw > span'), { yPercent: 115, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: .045, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%' } }));

  /* ---- manifesto word scrub ---- */
  const man = $('.manifesto'); splitWords(man);
  const words = $$('.sw', man); words.forEach(w => w.classList.add('w'));
  gsap.to(words, { opacity: 1, stagger: .05, ease: 'none', scrollTrigger: { trigger: man, start: 'top 80%', end: 'bottom 45%', scrub: true } });

  /* ---- parallax + clip reveals ---- */
  $$('.parallax').forEach(f => {
    gsap.fromTo(f, { clipPath: 'inset(18% 10% 18% 10% round 22px)' }, { clipPath: 'inset(0% 0% 0% 0% round 22px)', ease: 'expo.out', duration: 1.6, scrollTrigger: { trigger: f, start: 'top 88%' } });
    gsap.to(f.querySelector('img'), { yPercent: +f.dataset.speed, scale: 1.05, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  gsap.fromTo('.intro__facts > div', { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: .12, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.intro__facts', start: 'top 85%' } });

  /* ---- 3D ring (5 roles × 2 for a full carousel) ---- */
  const ring = $('#ring');
  $$('.rcard', ring).forEach((c, i) => { const k = c.cloneNode(true); k.style.setProperty('--i', i + 5); k.setAttribute('aria-hidden', 'true'); ring.appendChild(k); }); const st = { r: 0 }; let auto = 0;
  ScrollTrigger.create({ trigger: '.roles', start: 'top bottom', end: 'bottom top', scrub: 1, onUpdate: s => st.r = s.progress * -320 });
  gsap.ticker.add(() => { auto -= .04; ring.style.transform = `rotateX(-8deg) rotateY(${st.r + auto}deg)`; });
  gsap.fromTo('.rcard', { opacity: 0 }, { opacity: 1, stagger: .12, duration: 1.4, ease: 'power2.out', scrollTrigger: { trigger: '.ring-stage', start: 'top 80%' } });

  /* ---- journey horizontal (desktop) ---- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 901px)', () => {
    const track = $('#journeyTrack');
    const dist = () => track.scrollWidth - (innerWidth - track.getBoundingClientRect().left) + innerWidth * .06;
    const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.journey', start: 'top top', end: () => '+=' + dist(), pin: '.journey__pin', scrub: 1, invalidateOnRefresh: true, anticipatePin: 1, onUpdate: s => $('#journeyBar').style.width = s.progress * 100 + '%' } });
    $$('.scene').forEach(sc => {
      gsap.fromTo(sc.querySelector('img,video'), { xPercent: 8 }, { xPercent: -8, ease: 'none', scrollTrigger: { trigger: sc, containerAnimation: tw, start: 'left right', end: 'right left', scrub: true } });
    });
  });
  mm.add('(max-width: 900px)', () => {
    $$('.scene').forEach(sc => gsap.fromTo(sc, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: sc, start: 'top 88%' } }));
  });

  /* ---- devices fly in with 3D ---- */
  $$('.device-wrap').forEach((w, i) => {
    gsap.fromTo(w.querySelector('.phone'), { rotateY: i % 2 ? 28 : -28, rotateX: 14, y: 120, opacity: .2 }, { rotateY: 0, rotateX: 0, y: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: w, start: 'top 95%', end: 'center 60%', scrub: 1 } });
  });
  gsap.fromTo('.tablet', { rotateX: 22, y: 100, scale: .92, transformPerspective: 1600 }, { rotateX: 0, y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.tablet', start: 'top 95%', end: 'top 35%', scrub: 1 } });
  gsap.fromTo('.panel', { y: 100, scale: .95 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.panel', start: 'top 95%', end: 'top 45%', scrub: 1 } });

  /* ---- stacked cards & lists ---- */
  [['.rules li', '.rules'], ['.mini-gallery img', '.mini-gallery'], ['.pot', '.inv__pots'], ['.idish', '.inv__dishes'], ['.acard', '.arch__cards'], ['.tl', '.timeline'], ['.pcard', '.plan__grid'], ['.agroup', '.admin'], ['.ticks li', '.ticks'], ['.drv-media > *', '.drv-media'], ['.admin-photos img', '.admin-photos']].forEach(([s, t]) => {
    if (!$(t)) return;
    gsap.fromTo(s, { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 1, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 88%' } });
  });
  $$('.lead, .eyebrow').filter(el => !el.closest('.hero')).forEach(el => gsap.fromTo(el, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%' } }));

  /* ---- architecture layers explode ---- */
  gsap.fromTo('.layer', { '--z': 0 }, { '--z': (i, el) => 4 - i, ease: 'none', stagger: 0, scrollTrigger: { trigger: '.stack3d', start: 'top 85%', end: 'center 45%', scrub: 1 } });
  gsap.to('.stack3d', { rotateZ: 6, ease: 'none', scrollTrigger: { trigger: '.arch', start: 'top bottom', end: 'bottom top', scrub: true } });

  /* ---- gallery drift ---- */
  $$('.gallery__row').forEach(r => gsap.fromTo(r, { x: r.dataset.dir > 0 ? '-25%' : '0%' }, { x: r.dataset.dir > 0 ? '0%' : '-25%', ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } }));

  /* ---- outro ---- */
  gsap.fromTo('.outro video', { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.outro', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  /* ---- kitchen bg ---- */
  gsap.fromTo('.kitchen__bg', { yPercent: -10 }, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '#kitchen', start: 'top bottom', end: 'bottom top', scrub: true } });

  addEventListener('load', () => ScrollTrigger.refresh());
}
function countUp() {
  $$('.count').forEach(el => {
    const to = +el.dataset.to;
    if (!window.gsap) { el.textContent = to; return; }
    const o = { v: 0 }; gsap.to(o, { v: to, duration: 2.2, ease: 'expo.out', onUpdate: () => el.textContent = Math.round(o.v) });
  });
}

/* ---------------- boot ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  buildMarquee();
  renderAdmin();
  bindCustomer(); bindInventory(); bindKitchen(); bindDriver(); bindManager(); bindAdmin(); bindClock();
  renderAll();
  lazyVideos();
  cursorFx();
  motion();
  requestAnimationFrame(animateDrivers);
  /* a new live order now and then, like a real lunch rush */
  setInterval(() => { if (!document.hidden && Math.random() < .6) simIncoming(false); }, 30000);
});
})();
