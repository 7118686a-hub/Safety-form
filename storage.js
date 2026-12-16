// אחסון: אם מוגדר DATABASE_URL — Postgres (למשל Neon חינמי). אחרת — קבצים בתיקיית data (לבדיקות / דיסק קבוע).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const newId = () => crypto.randomBytes(9).toString('base64url');

class DupError extends Error { constructor() { super('DUP'); this.code = 'DUP'; } }

// ---------- מצב קבצים ----------
class FileStore {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'subs'), { recursive: true });
    this.kvFile = path.join(dir, 'kv.json');
    this.kv = fs.existsSync(this.kvFile) ? JSON.parse(fs.readFileSync(this.kvFile, 'utf8')) : {};
    this.subs = new Map();
    for (const f of fs.readdirSync(path.join(dir, 'subs'))) {
      if (!f.endsWith('.json')) continue;
      try { const r = JSON.parse(fs.readFileSync(path.join(dir, 'subs', f), 'utf8')); this.subs.set(r.id, r); } catch (e) {}
    }
  }
  async init() {}
  _saveKv() { const t = this.kvFile + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.kv)); fs.renameSync(t, this.kvFile); }
  async kvGet(k) { return this.kv[k] === undefined ? null : this.kv[k]; }
  async kvSet(k, v) { this.kv[k] = v; this._saveKv(); }
  async assetPut(mime, buf) {
    const id = newId();
    fs.writeFileSync(path.join(this.dir, 'assets', id), buf);
    fs.writeFileSync(path.join(this.dir, 'assets', id + '.mime'), mime);
    return id;
  }
  async assetGet(id) {
    if (!/^[\w-]+$/.test(id)) return null;
    const p = path.join(this.dir, 'assets', id);
    if (!fs.existsSync(p)) return null;
    return { mime: fs.readFileSync(p + '.mime', 'utf8'), buf: fs.readFileSync(p) };
  }
  async subAdd(rec) {
    if (rec.keyValue) for (const s of this.subs.values()) if (s.keyValue === rec.keyValue) throw new DupError();
    rec.id = newId(); rec.createdAt = new Date().toISOString();
    fs.writeFileSync(path.join(this.dir, 'subs', rec.id + '.json'), JSON.stringify(rec));
    this.subs.set(rec.id, rec);
    return rec;
  }
  async subFindKey(keyValue) { for (const s of this.subs.values()) if (s.keyValue === keyValue) return s; return null; }
  async subList({ stations, full }) {
    let arr = [...this.subs.values()];
    if (stations) arr = arr.filter(s => stations.includes(s.station));
    arr.sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
    return arr.map(s => full ? s : { ...s, signatures: undefined });
  }
  async subGet(id) { return this.subs.get(id) || null; }
  async subDel(id) {
    if (!this.subs.has(id)) return false;
    this.subs.delete(id);
    try { fs.unlinkSync(path.join(this.dir, 'subs', id + '.json')); } catch (e) {}
    return true;
  }
  async subCounts() {
    const c = {};
    for (const s of this.subs.values()) c[s.station] = (c[s.station] || 0) + 1;
    return c;
  }
}

// ---------- מצב Postgres ----------
class PgStore {
  constructor(url) {
    const { Pool } = require('pg');
    this.pool = new Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }, max: 5 });
  }
  q(sql, p) { return this.pool.query(sql, p); }
  async init() {
    await this.q(`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v JSONB NOT NULL)`);
    await this.q(`CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL)`);
    await this.q(`CREATE TABLE IF NOT EXISTS subs (
      id TEXT PRIMARY KEY, station TEXT NOT NULL, key_value TEXT, form_version INT NOT NULL,
      values_json JSONB NOT NULL, signatures JSONB NOT NULL, ip TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await this.q(`CREATE UNIQUE INDEX IF NOT EXISTS subs_key ON subs(key_value) WHERE key_value IS NOT NULL`);
    await this.q(`CREATE INDEX IF NOT EXISTS subs_station ON subs(station)`);
  }
  async kvGet(k) { const r = await this.q('SELECT v FROM kv WHERE k=$1', [k]); return r.rows[0] ? r.rows[0].v : null; }
  async kvSet(k, v) { await this.q('INSERT INTO kv(k,v) VALUES($1,$2) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v', [k, JSON.stringify(v)]); }
  async assetPut(mime, buf) { const id = newId(); await this.q('INSERT INTO assets(id,mime,data) VALUES($1,$2,$3)', [id, mime, buf]); return id; }
  async assetGet(id) { const r = await this.q('SELECT mime,data FROM assets WHERE id=$1', [id]); return r.rows[0] ? { mime: r.rows[0].mime, buf: r.rows[0].data } : null; }
  _row(r, full) {
    return { id: r.id, station: r.station, keyValue: r.key_value, formVersion: r.form_version, values: r.values_json,
      signatures: full ? r.signatures : undefined, createdAt: new Date(r.created_at).toISOString() };
  }
  async subAdd(rec) {
    const id = newId();
    try {
      const r = await this.q(`INSERT INTO subs(id,station,key_value,form_version,values_json,signatures,ip) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [id, rec.station, rec.keyValue || null, rec.formVersion, JSON.stringify(rec.values), JSON.stringify(rec.signatures), rec.ip || null]);
      return this._row(r.rows[0], true);
    } catch (e) { if (e.code === '23505') throw new DupError(); throw e; }
  }
  async subFindKey(keyValue) { const r = await this.q('SELECT * FROM subs WHERE key_value=$1', [keyValue]); return r.rows[0] ? this._row(r.rows[0]) : null; }
  async subList({ stations, full }) {
    const cols = full ? '*' : 'id,station,key_value,form_version,values_json,created_at';
    const r = stations
      ? await this.q(`SELECT ${cols} FROM subs WHERE station = ANY($1) ORDER BY created_at DESC`, [stations])
      : await this.q(`SELECT ${cols} FROM subs ORDER BY created_at DESC`);
    return r.rows.map(x => this._row(x, full));
  }
  async subGet(id) { const r = await this.q('SELECT * FROM subs WHERE id=$1', [id]); return r.rows[0] ? this._row(r.rows[0], true) : null; }
  async subDel(id) { const r = await this.q('DELETE FROM subs WHERE id=$1', [id]); return r.rowCount > 0; }
  async subCounts() { const r = await this.q('SELECT station, count(*)::int n FROM subs GROUP BY station'); const c = {}; r.rows.forEach(x => c[x.station] = x.n); return c; }
}

function makeStore() {
  if (process.env.DATABASE_URL) return new PgStore(process.env.DATABASE_URL);
  return new FileStore(process.env.DATA_DIR || path.join(__dirname, 'data'));
}

module.exports = { makeStore, DupError };
