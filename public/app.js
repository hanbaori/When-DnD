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
let armed = null, meS = 'free', qS = 'no', es = null, pruned = false, retry = null;

const url = p => DB + '/rooms/' + room + (p ? '/' + p : '') + '.json';
const ids = () => Object.keys(P).filter(id => P[id] && typeof P[id].n === 'string').sort((a, b) => P[a].n.localeCompare(P[b].n, 'uk'));
const nm = id => P[id] ? P[id].n : '';
const marks = k => { const b = B[k] || {}; return ids().filter(id => b[id]).map(id => ({ id, p: nm(id), s: b[id].s === 'maybe' ? 'maybe' : 'no', w: b[id].w || '' })); };
const level = ms => ms.some(x => x.s === 'no') ? 2 : ms.length ? 1 : 0;
const note = t => { $('#note').textContent = t; };
const press = (box, v) => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.s === v); };

function drawCal() {
  $('#month').textContent = MON[view.getMonth()] + ' ' + view.getFullYear();
  const y = view.getFullYear(), m = view.getMonth();
  const first = (view.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), tk = key(today);
  let out = WD.map(w => '<div class="wd" aria-hidden="true">' + w + '</div>').join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= days; d++) {
    const dt = new Date(y, m, d), k = key(dt), ms = marks(k), lv = level(ms);
    const no = ms.filter(x => x.s === 'no').length, mb = ms.length - no;
    out += '<button class="day l' + lv + (k === sel ? ' sel' : '') + (dt < today ? ' past' : '') + (k === tk ? ' today' : '') + '" data-k="' + k + '" aria-label="' + d + ' ' + MONG[m] + ': не можуть ' + no + ', посмотрім ' + mb + '"' + (k === sel ? ' aria-current="date"' : '') + '><b>' + d + '</b><span>' + ms.map(x => '<i class="n ' + (x.s === 'no' ? 'no' : 'mb') + '"></i>' + esc(x.p)).join(', ') + '</span><em>' + (no ? '✕' + no + ' ' : '') + (mb ? '?' + mb : '') + '</em></button>';
  }
  $('#grid').innerHTML = out;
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
  $('#meform').hidden = !me;
  if (me) {
    const mine = (B[sel] || {})[me];
    meS = mine ? (mine.s === 'maybe' ? 'maybe' : 'no') : 'free';
    press($('#meseg'), meS);
    if (document.activeElement !== $('#why')) $('#why').value = mine ? mine.w || '' : '';
  }
}

function drawPeople() {
  $('#me').innerHTML = '<option value="">— обери себе —</option>' + ids().map(id => '<option value="' + esc(id) + '"' + (id === me ? ' selected' : '') + '>' + esc(nm(id)) + '</option>').join('');
  $('#pickhint').hidden = !!me;
  $('#chips').innerHTML = ids().map(id => '<button class="chip' + (armed === id ? ' warn' : '') + '" data-p="' + esc(id) + '">' + (armed === id ? 'Прибрати ' + esc(nm(id)) + '?' : esc(nm(id))) + '</button>').join('');
}

function drawAll() { if (me && !P[me]) me = null; drawCal(); drawDay(); drawPeople(); }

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

function setMark(k, s, w) {
  if (!room) return;
  const p = 'busy/' + k + '/' + me;
  (s === 'free' ? send('DELETE', p) : send('PUT', p, { s, w: (w || '').trim().slice(0, 80) })).then(() => note('Збережено')).catch(fail);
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
  note('Завантажую…');
  es = new EventSource(url());
  es.addEventListener('put', e => { applyEvent('put', e.data); if ($('#note').textContent === 'Завантажую…' || $('#note').textContent.startsWith('Звʼязок')) note(''); prune(); });
  es.addEventListener('patch', e => applyEvent('patch', e.data));
  es.addEventListener('cancel', () => connect(true));
  es.addEventListener('auth_revoked', () => connect(true));
  es.onerror = () => {
    if (!es) return;
    note('Звʼязок втрачено, перепідключаюсь…');
    if (es.readyState === EventSource.CLOSED) { es.close(); es = null; retry = setTimeout(() => connect(true), 5000); }
  };
}

async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function go(k) {
  sel = k;
  try { history.replaceState(null, '', '#d-' + k); } catch (e) {}
  const d = parse(k);
  if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) { view = d; view.setDate(1); }
  drawCal(); drawDay();
}

$('#grid').addEventListener('click', e => {
  const b = e.target.closest('.day'); if (!b) return;
  const k = b.dataset.k;
  if ($('#quick').checked) {
    if (!me) { note('Спершу обери себе зверху.'); return; }
    const cur = (B[k] || {})[me], curS = cur ? (cur.s === 'maybe' ? 'maybe' : 'no') : 'free';
    sel = k; setMark(k, curS === qS ? 'free' : qS, $('#qwhy').value); return;
  }
  go(k);
});
$('#meseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; meS = b.dataset.s; press($('#meseg'), meS); if (meS !== 'free') $('#why').focus(); });
$('#qseg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; qS = b.dataset.s; press($('#qseg'), qS); $('#quick').checked = true; });
$('#prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); drawCal(); });
$('#next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); drawCal(); });
$('#now').addEventListener('click', () => go(key(today)));
$('#me').addEventListener('change', e => { me = e.target.value || null; store.set('fcal-me-id', me); drawAll(); });
$('#saveb').addEventListener('click', () => { setMark(sel, meS, $('#why').value); $('#why').blur(); });
$('#why').addEventListener('keydown', e => { if (e.key === 'Enter') $('#saveb').click(); });
$('#addb').addEventListener('click', () => {
  const n = $('#newp').value.trim().slice(0, 30); if (!n || !room) return;
  if (ids().some(id => nm(id).toLowerCase() === n.toLowerCase())) { note('Таке імʼя вже є.'); return; }
  send('POST', 'people', { n }).then(() => { $('#newp').value = ''; note('Додано'); }).catch(fail);
});
$('#newp').addEventListener('keydown', e => { if (e.key === 'Enter') $('#addb').click(); });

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
  send('PATCH', '', up).then(() => note('Прибрано')).catch(fail);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { disarm(); return; }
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
