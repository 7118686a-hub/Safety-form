// דף הניהול
let ME, OV, TAB = 'dash';
const formCache = {};
const isMain = () => ME && ME.role === 'main';

async function boot() {
  try { ME = await api('/api/admin/me'); }
  catch (e) {
    if (e.status !== 401) { $('#main').innerHTML = `<div class="card"><h2>שגיאה</h2><p class="mut">${esc(e.message)}</p></div>`; return; }
    const { needed } = await api('/api/admin/setup-needed');
    return needed ? setupScreen() : loginScreen();
  }
  $('#who').textContent = `${ME.name} · ${ME.role === 'main' ? 'מנהל ראשי' : 'מנהל'}${ME.scope !== 'all' ? ' · ' + ME.scope : ''}`;
  $('#logout').classList.remove('hidden');
  $('#logout').onclick = async () => { await api('/api/admin/logout', { method: 'POST' }); location.reload(); };
  await load(); show();
}

async function load() {
  OV = await api('/api/admin/overview');
  formCache[OV.form.version] = OV.form;
  $('#orgName').textContent = OV.settings.orgName + ' · ניהול';
  if (OV.settings.logo) $('#logo').innerHTML = `<img src="${esc(OV.settings.logo)}" alt="">`;
}

function loginScreen() {
  $('#main').innerHTML = `<div class="card" style="max-width:420px;margin:40px auto">
    <h2>כניסת מנהלים</h2>
    <label class="f">שם משתמש</label><input class="inp" id="u" autocomplete="username" dir="ltr">
    <label class="f">סיסמה</label><input class="inp" id="p" type="password" autocomplete="current-password" dir="ltr">
    <div class="err-box hidden" id="er"></div>
    <button class="btn block" id="go" style="margin-top:16px">כניסה</button></div>`;
  const go = async () => {
    try { await api('/api/admin/login', { method: 'POST', body: { u: $('#u').value, pw: $('#p').value } }); location.reload(); }
    catch (e) { $('#er').textContent = e.message; $('#er').classList.remove('hidden'); }
  };
  $('#go').onclick = go; $('#p').onkeydown = e => { if (e.key === 'Enter') go(); };
}

function setupScreen() {
  $('#main').innerHTML = `<div class="card" style="max-width:440px;margin:40px auto">
    <h2>הקמת המערכת</h2><p class="mut">יצירת המנהל הראשי הראשון. אחר כך אפשר להוסיף מנהלים נוספים.</p>
    <label class="f">שם מלא</label><input class="inp" id="n">
    <label class="f">שם משתמש (באנגלית)</label><input class="inp" id="u" dir="ltr" autocomplete="username">
    <label class="f">סיסמה (8 תווים לפחות)</label><input class="inp" id="p" type="password" dir="ltr" autocomplete="new-password">
    <label class="f">קוד הקמה (אם הוגדר בשרת)</label><input class="inp" id="c" dir="ltr">
    <div class="err-box hidden" id="er"></div>
    <button class="btn block" id="go" style="margin-top:16px">יצירה וכניסה</button></div>`;
  $('#go').onclick = async () => {
    try { await api('/api/admin/setup', { method: 'POST', body: { name: $('#n').value, u: $('#u').value, pw: $('#p').value, code: $('#c').value } }); location.reload(); }
    catch (e) { $('#er').textContent = e.message; $('#er').classList.remove('hidden'); }
  };
}

const IC = {
  dash: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z"/>',
  subs: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  links: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  form: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  stations: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.4 3.5 5.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M12 10v7M9 14l3 3 3-3"/>',
  xls: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  wa: '<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

const TABS = [['dash', 'לוח בקרה'], ['subs', 'חתימות'], ['links', 'קישורים'], ['form', 'עריכת הטופס', 1], ['stations', 'תחנות', 1], ['users', 'מנהלים', 1], ['settings', 'הגדרות', 1]];
const MAIN_TABS = ['dash', 'subs', 'links'];
function show(tab) {
  if (tab) TAB = tab;
  const tabs = TABS.filter(t => !t[2] || isMain());
  const extra = tabs.filter(t => !MAIN_TABS.includes(t[0]));
  $('#main').innerHTML = (OV.volatile ? `<div class="err-box" style="margin:0 0 14px;font-weight:700">אזהרה: לא מחובר מסד נתונים (DATABASE_URL). כל החתימות יימחקו בהפעלה מחדש של השרת — יש לחבר את Neon לפני שליחת הקישור.</div>` : '')
    + `<nav class="tabs desk">${tabs.map(t => `<button data-t="${t[0]}" class="${t[0] === TAB ? 'on' : ''}">${ic(t[0], 17)}${t[1]}</button>`).join('')}</nav>
    <div class="vtitle">${(tabs.find(t => t[0] === TAB) || [])[1] || ''}</div><div id="view"></div>`;
  let bn = $('#bnav');
  if (!bn) { bn = document.createElement('nav'); bn.id = 'bnav'; document.body.appendChild(bn); }
  bn.innerHTML = tabs.filter(t => MAIN_TABS.includes(t[0])).map(t => `<button data-t="${t[0]}" class="${t[0] === TAB ? 'on' : ''}">${ic(t[0], 22)}<span>${t[1]}</span></button>`).join('')
    + (extra.length ? `<button id="moreBtn" class="${MAIN_TABS.includes(TAB) ? '' : 'on'}">${ic('more', 22)}<span>עוד</span></button>` : '');
  $$('[data-t]').forEach(b => b.onclick = () => { window.scrollTo(0, 0); show(b.dataset.t); });
  if ($('#moreBtn')) $('#moreBtn').onclick = () => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box"><h3 style="margin-bottom:12px">ניהול נוסף</h3><div class="menu">${extra.map(t => `<button data-m="${t[0]}">${ic(t[0], 22)}<span>${t[1]}</span></button>`).join('')}</div><button class="btn light block" style="margin-top:12px" id="mx">סגירה</button></div>`;
    document.body.appendChild(m); m.onclick = e => { if (e.target === m) m.remove(); }; $('#mx').onclick = () => m.remove();
    $$('[data-m]', m).forEach(b => b.onclick = () => { m.remove(); window.scrollTo(0, 0); show(b.dataset.m); });
  };
  ({ dash, subs: subsView, links, form: formEditor, stations: stationsView, users: usersView, settings: settingsView })[TAB]();
}

function byRegion(list) { const m = new Map(); list.forEach(s => { if (!m.has(s.region)) m.set(s.region, []); m.get(s.region).push(s); }); return m; }

// ---------- לוח בקרה ----------
function ring(pct) {
  const r = 34, c = 2 * Math.PI * r;
  return `<svg width="88" height="88" viewBox="0 0 88 88"><circle cx="44" cy="44" r="${r}" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="9"/>
    <circle cx="44" cy="44" r="${r}" fill="none" stroke="#d8b26a" stroke-width="9" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, pct))}" transform="rotate(-90 44 44)"/>
    <text x="44" y="50" text-anchor="middle" fill="#fff" font-size="19" font-weight="800" font-family="Heebo,Arial">${Math.round(pct * 100)}%</text></svg>`;
}
function dash() {
  const st = OV.stations; const total = st.reduce((a, s) => a + s.count, 0); const exp = st.reduce((a, s) => a + (s.expected || 0), 0);
  const reg = byRegion(st); const v = $('#view');
  v.innerHTML = `<div class="sum">
      ${exp ? ring(total / exp) : `<div class="sum-ic">${ic('subs', 34)}</div>`}
      <div class="sum-t"><div class="sum-n">${total.toLocaleString('he-IL')}</div><div class="sum-l">שוטרים חתמו${exp ? ` מתוך ${exp.toLocaleString('he-IL')}` : ''}</div>
        <div class="sum-s">${st.filter(s => s.count > 0).length} מתוך ${st.length} תחנות התחילו לחתום</div></div>
      <div class="sum-b"><button class="btn sm" id="refresh">${ic('refresh', 16)} רענון</button><button class="btn sm" id="csvAll">${ic('xls', 16)} Excel של כולם</button></div>
    </div>
    <div class="rchips">${[...reg].map(([r, l]) => `<button data-jump="${esc(r)}"><b>${l.reduce((a, s) => a + s.count, 0)}</b>${esc(r)}</button>`).join('')}</div>
    ${[...reg].map(([r, list]) => {
      const rc = list.reduce((a, s) => a + s.count, 0), re = list.reduce((a, s) => a + (s.expected || 0), 0);
      return `<section class="rsec" id="rg-${regionSlug(r)}"><div class="rsec-h"><div><h3>${esc(r)}</h3><div class="mut">${rc} חתמו${re ? ` מתוך ${re}` : ''} · ${list.length} תחנות</div></div>
        ${rc ? `<button class="btn sm ghost" data-rpdf="${esc(r)}">${ic('pdf', 16)} PDF למרחב</button>` : ''}</div>
        <div class="sgrid">${list.map(s => `<div class="scard ${s.count ? '' : 'zero'}">
          <div class="scard-t"><div class="nm">${esc(s.name)}</div><div class="big">${s.count}<small>חתמו</small></div></div>
          <div class="scard-m">${s.expected ? `<div class="mini"><i style="width:${Math.min(100, s.count / s.expected * 100)}%"></i></div><span>${Math.round(s.count / s.expected * 100)}% מתוך ${s.expected}</span>` : (s.count ? '' : `<span>עוד אין חתימות</span>`)}</div>
          <div class="sbtns"><button class="b1" data-pdf="${s.id}" ${s.count ? '' : 'disabled'}>${ic('pdf', 17)}PDF</button><button data-csv="${s.id}" ${s.count ? '' : 'disabled'}>${ic('xls', 17)}Excel</button><button data-list="${s.id}" ${s.count ? '' : 'disabled'}>${ic('list', 17)}רשימה</button></div>
        </div>`).join('')}</div></section>`;
    }).join('')}`;
  $$('[data-pdf]', v).forEach(b => b.onclick = () => stationPdf([b.dataset.pdf]));
  $$('[data-rpdf]', v).forEach(b => b.onclick = () => stationPdf(OV.stations.filter(s => s.region === b.dataset.rpdf && s.count).map(s => s.id), b.dataset.rpdf));
  $$('[data-csv]', v).forEach(b => b.onclick = () => csv(b.dataset.csv));
  $$('[data-list]', v).forEach(b => b.onclick = () => { subsView.station = b.dataset.list; window.scrollTo(0, 0); show('subs'); });
  $$('[data-jump]', v).forEach(b => b.onclick = () => $('#rg-' + regionSlug(b.dataset.jump)).scrollIntoView({ behavior: 'smooth', block: 'start' }));
  $('#csvAll').onclick = () => csv(null);
  $('#refresh').onclick = async () => { await load(); show(); toast('עודכן'); };
}

async function getFormV(ver) { if (!formCache[ver]) formCache[ver] = await api('/api/admin/form/' + ver); return formCache[ver]; }
const stName = id => (OV.stations.find(s => s.id === id) || { name: id }).name;

function busy(msg) {
  let o = $('.overlay-busy');
  if (!msg) { if (o) o.remove(); return; }
  if (!o) { o = document.createElement('div'); o.className = 'overlay-busy'; o.innerHTML = '<div class="bx"><div id="bm"></div><div class="bar"><i id="bb"></i></div></div>'; document.body.appendChild(o); }
  $('#bm').textContent = msg.text; $('#bb').style.width = (msg.p || 0) * 100 + '%';
}

// עמודי שער: שם התחנה ורשימת החותמים
function coverPages(title, sub, rows, cols) {
  const W = 1240, H = 1754, per = 38, pages = [];
  for (let i = 0; i === 0 || i < rows.length; i += per) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#0b1f3a'; x.fillRect(0, 0, W, 150);
    x.fillStyle = '#fff'; x.font = '800 46px Heebo, Arial'; x.fillText(title, W - 70, 85);
    x.font = '400 24px Heebo, Arial'; x.fillText(sub, W - 70, 125);
    x.fillStyle = '#14213d'; x.font = '700 22px Heebo, Arial';
    const colX = cols.map((_, k) => W - 70 - k * ((W - 140) / cols.length));
    cols.forEach((h, k) => x.fillText(h, colX[k], 205));
    x.fillRect(70, 218, W - 140, 2);
    x.font = '400 21px Heebo, Arial';
    rows.slice(i, i + per).forEach((r, j) => { const y = 255 + j * 38; if (j % 2) { x.fillStyle = '#f3f5f9'; x.fillRect(70, y - 26, W - 140, 38); } x.fillStyle = '#14213d'; r.forEach((cell, k) => x.fillText(String(cell).slice(0, 40), colX[k], y)); });
    x.fillStyle = '#8a94a6'; x.font = '400 18px Heebo, Arial'; x.textAlign = 'center';
    x.fillText(`עמוד רשימה ${Math.floor(i / per) + 1} מתוך ${Math.max(1, Math.ceil(rows.length / per))}`, W / 2, H - 40);
    pages.push(c);
  }
  return pages;
}

function textCols(form) { return form.fields.filter(f => f.type !== 'signature'); }

async function stationPdf(ids, regionName) {
  try {
    await document.fonts.ready;
    const pdf = new PdfBuilder(); let n = 0;
    for (const id of ids) {
      busy({ text: `טוען את ${stName(id)}…`, p: 0 });
      const list = (await api('/api/admin/submissions?full=1&station=' + encodeURIComponent(id))).reverse();
      if (!list.length) continue;
      const cur = OV.form; const cols = textCols(cur).slice(0, 4);
      const rows = list.map((s, i) => [i + 1, ...cols.map(f => displayValue(f, s.values[f.id])), fmtDate(s.createdAt)]);
      for (const c of coverPages(stName(id), `${list.length} טפסים חתומים · הופק ${fmtDate(new Date().toISOString())}`, rows, ['#', ...cols.map(f => f.label), 'נחתם'])) pdf.addJpeg(await canvasToJpeg(c, 0.85), c.width, c.height);
      for (let i = 0; i < list.length; i++) {
        const s = list[i]; const form = await getFormV(s.formVersion);
        for (let p = 0; p < form.pages.length; p++) { const c = await renderPage(form, p, s.values, s.signatures, 1240); pdf.addJpeg(await canvasToJpeg(c, 0.8), c.width, c.height); }
        n++; if (i % 5 === 0) busy({ text: `${stName(id)}: מכין טופס ${i + 1} מתוך ${list.length}`, p: (i + 1) / list.length });
      }
    }
    if (!n) { busy(); toast('אין טפסים להורדה', 1); return; }
    busy({ text: 'שומר את הקובץ…', p: 1 });
    downloadBlob(pdf.build(), `טפסים חתומים - ${regionName || stName(ids[0])} - ${todayIL()}.pdf`);
    busy(); toast(`הורדו ${n} טפסים`);
  } catch (e) { busy(); toast(e.message, 1); }
}

async function csv(id) {
  const list = await api('/api/admin/submissions' + (id ? '?station=' + encodeURIComponent(id) : ''));
  const cols = textCols(OV.form);
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const lines = [['מרחב', 'תחנה', ...cols.map(f => f.label), 'תאריך חתימה', 'אסמכתא'].map(q).join(',')];
  for (const s of list) { const st = OV.stations.find(x => x.id === s.station) || {}; lines.push([st.region, st.name, ...cols.map(f => displayValue(f, s.values[f.id])), fmtDate(s.createdAt), s.id.slice(0, 6).toUpperCase()].map(q).join(',')); }
  downloadBlob(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `רשימת חותמים - ${id ? stName(id) : 'הכל'} - ${todayIL()}.csv`);
}

// ---------- חתימות ----------
async function subsView() {
  const v = $('#view'); const cols = textCols(OV.form);
  const nameF = cols.find(f => f.type === 'text'), keyF = cols.find(f => f.key);
  const rest = cols.filter(f => f !== nameF && f !== keyF);
  v.innerHTML = `<div class="card filt">
      <select class="inp" id="fs"><option value="">כל התחנות</option>${[...byRegion(OV.stations)].map(([r, l]) => `<optgroup label="${esc(r)}">${l.map(s => `<option value="${s.id}" ${s.id === subsView.station ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      <input class="inp" id="fq" placeholder="חיפוש לפי שם או מספר אישי" type="search">
    </div>
    <div class="mut" id="cnt" style="margin:12px 4px 8px"></div><div class="slist" id="tb"><div class="card mut">טוען…</div></div><div id="more"></div>`;
  let all = [], limit = 60;
  const draw = () => {
    const q = $('#fq').value.trim();
    const rows = q ? all.filter(s => Object.values(s.values).some(x => String(x).includes(q))) : all;
    $('#cnt').textContent = `${rows.length} חתימות`;
    $('#tb').innerHTML = rows.slice(0, limit).map(s => `<div class="sub">
        <div class="sub-a"><div class="nm">${esc(nameF ? s.values[nameF.id] : '')}</div>${keyF ? `<div class="pn">${esc(s.values[keyF.id])}</div>` : ''}</div>
        <div class="sub-b">${esc(stName(s.station))} · ${rest.map(f => esc(displayValue(f, s.values[f.id]))).filter(Boolean).join(' · ')}</div>
        <div class="sub-c"><span>${fmtDate(s.createdAt)}</span><span class="sp"></span>
          <button class="ib" data-v="${s.id}">${ic('eye', 17)}צפייה</button>${isMain() ? `<button class="ib bad" data-d="${s.id}" aria-label="מחיקה">${ic('trash', 17)}</button>` : ''}</div>
      </div>`).join('') || `<div class="card mut" style="text-align:center;padding:30px">אין חתימות</div>`;
    $('#more').innerHTML = rows.length > limit ? `<button class="btn light block" style="margin-top:10px">הצג עוד</button>` : '';
    if (rows.length > limit) $('#more button').onclick = () => { limit += 100; draw(); };
    $$('[data-v]').forEach(b => b.onclick = () => viewSub(b.dataset.v));
    $$('[data-d]').forEach(b => b.onclick = () => delSub(b.dataset.d));
  };
  const loadList = async () => { subsView.station = $('#fs').value; all = await api('/api/admin/submissions' + (subsView.station ? '?station=' + subsView.station : '')); limit = 60; draw(); };
  $('#fs').onchange = loadList; $('#fq').oninput = draw;
  await loadList();
}

async function viewSub(id) {
  const s = await api('/api/admin/submission/' + id); const form = await getFormV(s.formVersion);
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box" style="max-width:720px;max-height:92vh;overflow:auto"><h3>${esc(stName(s.station))} · ${fmtDate(s.createdAt)}</h3><div class="mut">אסמכתא ${s.id.slice(0, 6).toUpperCase()}</div><div id="pv" style="margin-top:12px"></div>
    <div class="acts"><button class="btn light" id="cl">סגירה</button><button class="btn" id="dl">הורדת PDF</button></div></div>`;
  document.body.appendChild(m);
  m.onclick = e => { if (e.target === m) m.remove(); }; $('#cl').onclick = () => m.remove();
  const canv = [];
  for (let p = 0; p < form.pages.length; p++) { const c = await renderPage(form, p, s.values, s.signatures, 1240); c.style.cssText = 'width:100%;border:1px solid var(--line);border-radius:6px;margin-bottom:8px'; $('#pv').appendChild(c); canv.push(c); }
  $('#dl').onclick = async () => { const pdf = new PdfBuilder(); for (const c of canv) pdf.addJpeg(await canvasToJpeg(c), c.width, c.height); downloadBlob(pdf.build(), `טופס - ${s.id.slice(0, 6)}.pdf`); };
}

async function delSub(id) {
  if (!confirm('למחוק את החתימה הזו לצמיתות? השוטר יוכל לחתום מחדש. אי אפשר לבטל.')) return;
  try { await api('/api/admin/submission/' + id, { method: 'DELETE' }); toast('נמחק'); await load(); subsView(); } catch (e) { toast(e.message, 1); }
}

// ---------- קישורים ----------
function links() {
  const base = location.origin + '/';
  const msg = url => encodeURIComponent('שלום, יש להיכנס לקישור, לבחור את התחנה שלך ולחתום על טופס ההצהרה:\n' + url);
  const reg = byRegion(OV.stations);
  $('#view').innerHTML = `<p class="mut" style="margin:0 4px 12px">שולחים לאחראי כל מרחב, והוא מעביר לשוטרים. מי שנכנס רואה את המרחב שלו קבוע ובוחר רק את התחנה.</p>
    ${[...reg].map(([r, list]) => { const url = base + '?r=' + regionSlug(r); return `<div class="card lcard">
      <div class="lcard-h"><h3>${esc(r)}</h3><span class="pill">${list.length} תחנות</span></div>
      <div class="tags">${list.map(s => `<span>${esc(s.name)}</span>`).join('')}</div>
      <div class="urlbox" dir="ltr">${esc(url)}</div>
      <div class="lbtns"><a class="btn ok" target="_blank" href="https://wa.me/?text=${msg(url)}">${ic('wa', 18)} וואטסאפ</a><button class="btn light" data-copy="${esc(url)}">${ic('copy', 18)} העתקה</button></div>
    </div>`; }).join('')}
    <details class="card"><summary style="cursor:pointer;font-weight:700">קישור לתחנה בודדת (לא חובה)</summary><p class="mut">הקישור כבר כולל את התחנה, והשוטר לא בוחר כלום.</p>
    ${OV.stations.map(s => `<div class="lrow"><div><b>${esc(s.name)}</b><div class="mut" style="font-size:13px">${esc(s.region)}</div></div><button class="ib" data-copy="${esc(base + '?s=' + s.id)}">${ic('copy', 17)}העתקה</button></div>`).join('')}</details>`;
  $$('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast('הקישור הועתק'); } catch (e) { prompt('העתק את הקישור:', b.dataset.copy); } });
}

// ---------- עורך הטופס ----------
let ED = null, SEL = null, EDPAGE = 0;
function formEditor() {
  if (!ED) ED = JSON.parse(JSON.stringify(OV.form));
  const v = $('#view');
  v.innerHTML = `<div class="card" style="margin-bottom:14px"><div class="row" style="flex-wrap:wrap;align-items:center">
      <div style="flex:2;min-width:220px"><b>עריכת הטופס</b><div class="mut">גרור שדה כדי להזיז, משוך את הפינה האדומה לשינוי גודל. שינויים חלים רק על חתימות חדשות.</div></div>
      <button class="btn light sm" style="flex:none" id="addF">+ הוספת שדה</button>
      <button class="btn light sm" style="flex:none" id="allReq">כל השדות חובה</button>
      <label class="btn light sm" style="flex:none">החלפת תמונת הטופס<input type="file" accept="image/*" id="upl" hidden></label>
      <button class="btn sm" style="flex:none" id="saveF">שמירה</button>
    </div>${ED.pages.length > 1 ? `<div style="margin-top:10px">${ED.pages.map((_, i) => `<button class="btn sm ${i === EDPAGE ? '' : 'light'}" data-pg="${i}">עמוד ${i + 1}</button> `).join('')}</div>` : ''}</div>
    <div class="ed"><div class="sheet-paper stage"><div class="pg" id="edpg">${ED.pages[EDPAGE].src ? `<img src="${esc(ED.pages[EDPAGE].src)}">` : '<canvas></canvas>'}</div></div>
    <div class="card" id="props"></div></div>`;
  if (!ED.pages[EDPAGE].src) renderPage(ED, EDPAGE, {}, {}, 1240).then(c => { const o = $('#edpg canvas'); if (o) o.replaceWith(c); });
  $$('[data-pg]').forEach(b => b.onclick = () => { EDPAGE = +b.dataset.pg; SEL = null; formEditor(); });
  $('#addF').onclick = () => { const id = 'f' + Date.now().toString(36); ED.fields.push({ id, label: 'שדה חדש', type: 'text', page: EDPAGE, x: 0.4, y: 0.1, w: 0.25, h: 0.033, required: true, key: false, fontSize: 0.026 }); SEL = id; edDraw(); };
  $('#allReq').onclick = () => { ED.fields.forEach(f => f.required = true); edDraw(); toast('כל השדות סומנו כחובה'); };
  $('#saveF').onclick = async () => {
    if (!confirm('לשמור את הטופס? הגרסה החדשה תופיע מיד לשוטרים. חתימות קודמות נשמרות עם הגרסה שבה נחתמו.')) return;
    try { const r = await api('/api/admin/form', { method: 'PUT', body: ED }); OV.form = r; formCache[r.version] = r; ED = JSON.parse(JSON.stringify(r)); toast('הטופס נשמר (גרסה ' + r.version + ')'); formEditor(); }
    catch (e) { toast(e.message, 1); }
  };
  $('#upl').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    busy({ text: 'מעלה את הטופס…', p: 0.5 });
    try {
      const img = await loadImage(URL.createObjectURL(file));
      const k = Math.min(1, 1654 / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      const { id } = await api('/api/admin/asset', { method: 'POST', body: { dataUrl: c.toDataURL('image/jpeg', 0.9) } });
      ED.pages[EDPAGE] = { src: '/asset/' + id, w: c.width, h: c.height };
      busy(); formEditor(); toast('התמונה הוחלפה — מקם את השדות ושמור');
    } catch (err) { busy(); toast(err.message, 1); }
  };
  edDraw();
}

function edDraw() {
  const pg = $('#edpg'); $$('.fld', pg).forEach(e => e.remove()); const W = pg.clientWidth || 800;
  for (const f of ED.fields.filter(f => f.page === EDPAGE)) {
    const d = document.createElement('div'); d.className = 'fld' + (f.id === SEL ? ' sel' : ''); d.dataset.id = f.id;
    Object.assign(d.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%', fontSize: Math.max(8, f.fontSize * W) + 'px' });
    d.innerHTML = `<span class="tag">${esc(f.label)}${f.required ? ' *' : ''}</span><span class="rs"></span>`;
    pg.appendChild(d); dragify(d, f);
  }
  edProps();
}

function dragify(d, f) {
  d.onpointerdown = e => {
    e.preventDefault(); SEL = f.id; $$('#edpg .fld').forEach(x => x.classList.toggle('sel', x === d)); edProps();
    const pg = $('#edpg'), R = pg.getBoundingClientRect(), resize = e.target.classList.contains('rs');
    const sx = e.clientX, sy = e.clientY, o = { x: f.x, y: f.y, w: f.w, h: f.h };
    d.setPointerCapture(e.pointerId);
    d.onpointermove = ev => {
      const dx = (ev.clientX - sx) / R.width, dy = (ev.clientY - sy) / R.height;
      if (resize) { f.x = Math.min(o.x + o.w - 0.02, o.x + dx); f.w = o.w - (f.x - o.x); f.h = Math.max(0.012, o.h + dy); }
      else { f.x = Math.max(0, Math.min(1 - f.w, o.x + dx)); f.y = Math.max(0, Math.min(1 - f.h, o.y + dy)); }
      Object.assign(d.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' });
    };
    d.onpointerup = () => { d.onpointermove = null; };
  };
}

function edProps() {
  const p = $('#props'); const f = ED.fields.find(x => x.id === SEL);
  const list = `<div class="flist" style="margin-top:6px">${ED.fields.map(x => `<div class="it ${x.id === SEL ? 'sel' : ''}" data-s="${x.id}"><span style="flex:1">${esc(x.label)}</span>${x.required ? '<span class="pill y">חובה</span>' : '<span class="pill">רשות</span>'}</div>`).join('')}</div>`;
  if (!f) { p.innerHTML = `<b>שדות בטופס</b><div class="mut">בחר שדה לעריכה</div>${list}`; }
  else p.innerHTML = `<b>עריכת שדה</b>
    <label class="f">שם השדה</label><input class="inp" id="pl" value="${esc(f.label)}">
    <label class="f">סוג</label><select class="inp" id="pt">${[['text', 'טקסט'], ['number', 'מספר'], ['date', 'תאריך'], ['signature', 'חתימה'], ['checkbox', 'תיבת סימון']].map(([k, n]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label class="sw"><input type="checkbox" id="pr" ${f.required ? 'checked' : ''}> שדה חובה</label>
    ${f.type !== 'signature' && f.type !== 'checkbox' ? `<label class="sw"><input type="checkbox" id="pk" ${f.key ? 'checked' : ''}> מזהה ייחודי (מונע חתימה כפולה)</label>` : ''}
    ${f.type === 'date' ? `<label class="sw"><input type="checkbox" id="pa" ${f.auto === 'today' ? 'checked' : ''}> מילוי אוטומטי בתאריך היום</label>` : ''}
    ${f.type === 'number' || f.type === 'text' ? `<label class="f">מינימום תווים (לא חובה)</label><input class="inp" id="pm" type="number" min="0" value="${f.minLen || ''}">` : ''}
    <label class="f">גודל כתב</label><input type="range" id="pf" min="0.012" max="0.05" step="0.001" value="${f.fontSize}" style="width:100%">
    <div class="row" style="margin-top:12px"><button class="btn sm bad" id="pd">מחיקת שדה</button><button class="btn sm light" id="pc">סגירה</button></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">${list}`;
  $$('[data-s]', p).forEach(x => x.onclick = () => { SEL = x.dataset.s; const t = ED.fields.find(y => y.id === SEL); if (t.page !== EDPAGE) { EDPAGE = t.page; formEditor(); } else edDraw(); });
  if (!f) return;
  $('#pl').oninput = e => { f.label = e.target.value; const t = $(`#edpg .fld[data-id="${f.id}"] .tag`); if (t) t.textContent = f.label + (f.required ? ' *' : ''); };
  $('#pl').onchange = edDraw;
  $('#pt').onchange = e => { f.type = e.target.value; if (f.type === 'signature' || f.type === 'checkbox') f.key = false; if (f.type !== 'date') delete f.auto; edDraw(); };
  $('#pr').onchange = e => { f.required = e.target.checked; edDraw(); };
  if ($('#pk')) $('#pk').onchange = e => { f.key = e.target.checked; };
  if ($('#pa')) $('#pa').onchange = e => { f.auto = e.target.checked ? 'today' : undefined; };
  if ($('#pm')) $('#pm').oninput = e => { f.minLen = +e.target.value || undefined; };
  $('#pf').oninput = e => { f.fontSize = +e.target.value; const d = $(`#edpg .fld[data-id="${f.id}"]`); if (d) d.style.fontSize = f.fontSize * $('#edpg').clientWidth + 'px'; };
  $('#pd').onclick = () => { if (!confirm('למחוק את השדה?')) return; ED.fields = ED.fields.filter(x => x.id !== f.id); SEL = null; edDraw(); };
  $('#pc').onclick = () => { SEL = null; edDraw(); };
}

// ---------- תחנות ----------
function stationsView() {
  let list = OV.stations.map(s => ({ id: s.id, name: s.name, region: s.region, expected: s.expected || 0, count: s.count }));
  const draw = () => {
    $('#view').innerHTML = `<p class="mut" style="margin:0 4px 12px">"צפי" = כמה שוטרים אמורים לחתום בתחנה, בשביל אחוז הביצוע. השינויים נשמרים רק בלחיצה על "שמירה".</p>
      <div class="sgrid">${list.map((s, i) => `<div class="card ecard">
        <label class="f">שם התחנה / יחידה</label><input class="inp" data-i="${i}" data-k="name" value="${esc(s.name)}">
        <div class="row"><div><label class="f">מרחב</label><input class="inp" data-i="${i}" data-k="region" value="${esc(s.region)}" list="rgl"></div>
        <div style="flex:0 0 96px"><label class="f">צפי</label><input class="inp" type="number" min="0" inputmode="numeric" data-i="${i}" data-k="expected" value="${s.expected}"></div></div>
        <div class="row" style="align-items:center;margin-top:10px"><span class="mut" style="font-size:13px">${s.count ? s.count + ' חתימות' : 'אין חתימות'}${s.id ? ' · מזהה: ' + esc(s.id) : ''}</span><button class="ib bad" style="flex:none" data-x="${i}">${ic('trash', 16)}הסרה</button></div>
      </div>`).join('')}</div>
      <datalist id="rgl">${[...new Set(list.map(s => s.region))].map(r => `<option value="${esc(r)}">`).join('')}</datalist>
      <div class="stick"><button class="btn light" id="add">+ תחנה חדשה</button><button class="btn" id="save">שמירה</button></div>`;
    $$('[data-i]').forEach(inp => inp.oninput = () => { const s = list[+inp.dataset.i]; s[inp.dataset.k] = inp.dataset.k === 'expected' ? +inp.value : inp.value; });
    $$('[data-x]').forEach(b => b.onclick = () => { const s = list[+b.dataset.x]; if (s.count && !confirm(`בתחנה זו ${s.count} חתימות. להסיר בכל זאת? (החתימות לא יימחקו, אבל לא יוצגו בלוח)`)) return; list.splice(+b.dataset.x, 1); draw(); });
    $('#add').onclick = () => { list.push({ id: '', name: '', region: list.length ? list[list.length - 1].region : '', expected: 0 }); draw(); const ins = $$('[data-k="name"]'); ins[ins.length - 1].focus(); };
    $('#save').onclick = async () => { try { await api('/api/admin/stations', { method: 'PUT', body: list }); await load(); toast('נשמר'); stationsView(); } catch (e) { toast(e.message, 1); } };
  };
  draw();
}

// ---------- מנהלים ----------
async function usersView() {
  const users = await api('/api/admin/users');
  const regions = [...new Set(OV.stations.map(s => s.region))];
  $('#view').innerHTML = `<p class="mut" style="margin:0 4px 12px"><b>מנהל ראשי</b> — כל ההרשאות, כולל עריכת הטופס. <b>מנהל</b> — צפייה והורדה בלבד, ואפשר להגביל אותו למרחב אחד.</p>
    <div class="slist">${users.map(u => `<div class="sub"><div class="sub-a"><div class="nm">${esc(u.name)}</div><span class="pill ${u.role === 'main' ? 'g' : ''}">${u.role === 'main' ? 'מנהל ראשי' : 'מנהל'}</span></div>
      <div class="sub-b"><span dir="ltr">${esc(u.u)}</span> · ${u.scope === 'all' ? 'כל המחוז' : esc(u.scope)}</div>
      <div class="sub-c"><span class="sp"></span><button class="ib" data-e="${esc(u.u)}">עריכה</button>${u.u !== ME.u ? `<button class="ib bad" data-d="${esc(u.u)}">${ic('trash', 16)}</button>` : ''}</div></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h2 id="uh">הוספת מנהל</h2>
      <div class="row" style="flex-wrap:wrap"><div style="min-width:180px"><label class="f">שם מלא</label><input class="inp" id="un"></div>
      <div style="min-width:180px"><label class="f">שם משתמש (באנגלית)</label><input class="inp" id="uu" dir="ltr"></div>
      <div style="min-width:180px"><label class="f">סיסמה <span id="pwh">(8 תווים לפחות)</span></label><input class="inp" id="up" dir="ltr" type="password" autocomplete="new-password"></div></div>
      <div class="row" style="flex-wrap:wrap"><div style="min-width:180px"><label class="f">הרשאה</label><select class="inp" id="ur"><option value="viewer">מנהל (צפייה והורדה)</option><option value="main">מנהל ראשי (כל ההרשאות)</option></select></div>
      <div style="min-width:180px"><label class="f">תחום</label><select class="inp" id="us"><option value="all">כל המחוז</option>${regions.map(r => `<option>${esc(r)}</option>`).join('')}</select></div></div>
      <button class="btn" id="usave" style="margin-top:14px">שמירה</button></div>`;
  $$('[data-e]').forEach(b => b.onclick = () => { const u = users.find(x => x.u === b.dataset.e); $('#uh').textContent = 'עריכת ' + u.name; $('#un').value = u.name; $('#uu').value = u.u; $('#uu').readOnly = true; $('#ur').value = u.role; $('#us').value = u.scope; $('#pwh').textContent = '(ריק = ללא שינוי)'; $('#uh').scrollIntoView({ behavior: 'smooth' }); });
  $$('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('למחוק את המנהל ' + b.dataset.d + '?')) return; try { await api('/api/admin/users?u=' + encodeURIComponent(b.dataset.d), { method: 'DELETE' }); toast('נמחק'); usersView(); } catch (e) { toast(e.message, 1); } });
  $('#usave').onclick = async () => {
    try { await api('/api/admin/users', { method: 'POST', body: { name: $('#un').value, u: $('#uu').value, pw: $('#up').value, role: $('#ur').value, scope: $('#us').value } }); toast('נשמר'); usersView(); }
    catch (e) { toast(e.message, 1); }
  };
}

// ---------- הגדרות ----------
function settingsView() {
  const s = OV.settings;
  $('#view').innerHTML = `<div class="card"><h2>הגדרות</h2>
    <label class="f">שם הגוף (בכותרת)</label><input class="inp" id="so" value="${esc(s.orgName)}">
    <label class="f">כותרת הדף</label><input class="inp" id="st" value="${esc(s.title)}">
    <label class="f">הסבר לשוטר</label><textarea class="inp" id="si" rows="2">${esc(s.intro)}</textarea>
    <label class="f">הודעה אחרי שליחה</label><input class="inp" id="ss" value="${esc(s.successText)}">
    <label class="f">לוגו</label><div class="row" style="align-items:center"><div style="flex:none;width:52px;height:52px;border:1px solid var(--line);border-radius:10px;display:grid;place-items:center;overflow:hidden">${s.logo ? `<img src="${esc(s.logo)}" style="width:100%;height:100%;object-fit:contain">` : '—'}</div>
      <label class="btn light sm" style="flex:none">העלאת לוגו<input type="file" accept="image/*" id="sl" hidden></label>${s.logo ? '<button class="btn sm bad" style="flex:none" id="slx">הסרה</button>' : ''}</div>
    <label class="sw" style="margin-top:16px"><input type="checkbox" id="sop" ${s.open ? 'checked' : ''}> קבלת טפסים פתוחה</label>
    <label class="sw"><input type="checkbox" id="sdu" ${s.allowDuplicates ? 'checked' : ''}> לאפשר לאותו מספר אישי לחתום יותר מפעם אחת</label>
    <button class="btn" id="ssave" style="margin-top:12px">שמירה</button></div>`;
  let logo = s.logo;
  $('#sl').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const img = await loadImage(URL.createObjectURL(file)); const k = Math.min(1, 256 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    try { const { id } = await api('/api/admin/asset', { method: 'POST', body: { dataUrl: c.toDataURL('image/png') } }); logo = '/asset/' + id; await save(); } catch (er) { toast(er.message, 1); }
  };
  if ($('#slx')) $('#slx').onclick = async () => { logo = null; await save(); };
  const save = async () => {
    try { await api('/api/admin/settings', { method: 'PUT', body: { orgName: $('#so').value, title: $('#st').value, intro: $('#si').value, successText: $('#ss').value, logo, open: $('#sop').checked, allowDuplicates: $('#sdu').checked } }); await load(); toast('נשמר'); settingsView(); }
    catch (e) { toast(e.message, 1); }
  };
  $('#ssave').onclick = save;
}

boot();
