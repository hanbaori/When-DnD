'use strict';
(() => {
const DB = 'https://when-dnd-default-rtdb.europe-west1.firebasedatabase.app';
const KEEP_DAYS = 92;

const $ = s => document.querySelector(s);
const MON = ['Січень','Лютий','Березень','Квітень','Травень','Червень','Липень','Серпень','Вересень','Жовтень','Листопад','Грудень'];
const MONG = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const WD = ['Пн','Вт','Ср','Чт','Пт','Сб','Нд'];
const WDF = ['понеділок','вівторок','середа','четвер','пʼятниця','субота','неділя'];
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = k => { const [a, b, c] = k.split('-').map(Number); return new Date(a, b - 1, c); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
};

let tree = {}, P = {}, B = {};
let today; const setToday = () => { today = new Date(); today.setHours(0, 0, 0, 0); }; setToday();
let sel = key(today);
const h = location.hash.match(/^#d-(\d{4}-\d{2}-\d{2})$/); if (h) sel = h[1];
let view = parse(sel); view.setDate(1);
let me = store.get('fcal-me-id');
let room = store.get('wdnd-room');
let lost = false, armed = null, es = null, pruned = false, retry = null, choosing = false, multi = false, mS = 'no', toastT = null;
const narrow = matchMedia('(max-width: 899px)');

const url = p => DB + '/rooms/' + room + (p ? '/' + p : '') + '.json';
const ids = () => Object.keys(P).filter(id => P[id] && typeof P[id].n === 'string').sort((a, b) => P[a].n.localeCompare(P[b].n, 'uk'));
const nm = id => P[id] ? P[id].n : '';
const marks = k => { const b = B[k] || {}; return ids().filter(id => b[id]).map(id => ({ id, p: nm(id), s: b[id].s === 'maybe' ? 'maybe' : 'no', w: b[id].w || '' })); };
const level = ms => ms.some(x => x.s === 'no') ? 2 : ms.length ? 1 : 0;
const note = t => {
  const el = $('#toast');
  clearTimeout(toastT);
  if (!t) { el.classList.remove('on'); return; }
  el.textContent = t; el.classList.add('on');
  toastT = setTimeout(() => el.classList.remove('on'), t.endsWith('…') ? 15000 : 2600);
};
const myStatus = k => { const m = me && (B[k] || {})[me]; return m ? (m.s === 'maybe' ? 'maybe' : 'no') : 'free'; };
const press = (box, v) => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.s === v); };

function drawCal() {
  $('#month').textContent = MON[view.getMonth()] + ' ' + view.getFullYear();
  const y = view.getFullYear(), m = view.getMonth();
  const first = (view.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), tk = key(today);
  let out = WD.map(w => '<div class="wd" aria-hidden="true">' + w + '</div>').join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, m, d), k = key(dt), ms = marks(k), lv = level(ms);
    const no = ms.filter(x => x.s === 'no').length, mb = ms.length - no;
    out += '<button class="day l' + lv + (k === sel ? ' sel' : '') + (dt < today ? ' past' : '') + (k === tk ? ' today' : '') + (myStatus(k) !== 'free' ? ' mine' : '') + '" data-k="' + k + '" aria-label="' + d + ' ' + MONG[m] + ': не можуть ' + no + ', посмотрім ' + mb + '"' + (k === sel ? ' aria-current="date"' : '') + '><b>' + d + '</b><span>' + ms.map(x => '<i class="n ' + (x.s === 'no' ? 'no' : 'mb') + '"></i>' + esc(x.p)).join(', ') + '</span><em>' + (no ? '✕' + no + ' ' : '') + (mb ? '?' + mb : '') + '</em></button>';
  }
  $('#grid').innerHTML = out;
  $('#grid').classList.toggle('multi', multi);
}

function drawDay() {
  const dt = parse(sel), ms = marks(sel), lv = level(ms), all = ids().length;
  $('#dtitle').textContent = dt.getDate() + ' ' + MONG[dt.getMonth()] + ', ' + WDF[(dt.getDay() + 6) % 7];
  const no = ms.filter(x => x.s === 'no'), mb = ms.filter(x => x.s === 'maybe');
  const e = $('#dstat');
  e.textContent = !all ? 'Додай людей у компанію' : no.length ? 'Не можуть: ' + no.length + ' з ' + all : mb.length ? 'Під питанням: ' + mb.length : 'Усі вільні';
  e.className = 'stat l' + lv;
  const li = x => '<li><b>' + esc(x.p) + '</b>' + (x.w ? ' <span>— ' + esc(x.w) + '</span>' : '') + '</li>';
  $('#blist').innerHTML = (no.length ? '<li class="grp">Не можуть</li>' + no.map(li).join('') : '') + (mb.length ? '<li class="grp">Посмотрім</li>' + mb.map(li).join('') : '');
  const fr = ids().filter(id => !ms.some(x => x.id === id)).map(nm);
  $('#flist').textContent = ms.length && fr.length ? 'Вільні: ' + fr.join(', ') : '';
  const st = myStatus(sel);
  press($('#meseg'), me ? st : '');
  $('#meseg').hidden = !me;
  $('#pickme').hidden = !!me;
  $('#why').hidden = !me || st === 'free';
  if (me && document.activeElement !== $('#why')) $('#why').value = st === 'free' ? '' : ((B[sel] || {})[me].w || '');
}

function drawPeople() {
  const list = ids();
  $('#mebar').hidden = !me || choosing;
  $('#chooser').hidden = !!me && !choosing;
  $('#mename').textContent = nm(me);
  $('#pick').innerHTML = list.map(id => '<button class="chip" data-p="' + esc(id) + '"' + (id === me ? ' aria-pressed="true"' : '') + '>' + esc(nm(id)) + '</button>').join('');
  $('#ccount').textContent = list.length ? '(' + list.length + ')' : '';
  $('#chips').innerHTML = list.map(id => '<button class="chip' + (armed === id ? ' warn' : '') + '" data-p="' + esc(id) + '">' + (armed === id ? 'Прибрати ' + esc(nm(id)) + '?' : esc(nm(id))) + '</button>').join('');
}

function drawAll() { if (me && room && Object.keys(P).length && !P[me]) { me = null; store.set('fcal-me-id', null); } drawCal(); drawDay(); drawPeople(); }

function send(method, path, body) {
  const opt = { method };
  if (body !== undefined) opt.body = JSON.stringify(body);
  return fetch(url(path), opt).then(r => {
    if (r.status === 401 || r.status === 403) throw new Error('немає доступу');
    if (!r.ok) throw new Error('помилка ' + r.status);
    return r.json();
  });
}
const fail = e => note('Не вдалося зберегти: ' + (e && e.message || e));

function setMark(k, s, w, quiet) {
  if (!room || !me) return Promise.resolve();
  const p = 'busy/' + k + '/' + me;
  return (s === 'free' ? send('DELETE', p) : send('PUT', p, { s, w: (w || '').trim().slice(0, 80) })).then(() => { if (!quiet) note('Збережено'); }).catch(fail);
}

function setAt(parts, val) {
  if (!parts.length) { tree = val && typeof val === 'object' ? val : {}; return; }
  let o = tree;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!o[parts[i]] || typeof o[parts[i]] !== 'object') { if (val == null) return; o[parts[i]] = {}; }
    o = o[parts[i]];
  }
  const last = parts[parts.length - 1];
  if (val == null) delete o[last]; else o[last] = val;
}
const split = p => p.split('/').filter(Boolean);
function applyEvent(type, raw) {
  const d = JSON.parse(raw), base = split(d.path);
  if (type === 'put') setAt(base, d.data);
  else for (const k of Object.keys(d.data || {})) setAt(base.concat(split(k)), d.data[k]);
  P = tree.people || {}; B = tree.busy || {};
  drawAll();
}

function prune() {
  if (pruned) return;
  pruned = true;
  const cut = new Date(today); cut.setDate(cut.getDate() - KEEP_DAYS);
  const ck = key(cut), up = {};
  for (const k of Object.keys(B)) if (k < ck) for (const id of Object.keys(B[k] || {})) up['busy/' + k + '/' + id] = null;
  if (Object.keys(up).length) send('PATCH', '', up).catch(() => {});
}

function lock(on) { $('header').inert = on; $('main').inert = on; }
function gate(msg, bad) {
  const g = $('#gerr');
  g.textContent = msg; g.classList.toggle('bad', !!bad);
  $('#gbtn').disabled = false;
  $('#gate').hidden = false; lock(true);
  $('#code').focus();
}
function ungate() { $('#gate').hidden = true; lock(false); }

function forget(msg) {
  if (es) { es.close(); es = null; }
  room = null; store.set('wdnd-room', null);
  tree = {}; P = {}; B = {}; drawAll(); note('');
  gate(msg, true);
}

async function connect(fromStore) {
  clearTimeout(retry);
  if (es) { es.close(); es = null; }
  $('#gbtn').disabled = true; $('#gerr').classList.remove('bad'); $('#gerr').textContent = fromStore ? 'Завантажую…' : 'Перевіряю…';
  let r;
  try { r = await fetch(url('people') + '?shallow=true'); }
  catch (e) { gate('Немає звʼязку з базою. Перевір інтернет і натисни «Увійти».', true); return; }
  if (r.status === 401 || r.status === 403) { forget(fromStore ? 'Код змінився, введи новий.' : 'Невірний код.'); return; }
  if (!r.ok) { gate('База не відповідає (' + r.status + '). Спробуй ще раз.', true); return; }
  store.set('wdnd-room', room);
  ungate();
  es = new EventSource(url());
  es.addEventListener('put', e => { applyEvent('put', e.data); if (lost) { lost = false; note('Звʼязок відновлено'); } prune(); });
  es.addEventListener('patch', e => applyEvent('patch', e.data));
  es.addEventListener('cancel', () => connect(true));
  es.addEventListener('auth_revoked', () => connect(true));
  es.onerror = () => {
    if (!es) return;
    lost = true; note('Звʼязок втрачено, перепідключаюсь…');
    if (es.readyState === EventSource.CLOSED) { es.close(); es = null; retry = setTimeout(() => connect(true), 5000); }
  };
}

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function go(k, open) {
  sel = k;
  try { history.replaceState(null, '', '#d-' + k); } catch (e) {}
  const d = parse(k);
  if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) { view = d; view.setDate(1); }
  drawCal(); drawDay();
  if (open) openSheet();
}
function openSheet() {
  if (!narrow.matches) return;
  $('#sheetbg').hidden = false;
  $('#daybox').classList.add('open');
  setTimeout(() => $('#dtitle').focus({ preventScroll: true }), 50);
}
function closeSheet() {
  if (!$('#daybox').classList.contains('open')) return;
  $('#daybox').classList.remove('open');
  $('#sheetbg').hidden = true;
  const b = $('.day.sel'); if (b) b.focus({ preventScroll: true });
}
function setMulti(on) {
  multi = on; closeSheet();
  $('#multibar').hidden = !on; $('#multi').hidden = on;
  drawCal();
  if (on) { if (!me) { askMe(); return; } $('#multibar').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function askMe() {
  closeSheet(); choosing = true; drawPeople();
  $('#mebox').scrollIntoView({ block: 'start', behavior: 'smooth' });
  note('Спершу обери, хто ти');
}
function chooseMe(id) {
  me = id; choosing = false; store.set('fcal-me-id', me); drawAll();
  note('Привіт, ' + nm(me) + '!');
}

$('#grid').addEventListener('click', e => {
  const b = e.target.closest('.day'); if (!b) return;
  const k = b.dataset.k;
  if (multi) {
    if (!me) { askMe(); return; }
    const next = myStatus(k) === mS ? 'free' : mS;
    sel = k; setMark(k, next, '', true).then(() => note(next === 'free' ? 'Прибрано відмітку' : 'Відмічено'));
    return;
  }
  go(k, true);
});
$('#meseg').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !me) return;
  const s2 = b.dataset.s;
  press($('#meseg'), s2);
  $('#why').hidden = s2 === 'free';
  setMark(sel, s2, s2 === 'free' ? '' : $('#why').value);
});
$('#why').addEventListener('change', () => { const st = myStatus(sel); if (st !== 'free') setMark(sel, st, $('#why').value); });
$('#why').addEventListener('keydown', e => { if (e.key === 'Enter') $('#why').blur(); });
$('#pickme').addEventListener('click', askMe);
$('#sheetx').addEventListener('click', closeSheet);
$('#sheetbg').addEventListener('click', closeSheet);
$('#multi').addEventListener('click', () => setMulti(true));
$('#mdone').addEventListener('click', () => setMulti(false));
$('#mseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mS = b.dataset.s; press($('#mseg'), mS); });
$('#prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); drawCal(); });
$('#next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); drawCal(); });
$('#now').addEventListener('click', () => go(key(today)));
$('#chg').addEventListener('click', () => { choosing = true; drawPeople(); });
$('#pick').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) chooseMe(c.dataset.p); });
const addPerson = n => {
  n = n.trim().slice(0, 30); if (!n || !room) return Promise.reject(new Error(''));
  const ex = ids().find(id => nm(id).toLowerCase() === n.toLowerCase());
  if (ex) return Promise.resolve(ex);
  return send('POST', 'people', { n }).then(r => r.name);
};
$('#selfform').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#selfname').value.trim().slice(0, 30);
  addPerson(n).then(id => {
    $('#selfname').value = '';
    if (!P[id]) { tree.people = tree.people || {}; tree.people[id] = { n }; P = tree.people; }
    chooseMe(id);
  }).catch(err => { if (err.message) fail(err); });
});
$('#addform').addEventListener('submit', e => {
  e.preventDefault();
  const n = $('#newp').value.trim();
  if (n && ids().some(id => nm(id).toLowerCase() === n.toLowerCase())) { note('Таке імʼя вже є.'); return; }
  addPerson(n).then(() => { $('#newp').value = ''; note('Додано'); }).catch(err => { if (err.message) fail(err); });
});

const disarm = () => { if (armed) { armed = null; drawPeople(); } };
document.addEventListener('click', e => {
  if (!armed) return;
  const c = e.target.closest('.chip');
  if (!c || c.dataset.p !== armed) disarm();
}, true);
$('#chips').addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c) return;
  const id = c.dataset.p;
  if (armed !== id) { armed = id; drawPeople(); $('#chips .chip.warn').focus(); return; }
  armed = null;
  const up = { ['people/' + id]: null };
  for (const k of Object.keys(B)) if (B[k] && B[k][id]) up['busy/' + k + '/' + id] = null;
  send('PATCH', '', up).then(() => { if (id === me) { me = null; store.set('fcal-me-id', null); drawAll(); } note('Прибрано'); }).catch(fail);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (armed) disarm(); else if ($('#daybox').classList.contains('open')) closeSheet(); else if (multi) setMulti(false); return; }
  if (e.target.matches('input,select') || !$('#gate').hidden) return;
  if (e.key === 'ArrowLeft') $('#prev').click();
  if (e.key === 'ArrowRight') $('#next').click();
});

$('#gform').addEventListener('submit', async e => {
  e.preventDefault();
  const c = $('#code').value.trim().toLowerCase();
  if (c) room = await sha('when-dnd:' + c);
  if (!room) return;
  connect(!c);
});

const midnight = () => {
  const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 5);
  setTimeout(() => { const old = key(today); setToday(); if (sel === old) sel = key(today); drawAll(); midnight(); }, t - n);
};
midnight();
drawAll();
room ? connect(true) : gate('');
})();
