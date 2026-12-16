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

const TABS = [['dash', 'לוח בקרה'], ['subs', 'חתימות'], ['links', 'קישורים לשליחה'], ['form', 'עריכת הטופס', 1], ['stations', 'תחנות', 1], ['users', 'מנהלים', 1], ['settings', 'הגדרות', 1]];
function show(tab) {
  if (tab) TAB = tab;
  $('#main').innerHTML = (OV.volatile ? `<div class="err-box" style="margin:0 0 14px;font-weight:700">אזהרה: לא מחובר מסד נתונים (DATABASE_URL). כל החתימות יימחקו בהפעלה מחדש של השרת — יש לחבר את Neon לפני שליחת הקישור.</div>` : '') + `<nav class="tabs">${TABS.filter(t => !t[2] || isMain()).map(t => `<button data-t="${t[0]}" class="${t[0] === TAB ? 'on' : ''}">${t[1]}</button>`).join('')}</nav><div id="view"></div>`;
  $$('.tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
  ({ dash, subs: subsView, links, form: formEditor, stations: stationsView, users: usersView, settings: settingsView })[TAB]();
}

function byRegion(list) { const m = new Map(); list.forEach(s => { if (!m.has(s.region)) m.set(s.region, []); m.get(s.region).push(s); }); return m; }

// ---------- לוח בקרה ----------
function dash() {
  const st = OV.stations; const total = st.reduce((a, s) => a + s.count, 0); const exp = st.reduce((a, s) => a + (s.expected || 0), 0);
  const v = $('#view');
  v.innerHTML = `<div class="kpis">
      <div class="kpi"><div class="n">${total.toLocaleString('he-IL')}</div><div class="l">חתמו עד עכשיו</div></div>
      ${exp ? `<div class="kpi"><div class="n">${exp.toLocaleString('he-IL')}</div><div class="l">צפי שוטרים</div></div>
      <div class="kpi"><div class="n">${Math.round(total / exp * 100)}%</div><div class="l">אחוז ביצוע</div></div>` : ''}
      <div class="kpi"><div class="n">${st.filter(s => s.count > 0).length}/${st.length}</div><div class="l">תחנות עם חתימות</div></div>
    </div>
    <div class="row" style="margin-bottom:14px;flex-wrap:wrap">
      <button class="btn ghost" id="csvAll" style="flex:none">הורדת רשימת כל החותמים (Excel)</button>
      <button class="btn light" id="refresh" style="flex:none">רענון</button>
    </div>
    ${[...byRegion(st)].map(([r, list]) => {
      const rc = list.reduce((a, s) => a + s.count, 0), re = list.reduce((a, s) => a + (s.expected || 0), 0);
      return `<div class="card region"><div class="region-h"><h3>${esc(r)}</h3><span class="cnt">${rc} חתמו${re ? ` מתוך ${re}` : ''}</span><span style="flex:1"></span>
        ${list.length > 1 ? `<button class="btn sm ghost" data-rpdf="${esc(r)}">PDF לכל ${esc(r)}</button>` : ''}</div>
        ${list.map(s => `<div class="st"><div class="num">${s.count}</div><div class="grow"><div class="nm">${esc(s.name)}</div>
          <div class="meta">${s.expected ? `${s.count} מתוך ${s.expected} · ${Math.round(s.count / s.expected * 100)}%` : 'לא הוגדר צפי'}</div>
          ${s.expected ? `<div class="mini"><i style="width:${Math.min(100, s.count / s.expected * 100)}%"></i></div>` : ''}</div>
          <div class="acts"><button class="btn sm" data-pdf="${s.id}" ${s.count ? '' : 'disabled'}>הורדת PDF</button><button class="btn sm light" data-csv="${s.id}" ${s.count ? '' : 'disabled'}>Excel</button><button class="btn sm light" data-list="${s.id}">רשימה</button></div></div>`).join('')}
      </div>`;
    }).join('')}`;
  $$('[data-pdf]', v).forEach(b => b.onclick = () => stationPdf([b.dataset.pdf]));
  $$('[data-rpdf]', v).forEach(b => b.onclick = () => stationPdf(OV.stations.filter(s => s.region === b.dataset.rpdf && s.count).map(s => s.id), b.dataset.rpdf));
  $$('[data-csv]', v).forEach(b => b.onclick = () => csv(b.dataset.csv));
  $$('[data-list]', v).forEach(b => b.onclick = () => { subsView.station = b.dataset.list; show('subs'); });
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
  v.innerHTML = `<div class="card"><div class="row" style="flex-wrap:wrap;align-items:end">
      <div style="min-width:200px"><label class="f">תחנה</label><select class="inp" id="fs"><option value="">כל התחנות</option>${OV.stations.map(s => `<option value="${s.id}" ${s.id === subsView.station ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div style="min-width:200px"><label class="f">חיפוש (שם / מספר אישי)</label><input class="inp" id="fq" placeholder="הקלד לחיפוש…"></div>
    </div><div class="mut" id="cnt" style="margin:12px 0 6px"></div>
    <div class="scroll-x"><table class="t"><thead><tr><th>נחתם</th><th>תחנה</th>${cols.map(f => `<th>${esc(f.label)}</th>`).join('')}<th></th></tr></thead><tbody id="tb"><tr><td colspan="9" class="mut">טוען…</td></tr></tbody></table></div>
    <div id="more"></div></div>`;
  let all = [], limit = 100;
  const draw = () => {
    const q = $('#fq').value.trim();
    const rows = q ? all.filter(s => Object.values(s.values).some(x => String(x).includes(q))) : all;
    $('#cnt').textContent = `${rows.length} חתימות`;
    $('#tb').innerHTML = rows.slice(0, limit).map(s => `<tr><td style="white-space:nowrap">${fmtDate(s.createdAt)}</td><td>${esc(stName(s.station))}</td>${cols.map(f => `<td>${esc(displayValue(f, s.values[f.id]))}</td>`).join('')}
      <td style="white-space:nowrap"><button class="btn sm ghost" data-v="${s.id}">צפייה</button> ${isMain() ? `<button class="btn sm bad" data-d="${s.id}">מחיקה</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="9" class="mut">אין חתימות</td></tr>`;
    $('#more').innerHTML = rows.length > limit ? `<button class="btn light block" style="margin-top:10px">הצג עוד</button>` : '';
    if (rows.length > limit) $('#more button').onclick = () => { limit += 200; draw(); };
    $$('[data-v]').forEach(b => b.onclick = () => viewSub(b.dataset.v));
    $$('[data-d]').forEach(b => b.onclick = () => delSub(b.dataset.d));
  };
  const loadList = async () => { subsView.station = $('#fs').value; all = await api('/api/admin/submissions' + (subsView.station ? '?station=' + subsView.station : '')); limit = 100; draw(); };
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
  const row = (name, sub, url, big) => `<div class="st"><div class="grow"><div class="nm" ${big ? 'style="font-size:18px"' : ''}>${esc(name)}</div><div class="meta">${esc(sub)}</div><div class="meta" dir="ltr" style="text-align:right;word-break:break-all">${esc(url)}</div></div>
    <div class="acts"><button class="btn sm light" data-copy="${esc(url)}">העתקה</button><a class="btn sm ok" target="_blank" href="https://wa.me/?text=${encodeURIComponent('שלום, יש להיכנס לקישור, לבחור את התחנה שלך ולחתום על טופס ההצהרה:\n' + url)}">וואטסאפ</a></div></div>`;
  const reg = byRegion(OV.stations);
  $('#view').innerHTML = `<div class="card"><h2>קישור לכל מרחב</h2><p class="mut">שולחים לאחראי המרחב, והוא מעביר לשוטרים. מי שנכנס רואה את המרחב שלו קבוע ובוחר רק את התחנה שבה הוא משרת.</p>
    ${[...reg].map(([r, list]) => row(r, list.map(s => s.name).join(' · '), base + '?r=' + regionSlug(r), true)).join('')}</div>
    <details class="card"><summary style="cursor:pointer;font-weight:700">קישורים לתחנה בודדת (לא חובה)</summary><p class="mut">הקישור הזה כבר כולל את התחנה, והשוטר לא בוחר כלום.</p>
    ${OV.stations.map(s => row(s.name, s.region, base + '?s=' + s.id)).join('')}</details>`;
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
    $('#view').innerHTML = `<div class="card"><h2>תחנות ויחידות</h2><p class="mut">"צפי" = כמה שוטרים אמורים לחתום בתחנה (לחישוב אחוז ביצוע). מזהה התחנה מופיע בקישור — עדיף לא לשנות אחרי שליחה.</p>
      <div class="scroll-x"><table class="t"><thead><tr><th>מרחב / מחוז</th><th>שם התחנה / יחידה</th><th>צפי</th><th>מזהה לקישור</th><th></th></tr></thead><tbody>
      ${list.map((s, i) => `<tr><td><input class="inp" data-i="${i}" data-k="region" value="${esc(s.region)}"></td><td><input class="inp" data-i="${i}" data-k="name" value="${esc(s.name)}"></td>
        <td style="width:100px"><input class="inp" type="number" min="0" data-i="${i}" data-k="expected" value="${s.expected}"></td>
        <td style="width:150px"><input class="inp" dir="ltr" data-i="${i}" data-k="id" value="${esc(s.id)}" placeholder="אוטומטי"></td>
        <td><button class="btn sm bad" data-x="${i}" ${s.count ? 'title="יש חתימות בתחנה זו"' : ''}>הסרה</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="row" style="margin-top:12px"><button class="btn light" id="add">+ הוספת תחנה</button><button class="btn" id="save">שמירה</button></div></div>`;
    $$('[data-i]').forEach(inp => inp.oninput = () => { const s = list[+inp.dataset.i]; s[inp.dataset.k] = inp.dataset.k === 'expected' ? +inp.value : inp.value; });
    $$('[data-x]').forEach(b => b.onclick = () => { const s = list[+b.dataset.x]; if (s.count && !confirm(`בתחנה זו ${s.count} חתימות. להסיר בכל זאת? (החתימות לא יימחקו אבל לא יוצגו בלוח)`)) return; list.splice(+b.dataset.x, 1); draw(); });
    $('#add').onclick = () => { list.push({ id: '', name: '', region: list.length ? list[list.length - 1].region : '', expected: 0 }); draw(); };
    $('#save').onclick = async () => { try { await api('/api/admin/stations', { method: 'PUT', body: list }); await load(); toast('נשמר'); stationsView(); } catch (e) { toast(e.message, 1); } };
  };
  draw();
}

// ---------- מנהלים ----------
async function usersView() {
  const users = await api('/api/admin/users');
  const regions = [...new Set(OV.stations.map(s => s.region))];
  $('#view').innerHTML = `<div class="card"><h2>מנהלים</h2><p class="mut"><b>מנהל ראשי</b> — כל ההרשאות, כולל עריכת הטופס והשדות. <b>מנהל</b> — צפייה והורדה בלבד, אפשר להגביל למרחב אחד.</p>
    <div class="scroll-x"><table class="t"><thead><tr><th>שם</th><th>שם משתמש</th><th>הרשאה</th><th>תחום</th><th></th></tr></thead><tbody>
    ${users.map(u => `<tr><td>${esc(u.name)}</td><td dir="ltr" style="text-align:right">${esc(u.u)}</td><td><span class="pill ${u.role === 'main' ? 'g' : ''}">${u.role === 'main' ? 'מנהל ראשי' : 'מנהל'}</span></td><td>${u.scope === 'all' ? 'הכל' : esc(u.scope)}</td>
      <td style="white-space:nowrap"><button class="btn sm light" data-e="${esc(u.u)}">עריכה</button> ${u.u !== ME.u ? `<button class="btn sm bad" data-d="${esc(u.u)}">מחיקה</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>
    <div class="card"><h2 id="uh">הוספת מנהל</h2>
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
