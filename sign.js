// דף השוטר: בחירת תחנה, מילוי השדות על גבי הטופס המקורי, חתימה ושליחה
let CFG, FORM, station = null, values = {}, sigs = {};
const params = new URLSearchParams(location.search);

const ICON_OK = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';

async function boot() {
  try { CFG = await api('/api/public/config'); }
  catch (e) { $('#main').innerHTML = `<div class="card"><h2>לא ניתן לטעון את הטופס</h2><p class="mut">${esc(e.message)}</p><button class="btn" onclick="location.reload()">נסה שוב</button></div>`; return; }
  FORM = CFG.form;
  const s = CFG.settings;
  document.title = s.title + ' · ' + s.orgName;
  $('#orgName').textContent = s.orgName; $('#title').textContent = s.title;
  if (s.logo) $('#logo').innerHTML = `<img src="${esc(s.logo)}" alt="">`;
  $('#heroBtn').onclick = () => { const t = $('#stCard'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if (!s.open) { $('#main').innerHTML = `<div class="card done-screen"><h2>קבלת הטפסים סגורה כרגע</h2><p class="mut">לפרטים יש לפנות למנהל.</p></div>`; return; }
  const pre = CFG.stations.find(x => x.id === params.get('s'));
  const preRegion = regions().find(r => regionSlug(r) === params.get('r'));
  if (pre) { station = pre.id; LOCK = { type: 'station', region: pre.region }; }
  else if (preRegion) {
    LOCK = { type: 'region', region: preRegion };
    const inR = CFG.stations.filter(x => x.region === preRegion); if (inR.length === 1) station = inR[0].id;
  }
  if (LOCK) $('#heroOrg').textContent = 'משטרת ישראל · ' + s.orgName + ' · ' + LOCK.region;
  for (const f of FORM.fields) if (f.type === 'date' && f.auto === 'today') values[f.id] = todayIL();
  render();
}

function regions() { const r = []; CFG.stations.forEach(s => { if (!r.includes(s.region)) r.push(s.region); }); return r; }

// מצב הקישור: s = תחנה קבועה, r = מרחב קבוע (בוחרים תחנה), בלי פרמטר = בחירה חופשית
let LOCK = null; // { type: 'station' | 'region', region }
function stationBlock() {
  const st = CFG.stations.find(x => x.id === station);
  if (LOCK && LOCK.type === 'station' && st) {
    return `<div class="mut" style="margin-bottom:6px">תחנה / יחידה</div><span class="chip">${esc(st.name)} · ${esc(st.region)}</span>`;
  }
  if (LOCK && LOCK.type === 'region') {
    const opts = CFG.stations.filter(x => x.region === LOCK.region);
    return `<div class="mut" style="margin-bottom:6px">מרחב</div><span class="chip">${esc(LOCK.region)}</span>
      <label class="f" style="margin-top:14px">באיזו תחנה / יחידה אתה משרת?</label>
      <select class="inp" id="selStation"><option value="">בחר את התחנה שלך…</option>${opts.map(o => `<option value="${o.id}" ${o.id === station ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select>`;
  }
  const curRegion = st ? st.region : (stationBlock.region || '');
  const opts = CFG.stations.filter(x => x.region === curRegion);
  return `<div class="row">
    <div><label class="f">מרחב</label><select class="inp" id="selRegion"><option value="">בחר…</option>${regions().map(r => `<option ${r === curRegion ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></div>
    <div><label class="f">תחנה / יחידה</label><select class="inp" id="selStation" ${curRegion ? '' : 'disabled'}><option value="">בחר…</option>${opts.map(o => `<option value="${o.id}" ${o.id === station ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></div>
  </div>`;
}

function render() {
  $('#main').innerHTML = `
    <div class="card" id="stCard">
      <h2>${esc(CFG.settings.title)}</h2>
      <p class="mut" style="margin:0 0 14px">${esc(CFG.settings.intro)}</p>
      ${stationBlock()}
    </div>
    <div style="height:14px"></div>
    <div class="mut" style="margin:0 4px 8px;font-size:13px">לחץ על כל שדה מסומן בטופס כדי למלא אותו. בסיום — חתימה ושליחה.</div>
    <div class="sheet-paper" id="paper">${FORM.pages.map((p, i) => `<div class="pg" data-p="${i}">${p.src ? `<img src="${esc(p.src)}" alt="הטופס">` : `<canvas></canvas>`}</div>`).join('')}</div>
    <div style="height:20px"></div>`;
  const r = $('#selRegion'), s = $('#selStation');
  if (r) r.onchange = () => { stationBlock.region = r.value; station = null; render(); };
  if (s) s.onchange = () => { station = s.value || null; update(); };
  FORM.pages.forEach(async (p, i) => {
    const pg = $(`.pg[data-p="${i}"]`);
    if (!p.src) { const c = await renderPage(FORM, i, {}, {}, 1240); const cv = pg.querySelector('canvas'); cv.replaceWith(c); }
  });
  drawFields();
  $('#dock').classList.remove('hidden');
  update();
  new ResizeObserver(sizeFonts).observe($('#paper'));
}

function drawFields() {
  $$('.fld').forEach(e => e.remove());
  for (const f of FORM.fields) {
    const pg = $(`.pg[data-p="${f.page}"]`); if (!pg) continue;
    const d = document.createElement('div');
    d.className = 'fld' + (f.required ? ' req' : '') + (f.type === 'signature' ? ' sig' : '') + (f.type === 'checkbox' ? ' cb' : '');
    d.dataset.id = f.id;
    Object.assign(d.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' });
    d.onclick = () => openField(f);
    pg.appendChild(d);
  }
  paintFields(); sizeFonts();
}

function filled(f) { return f.type === 'signature' ? !!sigs[f.id] : f.type === 'checkbox' ? values[f.id] === true : !!(values[f.id] && String(values[f.id]).trim()); }

function paintFields() {
  for (const f of FORM.fields) {
    const d = $(`.fld[data-id="${f.id}"]`); if (!d) continue;
    const ok = filled(f);
    d.classList.toggle('empty', !ok); d.classList.toggle('done', ok); d.classList.remove('err');
    if (f.type === 'signature') d.innerHTML = ok ? `<img src="${sigs[f.id]}" alt="">` : `<span class="ph">✍ ${esc(f.label)}</span>`;
    else d.innerHTML = ok ? esc(displayValue(f, values[f.id])) : `<span class="ph">${esc(f.label.split(' (')[0])}</span>`;
  }
}

function sizeFonts() {
  const pg = $('.pg'); if (!pg) return; const W = pg.clientWidth;
  for (const f of FORM.fields) { const d = $(`.fld[data-id="${f.id}"]`); if (d) d.style.fontSize = Math.max(8, (f.fontSize || 0.02) * W) + 'px'; }
}

const missing = () => FORM.fields.filter(f => f.required && !filled(f));

function update() {
  const req = FORM.fields.filter(f => f.required);
  const done = req.length - missing().length;
  $('#pbar').style.width = (req.length ? done / req.length * 100 : 100) + '%';
  $('#ptxt').textContent = `${done} מתוך ${req.length} שדות`;
  const b = $('#mainBtn');
  if (missing().length) { b.className = 'btn block'; b.textContent = done ? `המשך למילוי (${missing().length} נותרו)` : 'התחל מילוי'; b.onclick = () => openField(missing()[0]); }
  else if (!station) { b.className = 'btn block'; b.textContent = 'בחר את התחנה שלך'; b.onclick = () => { $('#stCard').scrollIntoView({ behavior: 'smooth', block: 'center' }); const s = $('#selStation:not([disabled])') || $('#selRegion'); if (s) s.focus(); toast('יש לבחור את התחנה שלך', 1); }; }
  else { b.className = 'btn block ok'; b.textContent = 'שליחת הטופס החתום'; b.onclick = submit; }
}

function closeModal() { const m = $('.modal'); if (m) m.remove(); }

function afterSave() { paintFields(); update(); closeModal(); const next = missing()[0]; if (next && openField.chain) setTimeout(() => openField(next), 120); }

function openField(f) {
  closeModal();
  if (f.type === 'date' && f.auto === 'today') { toast('התאריך ממולא אוטומטית'); return; }
  if (f.type === 'checkbox') { values[f.id] = !values[f.id]; paintFields(); update(); return; }
  const d = $(`.fld[data-id="${f.id}"]`); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'center' });
  openField.chain = true;
  if (f.type === 'signature') return openSig(f);
  const m = document.createElement('div'); m.className = 'modal';
  const t = f.type === 'number' ? 'text" inputmode="numeric" pattern="[0-9]*' : f.type === 'date' ? 'date' : 'text';
  const left = missing().filter(x => x.id !== f.id).length;
  m.innerHTML = `<div class="box">
    <h3>${esc(f.label)}${f.required ? ' <span style="color:var(--bad)">*</span>' : ''}</h3>
    <div class="mut">${f.required ? 'שדה חובה' : 'שדה רשות'}</div>
    <input class="inp" id="fv" type="${t}" autocomplete="off" style="margin-top:12px;font-size:18px" value="${esc(values[f.id] || '')}">
    <div class="err-box hidden" id="fe"></div>
    <div class="acts"><button class="btn light" id="fc">ביטול</button><button class="btn" id="fs">${left ? 'שמירה והבא' : 'שמירה'}</button></div></div>`;
  document.body.appendChild(m);
  const inp = $('#fv'); setTimeout(() => inp.focus(), 60);
  const save = () => {
    const v = inp.value.trim();
    if (f.required && !v) { $('#fe').textContent = 'זהו שדה חובה'; $('#fe').classList.remove('hidden'); return; }
    if (f.type === 'number' && v && !/^[\d\s-]+$/.test(v)) { $('#fe').textContent = 'ספרות בלבד'; $('#fe').classList.remove('hidden'); return; }
    if (f.minLen && v.replace(/\s/g, '').length < f.minLen) { $('#fe').textContent = `לפחות ${f.minLen} תווים`; $('#fe').classList.remove('hidden'); return; }
    values[f.id] = v; afterSave();
  };
  $('#fs').onclick = save; inp.onkeydown = e => { if (e.key === 'Enter') save(); };
  $('#fc').onclick = () => { openField.chain = false; closeModal(); };
  m.onclick = e => { if (e.target === m) { openField.chain = false; closeModal(); } };
}

function openSig(f) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box">
    <h3>${esc(f.label)}</h3><div class="mut">חתום עם האצבע בתוך המסגרת</div>
    <div class="pad"><canvas id="pc"></canvas><div class="base"></div><div class="hint" id="ph">חתום כאן</div></div>
    <div class="acts"><button class="btn light" id="sc">ניקוי</button><button class="btn" id="ss">אישור חתימה</button></div>
    <button class="btn light block" id="sx" style="margin-top:10px">ביטול</button></div>`;
  document.body.appendChild(m);
  const c = $('#pc'), ctx = c.getContext('2d'); const dpr = Math.max(1, window.devicePixelRatio || 1);
  const fit = () => { const r = c.getBoundingClientRect(); c.width = r.width * dpr; c.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a1a3f'; ctx.lineWidth = 2.6; };
  fit();
  let drawing = false, pts = [], strokes = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  const pos = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); drawing = true; const p = pos(e); pts = [p]; ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, 7); ctx.fillStyle = '#0a1a3f'; ctx.fill(); $('#ph').style.display = 'none'; strokes++; ext(p); };
  const ext = p => { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); };
  c.onpointermove = e => {
    if (!drawing) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs) {
      const p = pos(ev); pts.push(p); ext(p);
      if (pts.length >= 3) { const a = pts[pts.length - 3], b = pts[pts.length - 2]; const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, m2 = { x: (b.x + p.x) / 2, y: (b.y + p.y) / 2 }; ctx.beginPath(); ctx.moveTo(m1.x, m1.y); ctx.quadraticCurveTo(b.x, b.y, m2.x, m2.y); ctx.stroke(); }
    }
  };
  c.onpointerup = c.onpointercancel = () => { drawing = false; };
  $('#sc').onclick = () => { ctx.clearRect(0, 0, c.width, c.height); strokes = 0; minX = minY = 1e9; maxX = maxY = -1; $('#ph').style.display = ''; };
  $('#sx').onclick = () => { openField.chain = false; closeModal(); };
  $('#ss').onclick = () => {
    if (!strokes || (maxX - minX < 25 && maxY - minY < 12)) { toast('החתימה קצרה מדי — חתום שוב', 1); return; }
    const pad = 6, sx = Math.max(0, (minX - pad) * dpr), sy = Math.max(0, (minY - pad) * dpr);
    const sw = Math.min(c.width - sx, (maxX - minX + pad * 2) * dpr), sh = Math.min(c.height - sy, (maxY - minY + pad * 2) * dpr);
    const k = Math.min(1, 700 / sw);
    const o = document.createElement('canvas'); o.width = Math.round(sw * k); o.height = Math.round(sh * k);
    o.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, o.width, o.height);
    sigs[f.id] = o.toDataURL('image/png'); afterSave();
  };
}

async function submit() {
  const b = $('#mainBtn'); b.disabled = true; b.textContent = 'שולח…';
  try {
    const r = await api('/api/public/submit', { method: 'POST', body: { station, formVersion: FORM.version, values, signatures: sigs } });
    done(r);
  } catch (e) {
    b.disabled = false; update(); toast(e.message, 1);
    if (e.status === 409 && /עודכן/.test(e.message)) setTimeout(() => location.reload(), 2500);
  }
}

function done(r) {
  $('#dock').classList.add('hidden'); $('#hero').classList.add('hidden');
  const st = CFG.stations.find(x => x.id === station);
  const nameF = FORM.fields.find(f => f.type === 'text');
  $('#main').innerHTML = `<div class="card done-screen">
    <div class="ic">${ICON_OK}</div>
    <h2>${esc(CFG.settings.successText)}</h2>
    <p class="mut">${nameF ? esc(values[nameF.id]) + ' · ' : ''}${esc(st ? st.name : '')}<br>${fmtDate(r.createdAt)} · אסמכתא ${esc(r.id.slice(0, 6).toUpperCase())}</p>
    <button class="btn ghost" id="copy">שמירת עותק של הטופס (PDF)</button>
  </div>`;
  window.scrollTo(0, 0);
  $('#copy').onclick = async () => {
    const pdf = new PdfBuilder();
    for (let i = 0; i < FORM.pages.length; i++) { const c = await renderPage(FORM, i, values, sigs, 1240); pdf.addJpeg(await canvasToJpeg(c), c.width, c.height); }
    downloadBlob(pdf.build(), 'טופס-חתום.pdf');
  };
}

boot();
