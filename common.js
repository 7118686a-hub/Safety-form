// משותף לדף השוטר ולדף הניהול: קריאות שרת, ציור הטופס, ויצירת PDF (ללא ספריות חיצוניות)
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// מזהה קצר לכל מרחב (לקישור)
const REGION_SLUGS = { 'מרחב ציון': 'zion', 'מרחב קדם': 'kedem', 'מרחב דוד': 'david', 'מחוז ירושלים': 'mahoz' };
function regionSlug(name) {
  if (REGION_SLUGS[name]) return REGION_SLUGS[name];
  let h = 5381; for (const ch of name) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return 'r' + h.toString(36);
}

async function api(path, opts = {}) {
  const o = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (opts.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
  let r;
  try { r = await fetch(path, o); } catch (e) { throw new Error('אין חיבור לשרת. בדוק את האינטרנט ונסה שוב.'); }
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch (e) { d = { error: t }; }
  if (!r.ok) { const err = new Error(d.error || 'שגיאה'); err.status = r.status; throw err; }
  return d;
}

function toast(msg, bad) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(t._h); t._h = setTimeout(() => t.className = '', 3200);
}

const imgCache = {};
function loadImage(src) {
  if (!imgCache[src]) imgCache[src] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('טעינת תמונה נכשלה')); i.src = src; });
  return imgCache[src];
}

const fmtDate = iso => { const d = new Date(iso); return d.toLocaleDateString('he-IL', { timeZone: 'Asia/Jerusalem' }) + ' ' + d.toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }); };
const todayIL = () => new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date()).replace(/\//g, '.');
function displayValue(f, v) {
  if (f.type === 'checkbox') return v ? '✓' : '';
  if (f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v || '')) { const [y, m, d] = v.split('-'); return `${d}.${m}.${y}`; }
  return v == null ? '' : String(v);
}

// דף ריק לדוגמה כשעדיין לא הועלה הטופס המקורי
function drawBlankPage(ctx, W, H, form, pageIdx) {
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0b1f3a'; ctx.textAlign = 'center'; ctx.direction = 'rtl';
  ctx.font = `700 ${W * 0.034}px Heebo, Arial, sans-serif`;
  ctx.fillText('טופס לדוגמה', W / 2, H * 0.12);
  ctx.fillStyle = '#8a94a6'; ctx.font = `400 ${W * 0.018}px Heebo, Arial, sans-serif`;
  ctx.fillText('הטופס המקורי יוצב כאן — בלי שינוי בנוסח ובעיצוב', W / 2, H * 0.16);
  ctx.strokeStyle = '#d7dce5'; ctx.lineWidth = 2; ctx.strokeRect(W * 0.06, H * 0.05, W * 0.88, H * 0.9);
  ctx.textAlign = 'right'; ctx.fillStyle = '#0b1f3a'; ctx.font = `500 ${W * 0.02}px Heebo, Arial, sans-serif`;
  for (const f of form.fields.filter(f => f.page === pageIdx)) {
    ctx.fillText(f.label + ':', W * (f.x + f.w) + W * 0.17, H * (f.y + f.h * 0.68));
    ctx.beginPath(); ctx.moveTo(W * f.x, H * (f.y + f.h)); ctx.lineTo(W * (f.x + f.w), H * (f.y + f.h)); ctx.stroke();
  }
}

// ציור עמוד אחד של טופס חתום על קנבס ברוחב W
async function renderPage(form, pageIdx, values, signatures, W) {
  const pg = form.pages[pageIdx];
  const H = Math.round(W * pg.h / pg.w);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  if (pg.src) { const img = await loadImage(pg.src); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); }
  else drawBlankPage(ctx, W, H, form, pageIdx);
  for (const f of form.fields.filter(f => f.page === pageIdx)) {
    const x = f.x * W, y = f.y * H, w = f.w * W, h = f.h * H;
    if (f.type === 'signature') {
      const s = signatures && signatures[f.id];
      if (s) { const im = await loadImage(s); const k = Math.min(w / im.width, h / im.height); const iw = im.width * k, ih = im.height * k; ctx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
      continue;
    }
    const txt = displayValue(f, values && values[f.id]);
    if (!txt) continue;
    let fs = (f.fontSize || 0.02) * W;
    ctx.fillStyle = '#10204a'; ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
    ctx.font = `500 ${fs}px Heebo, Arial, sans-serif`;
    while (ctx.measureText(txt).width > w * 0.96 && fs > 6) { fs -= 0.5; ctx.font = `500 ${fs}px Heebo, Arial, sans-serif`; }
    if (f.type === 'checkbox') { ctx.textAlign = 'center'; ctx.font = `700 ${Math.min(h, w) * 0.9}px Arial`; ctx.fillText(txt, x + w / 2, y + h / 2); }
    else { ctx.textAlign = 'right'; ctx.fillText(txt, x + w - w * 0.02, y + h / 2); }
  }
  return c;
}

// ---------- כותב PDF מינימלי: כל עמוד = תמונת JPEG בגודל A4 ----------
class PdfBuilder {
  constructor() { this.pages = []; }
  addJpeg(bytes, wPx, hPx) { this.pages.push({ bytes, wPx, hPx }); }
  build() {
    const enc = new TextEncoder(); const parts = []; const offsets = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const n = this.pages.length; const objCount = 2 + n * 3;
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const obj = (i, body) => { offsets[i] = len; push(`${i} 0 obj\n`); body(); push('\nendobj\n'); };
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    const kids = this.pages.map((_, k) => `${3 + k * 3} 0 R`).join(' ');
    obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
    this.pages.forEach((p, k) => {
      const pi = 3 + k * 3, ci = pi + 1, ii = pi + 2;
      const PW = 595.28, PH = 841.89; const s = Math.min(PW / p.wPx, PH / p.hPx);
      const dw = p.wPx * s, dh = p.hPx * s, dx = (PW - dw) / 2, dy = (PH - dh) / 2;
      obj(pi, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im${k} ${ii} 0 R >> >> /Contents ${ci} 0 R >>`));
      const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im${k} Do Q`;
      obj(ci, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
      obj(ii, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.wPx} /Height ${p.hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); push(p.bytes); push('\nendstream'); });
    });
    const xref = len;
    let x = `xref\n0 ${objCount + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objCount; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    push(x + `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }
}
async function canvasToJpeg(c, q = 0.82) {
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
  return new Uint8Array(await blob.arrayBuffer());
}
function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
