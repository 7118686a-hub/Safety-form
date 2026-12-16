// דף השוטר: 1. בחירת תחנה  2. פרטים  3. חתימה  4. שליחה — והטופס המקורי מתמלא בזמן אמת
let CFG, FORM, station = null, values = {}, sigs = {};
const params = new URLSearchParams(location.search);

const ICON_OK = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
const CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';

async function boot() {
  try { CFG = await api('/api/public/config'); }
  catch (e) { $('#main').innerHTML = `<div class="card"><h2>לא ניתן לטעון את הטופס</h2><p class="mut">${esc(e.message)}</p><button class="btn" onclick="location.reload()">נסה שוב</button></div>`; return; }
  FORM = CFG.form;
  const s = CFG.settings;
  document.title = s.title + ' · ' + s.orgName;
  $('#orgName').textContent = s.orgName; $('#title').textContent = s.title;
  if (s.logo) $('#logo').innerHTML = `<img src="${esc(s.logo)}" alt="">`;
  $('#heroBtn').onclick = () => goTo(firstMissing());
  if (!s.open) { $('#hero').classList.add('hidden'); $('#main').innerHTML = `<div class="card done-screen"><h2>קבלת הטפסים סגורה כרגע</h2><p class="mut">לפרטים יש לפנות למנהל.</p></div>`; return; }
  const pre = CFG.stations.find(x => x.id === params.get('s'));
  const preRegion = regions().find(r => regionSlug(r) === params.get('r'));
  if (pre) { station = pre.id; curRegion = pre.region; }
  else if (preRegion) {
    curRegion = preRegion;
    const inR = CFG.stations.filter(x => x.region === preRegion); if (inR.length === 1) station = inR[0].id;
  }
  setHeroRegion();
  for (const f of FORM.fields) if (f.type === 'date' && f.auto === 'today') values[f.id] = todayIL();
  render();
}

function regions() { const r = []; CFG.stations.forEach(s => { if (!r.includes(s.region)) r.push(s.region); }); return r; }
const inputFields = () => FORM.fields.filter(f => f.type !== 'signature' && !(f.type === 'date' && f.auto === 'today'));
const sigFields = () => FORM.fields.filter(f => f.type === 'signature');
function filled(f) { return f.type === 'signature' ? !!sigs[f.id] : f.type === 'checkbox' ? values[f.id] === true : !!(values[f.id] && String(values[f.id]).trim()); }
function fieldError(f) {
  const v = String(values[f.id] || '').trim();
  if (f.required && !filled(f)) return 'שדה חובה';
  if (f.type === 'number' && v && !/^[\d\s-]+$/.test(v)) return 'ספרות בלבד';
  if (f.minLen && v && v.replace(/\s/g, '').length < f.minLen) return `לפחות ${f.minLen} תווים`;
  return '';
}

// ---------- מבנה הדף ----------
function stepHead(n, title, sub, id) {
  return `<div class="step-h"><span class="step-n" id="sn-${id}">${n}</span><div><h2>${title}</h2>${sub ? `<div class="mut">${sub}</div>` : ''}</div></div>`;
}

let curRegion = '';
function setHeroRegion() {
  const s = CFG.settings;
  $('#heroOrg').textContent = 'משטרת ישראל · ' + s.orgName + (curRegion && curRegion !== s.orgName ? ' · ' + curRegion : '');
}
// בחירת מרחב ותחנה. הקישור רק מסמן מראש; לחיצה נוספת על הבחירה מבטלת אותה
function stationHtml() {
  const opt = (attr, id, name, on, sm) => `<button class="opt ${sm ? 'sm' : ''} ${on ? 'on' : ''}" ${attr}="${esc(id)}"><span class="dot">${CHECK}</span>${esc(name)}</button>`;
  return `<div class="mut" style="margin:0 2px 8px">המרחב שלך</div>
    <div class="opts" style="margin-bottom:14px">${regions().map(r => opt('data-rg', r, r, r === curRegion, true)).join('')}</div>
    ${curRegion ? `<div class="mut" style="margin:0 2px 8px">באיזו תחנה / יחידה אתה משרת?</div>
    <div class="opts">${CFG.stations.filter(x => x.region === curRegion).map(o => opt('data-st', o.id, o.name, o.id === station)).join('')}</div>` : ''}`;
}

function render() {
  const sf = sigFields();
  $('#main').innerHTML = `
    <section class="card step" id="step-st">${stepHead(1, 'המרחב והתחנה שלך', 'אם נבחר משהו לא נכון — לחץ עליו שוב או בחר אחר', 'st')}<div id="stBox">${stationHtml()}</div></section>

    <section class="card step" id="step-det">${stepHead(2, 'הפרטים שלך', 'כל השדות חובה', 'det')}
      <div class="grid2">${inputFields().map(f => f.type === 'checkbox'
        ? `<label class="cbx" data-f="${f.id}"><input type="checkbox" data-in="${f.id}" ${values[f.id] ? 'checked' : ''}> ${esc(f.label)}</label>`
        : `<div class="fi" data-f="${f.id}"><label class="f" for="in-${f.id}">${esc(f.label)}${f.required ? ' <b class="req">*</b>' : ''}</label>
            <input class="inp big" id="in-${f.id}" data-in="${f.id}" ${f.type === 'number' ? 'inputmode="numeric" pattern="[0-9]*"' : f.type === 'date' ? 'type="date"' : ''} autocomplete="off" enterkeyhint="next" value="${esc(values[f.id] || '')}">
            <div class="ferr"></div></div>`).join('')}</div>
    </section>

    ${sf.map((f, i) => `<section class="card step" id="step-sig-${f.id}">${stepHead(3 + i, esc(f.label), 'חתום עם האצבע בתוך המסגרת', 'sig-' + f.id)}
      <div class="pad big" data-pad="${f.id}"><canvas></canvas><div class="base"></div><div class="hint">✍ חתום כאן</div></div>
      <div class="row" style="margin-top:10px"><button class="btn light sm" data-clear="${f.id}">ניקוי וחתימה מחדש</button><span class="sig-ok mut" data-sigok="${f.id}"></span></div>
    </section>`).join('')}

    <section class="card step" id="step-prev">${stepHead(3 + sf.length, 'הטופס שלך', 'כך ייראה הטופס החתום. אפשר גם ללחוץ על שדה בטופס כדי לתקן.', 'prev')}
      <div class="sheet-paper" id="paper">${FORM.pages.map((p, i) => `<div class="pg" data-p="${i}">${p.src ? `<img src="${esc(p.src)}" alt="הטופס">` : '<canvas></canvas>'}</div>`).join('')}</div>
    </section>
    <div style="height:10px"></div>`;

  // בחירת מרחב / תחנה
  bindStation();

  // שדות
  $$('[data-in]').forEach(inp => {
    const f = FORM.fields.find(x => x.id === inp.dataset.in);
    inp.oninput = () => { values[f.id] = inp.type === 'checkbox' ? inp.checked : inp.value; inp.closest('.fi, .cbx').classList.remove('bad'); paintFields(); update(); };
    inp.onchange = inp.oninput;
    inp.onblur = () => showErr(f);
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const all = $$('input.inp[data-in]'); const i = all.indexOf(inp); if (all[i + 1]) all[i + 1].focus(); else { inp.blur(); goTo(firstMissing()); } } };
  });

  // חתימות
  sf.forEach(f => makePad(f));

  FORM.pages.forEach(async (p, i) => { if (!p.src) { const c = await renderPage(FORM, i, {}, {}, 1240); $(`.pg[data-p="${i}"] canvas`).replaceWith(c); } });
  drawFields();
  $('#dock').classList.remove('hidden');
  update();
  new ResizeObserver(sizeFonts).observe($('#paper'));
}

function clearAutoUnit(prev) {
  if (prev && values.unit === prev.name) { values.unit = ''; const i = $('#in-unit'); if (i) i.value = ''; }
}
function bindStation() {
  $$('[data-rg]').forEach(b => b.onclick = () => {
    const prev = CFG.stations.find(x => x.id === station);
    curRegion = curRegion === b.dataset.rg ? '' : b.dataset.rg;
    station = null; clearAutoUnit(prev);
    const inR = CFG.stations.filter(x => x.region === curRegion);
    if (inR.length === 1) { station = inR[0].id; if (!values.unit) { values.unit = inR[0].name; const i = $('#in-unit'); if (i) i.value = inR[0].name; } }
    $('#stBox').innerHTML = stationHtml(); bindStation(); setHeroRegion(); paintFields(); update();
  });
  $$('[data-st]').forEach(b => b.onclick = () => {
    const prev = CFG.stations.find(x => x.id === station);
    // לחיצה נוספת על התחנה שנבחרה מבטלת את הבחירה
    if (station === b.dataset.st) {
      station = null; b.classList.remove('on');
      if (prev && values.unit === prev.name) { values.unit = ''; const i = $('#in-unit'); if (i) i.value = ''; }
      paintFields(); update(); return;
    }
    station = b.dataset.st; $$('[data-st]').forEach(x => x.classList.toggle('on', x === b));
    // מילוי מוצע ליחידה לפי התחנה (ניתן לשינוי)
    const st = CFG.stations.find(x => x.id === station);
    const unit = FORM.fields.find(f => f.id === 'unit');
    if (unit && (!values.unit || (prev && values.unit === prev.name))) { values.unit = st.name; const i = $('#in-unit'); if (i) i.value = st.name; }
    paintFields(); update();
    setTimeout(() => goTo(firstMissing(), true), 250);
  });
}

function showErr(f) {
  const box = $(`[data-f="${f.id}"]`); if (!box) return;
  const e = fieldError(f); const el = box.querySelector('.ferr');
  if (el) el.textContent = e && (values[f.id] !== undefined) ? e : '';
  box.classList.toggle('bad', !!(e && values[f.id] !== undefined));
}

// ---------- לוח חתימה ----------
function makePad(f) {
  const wrap = $(`[data-pad="${f.id}"]`), c = wrap.querySelector('canvas'), ctx = c.getContext('2d');
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  let strokes = 0, drawing = false, pts = [], minX, minY, maxX, maxY;
  const reset = () => { const r = c.getBoundingClientRect(); c.width = r.width * dpr; c.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#0a1a3f'; ctx.lineWidth = 2.8; strokes = 0; minX = minY = 1e9; maxX = maxY = -1; wrap.classList.remove('signed'); };
  reset();
  const pos = e => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const ext = p => { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); };
  c.onpointerdown = e => { e.preventDefault(); c.setPointerCapture(e.pointerId); drawing = true; const p = pos(e); pts = [p]; ext(p); ctx.beginPath(); ctx.arc(p.x, p.y, 1.3, 0, 7); ctx.fillStyle = '#0a1a3f'; ctx.fill(); wrap.classList.add('signed'); strokes++; };
  c.onpointermove = e => {
    if (!drawing) return; e.preventDefault();
    for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) {
      const p = pos(ev); pts.push(p); ext(p);
      if (pts.length >= 3) { const a = pts[pts.length - 3], b = pts[pts.length - 2]; ctx.beginPath(); ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.quadraticCurveTo(b.x, b.y, (b.x + p.x) / 2, (b.y + p.y) / 2); ctx.stroke(); }
    }
  };
  const end = () => {
    if (!drawing) return; drawing = false;
    if (maxX - minX < 25 && maxY - minY < 12) { delete sigs[f.id]; } else {
      const pad = 6, sx = Math.max(0, (minX - pad) * dpr), sy = Math.max(0, (minY - pad) * dpr);
      const sw = Math.min(c.width - sx, (maxX - minX + pad * 2) * dpr), sh = Math.min(c.height - sy, (maxY - minY + pad * 2) * dpr);
      const k = Math.min(1, 700 / sw); const o = document.createElement('canvas'); o.width = Math.round(sw * k); o.height = Math.round(sh * k);
      o.getContext('2d').drawImage(c, sx, sy, sw, sh, 0, 0, o.width, o.height);
      sigs[f.id] = o.toDataURL('image/png');
    }
    paintFields(); update();
  };
  c.onpointerup = c.onpointercancel = end;
  $(`[data-clear="${f.id}"]`).onclick = () => { ctx.clearRect(0, 0, c.width, c.height); reset(); delete sigs[f.id]; paintFields(); update(); };
}

// ---------- הטופס המקורי (תצוגה חיה) ----------
function drawFields() {
  for (const f of FORM.fields) {
    const pg = $(`.pg[data-p="${f.page}"]`); if (!pg) continue;
    const d = document.createElement('div');
    d.className = 'fld' + (f.type === 'signature' ? ' sig' : '') + (f.type === 'checkbox' ? ' cb' : '');
    d.dataset.id = f.id;
    Object.assign(d.style, { left: f.x * 100 + '%', top: f.y * 100 + '%', width: f.w * 100 + '%', height: f.h * 100 + '%' });
    d.onclick = () => f.type === 'signature' ? goTo('sig-' + f.id) : focusField(f);
    pg.appendChild(d);
  }
  paintFields(); sizeFonts();
}
function paintFields() {
  for (const f of FORM.fields) {
    const d = $(`.fld[data-id="${f.id}"]`); if (!d) continue;
    const ok = filled(f); d.classList.toggle('empty', !ok); d.classList.toggle('done', ok);
    if (f.type === 'signature') d.innerHTML = ok ? `<img src="${sigs[f.id]}" alt="">` : `<span class="ph">✍ ${esc(f.label)}</span>`;
    else d.innerHTML = ok ? esc(displayValue(f, values[f.id])) : `<span class="ph">${esc(f.label.split(' (')[0])}</span>`;
  }
}
function sizeFonts() {
  const pg = $('.pg'); if (!pg) return; const W = pg.clientWidth;
  for (const f of FORM.fields) { const d = $(`.fld[data-id="${f.id}"]`); if (d) d.style.fontSize = Math.max(7, (f.fontSize || 0.02) * W) + 'px'; }
}

// ---------- ניווט והתקדמות ----------
function firstMissing() {
  if (!station) return 'st';
  const f = inputFields().find(f => fieldError(f)); if (f) return 'f:' + f.id;
  const s = sigFields().find(f => f.required && !sigs[f.id]); if (s) return 'sig-' + s.id;
  return 'prev';
}
function focusField(f) { const i = $(`#in-${f.id}`); if (!i) return; i.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => i.focus({ preventScroll: true }), 350); }
function goTo(target, quiet) {
  if (target.startsWith('f:')) { const f = FORM.fields.find(x => x.id === target.slice(2)); if (!quiet) { if (values[f.id] === undefined) values[f.id] = ''; showErr(f); } return focusField(f); }
  const el = $('#step-' + target); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function update() {
  const inF = inputFields(), sf = sigFields();
  const stepsOk = { st: !!station, det: inF.every(f => !fieldError(f)) };
  sf.forEach(f => stepsOk['sig-' + f.id] = !f.required || !!sigs[f.id]);
  const allOk = Object.values(stepsOk).every(Boolean);
  stepsOk.prev = allOk;
  for (const [k, ok] of Object.entries(stepsOk)) { const n = $('#sn-' + k); if (n) { n.classList.toggle('ok', ok); n.closest('.step').classList.toggle('ok', ok); } }
  $$('[data-sigok]').forEach(e => e.textContent = sigs[e.dataset.sigok] ? '✓ החתימה נקלטה' : '');
  const total = 1 + inF.filter(f => f.required).length + sf.filter(f => f.required).length;
  const done = (station ? 1 : 0) + inF.filter(f => f.required && !fieldError(f)).length + sf.filter(f => f.required && sigs[f.id]).length;
  $('#pbar').style.width = (done / total * 100) + '%';
  $('#ptxt').textContent = allOk ? 'הכול מוכן ✓' : `${done} מתוך ${total}`;
  const b = $('#mainBtn');
  if (allOk) { b.className = 'btn block ok'; b.textContent = 'שליחת הטופס החתום'; b.onclick = submit; }
  else {
    const m = firstMissing(); b.className = 'btn block';
    b.textContent = m === 'st' ? 'בחר את התחנה שלך' : m.startsWith('f:') ? 'המשך למילוי הפרטים' : 'המשך לחתימה';
    b.onclick = () => goTo(m);
  }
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
