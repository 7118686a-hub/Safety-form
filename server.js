// מערכת חתימה על טפסים — שרת Node ללא תלויות חובה (pg נדרש רק כשמוגדר DATABASE_URL)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { makeStore } = require('./storage');

const PORT = process.env.PORT || 3000;
const store = makeStore();

// ---------- ברירות מחדל ----------
const DEFAULT_STATIONS = [
  { id: 'mateh-zion', name: 'מטה מרחב ציון', region: 'מרחב ציון', expected: 0 },
  { id: 'moriah', name: 'תחנת מוריה', region: 'מרחב ציון', expected: 0 },
  { id: 'lev-habira', name: 'תחנת לב הבירה', region: 'מרחב ציון', expected: 0 },
  { id: 'beit-shemesh', name: 'תחנת בית שמש', region: 'מרחב ציון', expected: 0 },
  { id: 'harel', name: 'תחנת הראל', region: 'מרחב ציון', expected: 0 },
  { id: 'mateh-kedem', name: 'מטה מרחב קדם', region: 'מרחב קדם', expected: 0 },
  { id: 'oz', name: 'תחנת עוז', region: 'מרחב קדם', expected: 0 },
  { id: 'shalem', name: 'תחנת שלם', region: 'מרחב קדם', expected: 0 },
  { id: 'shafat', name: 'תחנת שפט', region: 'מרחב קדם', expected: 0 },
  { id: 'david', name: 'מרחב דוד', region: 'מרחב דוד', expected: 0 },
  { id: 'mateh-mahoz', name: 'מטה מחוז', region: 'מחוז ירושלים', expected: 0 },
  { id: 'agam', name: 'אג״מ ירושלים', region: 'מחוז ירושלים', expected: 0 },
  { id: 'aham', name: 'אח״מ ירושלים', region: 'מחוז ירושלים', expected: 0 },
  { id: 'yamar', name: 'ימ״ר ירושלים', region: 'מחוז ירושלים', expected: 0 },
  { id: 'atan', name: 'את״ן ירושלים', region: 'מחוז ירושלים', expected: 0 },
];
const DEFAULT_SETTINGS = {
  orgName: 'מחוז ירושלים',
  title: 'הצהרת בטיחות — ידיעה והבנת סיכונים',
  intro: 'יש למלא את כל השדות המסומנים בטופס ולחתום בתחתיתו. כל השדות חובה.',
  successText: 'הטופס נחתם ונשלח בהצלחה. תודה!',
  logo: null,
  open: true,
};
const FS = 0.026; // גודל כתב בשדות (יחסית לרוחב הדף)
const DEFAULT_FORM = {
  version: 1,
  pages: [{ src: '/form-1.png', w: 1240, h: 1754 }],
  fields: [
    { id: 'name', label: 'שם', type: 'text', page: 0, x: 0.625, y: 0.3649, w: 0.226, h: 0.033, required: true, key: false, fontSize: FS },
    { id: 'pn', label: 'מ.א (מספר אישי)', type: 'number', page: 0, x: 0.419, y: 0.3649, w: 0.181, h: 0.033, required: true, key: true, fontSize: FS },
    { id: 'rank', label: 'דרגה', type: 'text', page: 0, x: 0.238, y: 0.3649, w: 0.161, h: 0.033, required: true, key: false, fontSize: FS },
    { id: 'unit', label: 'יחידה', type: 'text', page: 0, x: 0.516, y: 0.4675, w: 0.266, h: 0.033, required: true, key: false, fontSize: FS },
    { id: 'role', label: 'תפקיד', type: 'text', page: 0, x: 0.266, y: 0.4675, w: 0.218, h: 0.033, required: true, key: false, fontSize: FS },
    { id: 'sig', label: 'חתימה', type: 'signature', page: 0, x: 0.145, y: 0.7697, w: 0.226, h: 0.057, required: true, key: false, fontSize: FS },
  ],
};

// ---------- עזרים ----------
const send = (res, code, obj, headers = {}) => {
  const body = typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': typeof obj === 'object' && !Buffer.isBuffer(obj) ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', ...headers });
  res.end(body);
};
const readBody = (req, limit) => new Promise((resolve, reject) => {
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('גודל הבקשה חורג'), { status: 413 })); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('JSON שגוי'), { status: 400 })); } });
  req.on('error', reject);
});
const clientIp = req => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
const todayIL = () => new Intl.DateTimeFormat('he-IL', { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date()).replace(/\//g, '.');

// הגבלת קצב פשוטה לפי IP
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); let b = buckets.get(key);
  if (!b || now > b.reset) { b = { n: 0, reset: now + windowMs }; buckets.set(key, b); }
  b.n++; return b.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (now > b.reset) buckets.delete(k); }, 60000).unref();

// ---------- הגדרות ----------
async function getSettings() { return { ...DEFAULT_SETTINGS, ...(await store.kvGet('settings') || {}) }; }
async function getStations() { return (await store.kvGet('stations')) || DEFAULT_STATIONS; }
async function getForm(version) {
  const cur = (await store.kvGet('form:current')) || DEFAULT_FORM;
  if (!version || version === cur.version) return cur;
  return (await store.kvGet('form:v' + version)) || (version === 1 ? DEFAULT_FORM : null);
}

// ---------- הזדהות מנהלים ----------
let SECRET;
async function secret() {
  if (SECRET) return SECRET;
  SECRET = process.env.SESSION_SECRET || await store.kvGet('secret');
  if (!SECRET) { SECRET = crypto.randomBytes(32).toString('hex'); await store.kvSet('secret', SECRET); }
  return SECRET;
}
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
async function getUsers() { return (await store.kvGet('users')) || []; }
async function makeToken(u) {
  const payload = Buffer.from(JSON.stringify({ u, exp: Date.now() + 1000 * 60 * 60 * 12 })).toString('base64url');
  const sig = crypto.createHmac('sha256', await secret()).update(payload).digest('base64url');
  return payload + '.' + sig;
}
async function currentUser(req) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const good = crypto.createHmac('sha256', await secret()).update(payload).digest('base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  let data; try { data = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch (e) { return null; }
  if (data.exp < Date.now()) return null;
  const user = (await getUsers()).find(x => x.u === data.u);
  return user ? { u: user.u, name: user.name, role: user.role, scope: user.scope || 'all' } : null;
}
const cookie = (req, val, maxAge) => {
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') ? '; Secure' : '';
  return `sid=${val}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secure}`;
};
// אילו תחנות מנהל רשאי לראות
async function allowedStations(user) {
  const st = await getStations();
  if (user.scope === 'all') return st;
  return st.filter(s => s.region === user.scope);
}

// ---------- קבצים סטטיים ----------
const STATIC = {
  '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'],
  '/admin': ['admin.html', 'text/html'], '/admin.html': ['admin.html', 'text/html'],
  '/app.css': ['app.css', 'text/css'], '/common.js': ['common.js', 'text/javascript'],
  '/sign.js': ['sign.js', 'text/javascript'], '/admin.js': ['admin.js', 'text/javascript'],
  '/form-1.png': ['form-1.png', 'image/png'],
  '/logo.png': ['logo.png', 'image/png'],
};

// ---------- ניתוב ----------
async function handle(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const method = req.method;

  if (method === 'GET' && STATIC[p]) {
    const [file, type] = STATIC[p];
    return send(res, 200, fs.readFileSync(path.join(__dirname, file)), { 'Content-Type': type.startsWith('text') ? type + '; charset=utf-8' : type, 'Cache-Control': 'no-cache' });
  }
  if (method === 'GET' && p === '/health') return send(res, 200, 'ok');

  if (method === 'GET' && p.startsWith('/asset/')) {
    const a = await store.assetGet(p.slice(7));
    if (!a) return send(res, 404, 'לא נמצא');
    return send(res, 200, a.buf, { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=31536000, immutable' });
  }

  // ----- ציבורי -----
  if (method === 'GET' && p === '/api/public/config') {
    const s = await getSettings(); const form = await getForm();
    const stations = (await getStations()).map(x => ({ id: x.id, name: x.name, region: x.region }));
    return send(res, 200, { settings: { orgName: s.orgName, title: s.title, intro: s.intro, successText: s.successText, logo: s.logo, open: s.open }, stations, form });
  }

  if (method === 'POST' && p === '/api/public/submit') {
    const ip = clientIp(req);
    if (limited('sub:' + ip, 30, 10 * 60 * 1000)) return send(res, 429, { error: 'יותר מדי ניסיונות. נסה שוב בעוד מספר דקות.' });
    const body = await readBody(req, 3 * 1024 * 1024);
    const s = await getSettings();
    if (!s.open) return send(res, 403, { error: 'קבלת הטפסים סגורה כרגע.' });
    const stations = await getStations();
    if (!stations.find(x => x.id === body.station)) return send(res, 400, { error: 'יש לבחור תחנה / יחידה.' });
    const form = await getForm();
    if (body.formVersion !== form.version) return send(res, 409, { error: 'הטופס עודכן. יש לרענן את הדף ולמלא מחדש.' });
    const values = {}, signatures = {}; let keyValue = null;
    for (const f of form.fields) {
      let v = (body.values || {})[f.id];
      if (f.type === 'signature') {
        const sig = (body.signatures || {})[f.id];
        if (sig) {
          if (typeof sig !== 'string' || !sig.startsWith('data:image/png;base64,') || sig.length > 600000) return send(res, 400, { error: 'חתימה לא תקינה' });
          signatures[f.id] = sig;
        } else if (f.required) return send(res, 400, { error: `חסרה חתימה: ${f.label}` });
        continue;
      }
      if (f.type === 'date' && f.auto === 'today') v = todayIL();
      if (f.type === 'checkbox') { v = v === true; if (f.required && !v) return send(res, 400, { error: `יש לסמן: ${f.label}` }); values[f.id] = v; continue; }
      v = typeof v === 'string' ? v.trim().slice(0, 300) : (v == null ? '' : String(v).slice(0, 300));
      if (f.required && !v) return send(res, 400, { error: `שדה חובה חסר: ${f.label}` });
      if (f.type === 'number' && v && !/^[\d\s-]+$/.test(v)) return send(res, 400, { error: `${f.label}: ספרות בלבד` });
      if (f.minLen && v.replace(/\s/g, '').length < f.minLen) return send(res, 400, { error: `${f.label}: לפחות ${f.minLen} תווים` });
      values[f.id] = v;
      if (f.key && v) keyValue = v.replace(/\D/g, '') || v;
    }
    if (keyValue && !s.allowDuplicates) {
      const ex = await store.subFindKey(keyValue);
      if (ex) return send(res, 409, { error: 'כבר נקלטה חתימה עם המספר האישי הזה. אם מדובר בטעות, פנה למנהל.' });
    }
    try {
      const rec = await store.subAdd({ station: body.station, keyValue: s.allowDuplicates ? null : keyValue, formVersion: form.version, values, signatures, ip });
      return send(res, 200, { ok: true, id: rec.id, createdAt: rec.createdAt });
    } catch (e) {
      if (e.code === 'DUP') return send(res, 409, { error: 'כבר נקלטה חתימה עם המספר האישי הזה. אם מדובר בטעות, פנה למנהל.' });
      throw e;
    }
  }

  // ----- כניסת מנהלים -----
  if (p === '/api/admin/setup-needed' && method === 'GET') return send(res, 200, { needed: (await getUsers()).length === 0 });
  if (p === '/api/admin/setup' && method === 'POST') {
    const users = await getUsers();
    if (users.length) return send(res, 403, { error: 'המערכת כבר הוגדרה' });
    const b = await readBody(req, 10000);
    if (process.env.SETUP_CODE && b.code !== process.env.SETUP_CODE) return send(res, 403, { error: 'קוד הקמה שגוי' });
    if (!b.u || !b.pw || b.pw.length < 8) return send(res, 400, { error: 'שם משתמש וסיסמה של 8 תווים לפחות' });
    const salt = crypto.randomBytes(16).toString('hex');
    await store.kvSet('users', [{ u: b.u.trim().toLowerCase(), name: (b.name || b.u).trim(), role: 'main', scope: 'all', salt, hash: hashPw(b.pw, salt) }]);
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, await makeToken(b.u.trim().toLowerCase()), 43200) });
  }
  if (p === '/api/admin/login' && method === 'POST') {
    const ip = clientIp(req);
    if (limited('login:' + ip, 10, 15 * 60 * 1000)) return send(res, 429, { error: 'יותר מדי ניסיונות. נסה שוב בעוד רבע שעה.' });
    const b = await readBody(req, 10000);
    const user = (await getUsers()).find(x => x.u === String(b.u || '').trim().toLowerCase());
    if (!user || hashPw(String(b.pw || ''), user.salt) !== user.hash) return send(res, 401, { error: 'שם משתמש או סיסמה שגויים' });
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, await makeToken(user.u), 43200) });
  }
  if (p === '/api/admin/logout' && method === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, '', 0) });

  if (p.startsWith('/api/admin/')) {
    const user = await currentUser(req);
    if (!user) return send(res, 401, { error: 'נדרשת התחברות' });
    const isMain = user.role === 'main';
    const needMain = () => { if (!isMain) { send(res, 403, { error: 'פעולה זו מותרת למנהל ראשי בלבד' }); return true; } return false; };

    if (p === '/api/admin/me') return send(res, 200, user);

    if (p === '/api/admin/overview' && method === 'GET') {
      const st = await allowedStations(user); const counts = await store.subCounts();
      const volatile = !!process.env.RENDER && !process.env.DATABASE_URL && !process.env.DATA_DIR;
      return send(res, 200, { settings: await getSettings(), stations: st.map(x => ({ ...x, count: counts[x.id] || 0 })), form: await getForm(), volatile });
    }

    if (p === '/api/admin/submissions' && method === 'GET') {
      const st = (await allowedStations(user)).map(x => x.id);
      const station = url.searchParams.get('station');
      if (station && !st.includes(station)) return send(res, 403, { error: 'אין הרשאה לתחנה זו' });
      const full = url.searchParams.get('full') === '1';
      const list = await store.subList({ stations: station ? [station] : (user.scope === 'all' ? null : st), full });
      return send(res, 200, list);
    }

    let m;
    if ((m = /^\/api\/admin\/submission\/([\w-]+)$/.exec(p))) {
      const sub = await store.subGet(m[1]);
      if (!sub) return send(res, 404, { error: 'לא נמצא' });
      const st = (await allowedStations(user)).map(x => x.id);
      if (!st.includes(sub.station)) return send(res, 403, { error: 'אין הרשאה' });
      if (method === 'GET') return send(res, 200, sub);
      if (method === 'DELETE') { if (needMain()) return; await store.subDel(sub.id); return send(res, 200, { ok: true }); }
    }

    if ((m = /^\/api\/admin\/form\/(\d+)$/.exec(p)) && method === 'GET') {
      const f = await getForm(+m[1]); return f ? send(res, 200, f) : send(res, 404, { error: 'לא נמצא' });
    }

    if (p === '/api/admin/form' && method === 'PUT') {
      if (needMain()) return;
      const b = await readBody(req, 200000);
      if (!Array.isArray(b.pages) || !b.pages.length || !Array.isArray(b.fields)) return send(res, 400, { error: 'טופס לא תקין' });
      const cur = await getForm();
      const ids = new Set();
      const fields = b.fields.map((f, i) => {
        let id = String(f.id || 'f' + i).replace(/[^\w-]/g, '') || 'f' + i;
        while (ids.has(id)) id += '_'; ids.add(id);
        return {
          id, label: String(f.label || 'שדה').slice(0, 80),
          type: ['text', 'number', 'date', 'signature', 'checkbox'].includes(f.type) ? f.type : 'text',
          auto: f.type === 'date' && f.auto === 'today' ? 'today' : undefined,
          page: Math.max(0, Math.min(b.pages.length - 1, f.page | 0)),
          x: +f.x || 0, y: +f.y || 0, w: +f.w || 0.2, h: +f.h || 0.03,
          required: !!f.required, key: !!f.key && f.type !== 'signature', fontSize: +f.fontSize || 0.02,
          minLen: f.minLen ? Math.min(50, f.minLen | 0) : undefined,
        };
      });
      const pages = b.pages.map(pg => ({ src: /^\/(asset\/[\w-]+|form-\d+\.png)$/.test(pg.src || '') ? pg.src : null, w: pg.w | 0 || 1240, h: pg.h | 0 || 1754 }));
      const next = { version: cur.version + 1, pages, fields, updatedAt: new Date().toISOString(), updatedBy: user.name };
      await store.kvSet('form:v' + cur.version, cur);
      await store.kvSet('form:v' + next.version, next);
      await store.kvSet('form:current', next);
      return send(res, 200, next);
    }

    if (p === '/api/admin/asset' && method === 'POST') {
      if (needMain()) return;
      const b = await readBody(req, 12 * 1024 * 1024);
      const mm = /^data:(image\/(png|jpeg|webp));base64,(.+)$/.exec(b.dataUrl || '');
      if (!mm) return send(res, 400, { error: 'יש להעלות תמונה (PNG / JPG)' });
      const id = await store.assetPut(mm[1], Buffer.from(mm[3], 'base64'));
      return send(res, 200, { id });
    }

    if (p === '/api/admin/stations' && method === 'PUT') {
      if (needMain()) return;
      const b = await readBody(req, 100000);
      if (!Array.isArray(b)) return send(res, 400, { error: 'רשימה לא תקינה' });
      const ids = new Set();
      const list = b.filter(x => x && x.name).map(x => {
        let id = String(x.id || '').replace(/[^\w-]/g, '') || 's' + crypto.randomBytes(3).toString('hex');
        while (ids.has(id)) id += '-2'; ids.add(id);
        return { id, name: String(x.name).slice(0, 60), region: String(x.region || 'כללי').slice(0, 60), expected: Math.max(0, x.expected | 0) };
      });
      await store.kvSet('stations', list);
      return send(res, 200, list);
    }

    if (p === '/api/admin/settings' && method === 'PUT') {
      if (needMain()) return;
      const b = await readBody(req, 20000);
      const cur = await getSettings();
      const next = { ...cur };
      for (const k of ['orgName', 'title', 'intro', 'successText']) if (typeof b[k] === 'string') next[k] = b[k].slice(0, 500);
      if ('logo' in b) next.logo = /^\/asset\/[\w-]+$/.test(b.logo || '') ? b.logo : null;
      if ('open' in b) next.open = !!b.open;
      if ('allowDuplicates' in b) next.allowDuplicates = !!b.allowDuplicates;
      await store.kvSet('settings', next);
      return send(res, 200, next);
    }

    if (p === '/api/admin/users') {
      if (needMain()) return;
      const users = await getUsers();
      if (method === 'GET') return send(res, 200, users.map(x => ({ u: x.u, name: x.name, role: x.role, scope: x.scope || 'all' })));
      if (method === 'POST') {
        const b = await readBody(req, 10000);
        const u = String(b.u || '').trim().toLowerCase();
        if (!u || !/^[\w.@-]+$/.test(u)) return send(res, 400, { error: 'שם משתמש באנגלית / ספרות' });
        let rec = users.find(x => x.u === u);
        if (!rec) { if (!b.pw || b.pw.length < 8) return send(res, 400, { error: 'סיסמה של 8 תווים לפחות' }); rec = { u }; users.push(rec); }
        rec.name = String(b.name || u).slice(0, 60);
        rec.role = b.role === 'main' ? 'main' : 'viewer';
        rec.scope = b.scope || 'all';
        if (b.pw) { if (b.pw.length < 8) return send(res, 400, { error: 'סיסמה של 8 תווים לפחות' }); rec.salt = crypto.randomBytes(16).toString('hex'); rec.hash = hashPw(b.pw, rec.salt); }
        if (!users.some(x => x.role === 'main')) return send(res, 400, { error: 'חייב להישאר לפחות מנהל ראשי אחד' });
        await store.kvSet('users', users);
        return send(res, 200, { ok: true });
      }
      if (method === 'DELETE') {
        const u = url.searchParams.get('u');
        if (u === user.u) return send(res, 400, { error: 'אי אפשר למחוק את עצמך' });
        const left = users.filter(x => x.u !== u);
        if (!left.some(x => x.role === 'main')) return send(res, 400, { error: 'חייב להישאר לפחות מנהל ראשי אחד' });
        await store.kvSet('users', left);
        return send(res, 200, { ok: true });
      }
    }
    return send(res, 404, { error: 'לא נמצא' });
  }
  send(res, 404, 'לא נמצא');
}

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  handle(req, res).catch(e => {
    console.error(e);
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'שגיאת שרת. נסה שוב.' });
  });
});

store.init().then(() => server.listen(PORT, () => console.log('פועל על פורט ' + PORT + (process.env.DATABASE_URL ? ' (Postgres)' : ' (קבצים)'))))
  .catch(e => { console.error('שגיאה בחיבור לאחסון', e); process.exit(1); });
