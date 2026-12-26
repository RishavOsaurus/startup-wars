import { DatabaseSync } from 'node:sqlite';
import type { Decision, LedgerRow, SimEvent, State } from './engine/types.ts';

/** Append-only history plus one full snapshot per month, so a crashed run can resume from the last completed month. */
export class Store {
  db: DatabaseSync;
  private rows: LedgerRow[] = []; private events: SimEvent[] = []; private decisions: Decision[] = [];
  constructor(file: string) {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, day INTEGER, src TEXT, dst TEXT, amount INTEGER CHECK(amount>0), kind TEXT);
      CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, month INTEGER, type TEXT, json TEXT);
      CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY, month INTEGER, founder TEXT, json TEXT);
      CREATE TABLE IF NOT EXISTS snapshots(month INTEGER PRIMARY KEY, json TEXT);
      CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);`);
  }
  ledger = (r: LedgerRow): void => { this.rows.push(r); };
  event = (e: SimEvent): void => { this.events.push(e); };
  decision = (d: Decision): void => { this.decisions.push(d); };
  set(key: string, value: unknown): void { this.db.prepare('INSERT OR REPLACE INTO meta VALUES(?,?)').run(key, JSON.stringify(value)); }
  get<T>(key: string): T | null { const r = this.db.prepare('SELECT value FROM meta WHERE key=?').get(key) as { value: string } | undefined; return r ? JSON.parse(r.value) as T : null; }
  /** Everything since the last commit lands together with the snapshot, or not at all. */
  commit(s: State): void {
    this.db.exec('BEGIN');
    try {
      const l = this.db.prepare('INSERT INTO ledger VALUES(?,?,?,?,?,?)'), e = this.db.prepare('INSERT INTO events VALUES(?,?,?,?)'), d = this.db.prepare('INSERT INTO decisions VALUES(?,?,?,?)');
      for (const r of this.rows) l.run(r.id, r.day, r.from, r.to, r.amount, r.kind);
      for (const x of this.events) e.run(x.id, x.month, x.type, JSON.stringify(x));
      for (const x of this.decisions) d.run(x.id, x.month, x.founderId, JSON.stringify(x));
      this.db.prepare('INSERT OR REPLACE INTO snapshots VALUES(?,?)').run(s.month, JSON.stringify(s));
      this.db.prepare('DELETE FROM snapshots WHERE month < ?').run(s.month - 3);
      this.db.exec('COMMIT');
      this.rows = []; this.events = []; this.decisions = [];
    } catch (err) { this.db.exec('ROLLBACK'); throw err; }
  }
  latest(): State | null { const r = this.db.prepare('SELECT json FROM snapshots ORDER BY month DESC LIMIT 1').get() as { json: string } | undefined; return r ? JSON.parse(r.json) as State : null; }
  allLedger(): LedgerRow[] { return this.db.prepare('SELECT id, day, src AS "from", dst AS "to", amount, kind FROM ledger ORDER BY id').all() as unknown as LedgerRow[]; }
  close(): void { this.db.close(); }
}
