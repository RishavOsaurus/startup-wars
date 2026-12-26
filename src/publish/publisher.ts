import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';

export type Run = (args: string[], cwd: string) => Promise<string>;
export const git: Run = (args, cwd) => new Promise((ok, no) => {
  const p = spawn('git', args, { cwd, windowsHide: true, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }); let out = '', err = '';
  const t = setTimeout(() => { p.kill(); no(new Error(`git ${args[0]} timed out`)); }, 40_000);
  p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d); p.on('error', e => { clearTimeout(t); no(e); });
  p.on('close', c => { clearTimeout(t); if (c === 0) ok(out); else no(new Error(`git ${args[0]} failed: ${err.trim().split('\n').at(-1)?.slice(0, 160)}`)); });
});
const ALLOWED = /^(README\.md|CHANGELOG\.md|(chronicles|data\/exports|docs\/results)\/)/;

/** Works in its own clone and may only touch report paths, so it cannot disturb development work. Jobs run strictly one at a time. */
export class Publisher {
  dir: string; push: boolean; run: Run; stats = { ok: 0, failed: 0, last: null as string | null, errors: [] as string[] };
  private queue: Promise<unknown> = Promise.resolve(); private log: (m: string) => void;
  constructor(dir: string, push: boolean, log: (m: string) => void, run: Run = git) { this.dir = dir; this.push = push; this.log = log; this.run = run; }

  async prepare(remote: string, name: string, email: string): Promise<void> {
    if (!this.push) { mkdirSync(this.dir, { recursive: true }); return; }
    if (!existsSync(join(this.dir, '.git'))) await this.run(['clone', '-q', remote, this.dir], dirname(this.dir));
    await this.run(['config', 'user.name', name], this.dir); await this.run(['config', 'user.email', email], this.dir);
    await this.run(['pull', '-q', '--ff-only'], this.dir);
  }
  read(path: string): string { return readFileSync(join(this.dir, path), 'utf8'); }
  /** Files are always saved locally first; a push failure is recorded and the commit goes out with the next successful push. */
  publish(files: Record<string, string | Buffer>, message: string): Promise<boolean> {
    const job = this.queue.then(async () => {
      for (const [p, data] of Object.entries(files)) {
        const full = resolve(this.dir, p);
        if (!ALLOWED.test(p) || !full.startsWith(resolve(this.dir) + sep)) throw new Error(`Publisher may not write ${p}`);
        mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, data);
      }
      if (!this.push) return true;
      await this.run(['add', '--', ...new Set(Object.keys(files).map(p => p.startsWith('chronicles/') ? 'chronicles' : p))], this.dir);
      const dirty = (await this.run(['status', '--porcelain'], this.dir)).trim();
      if (dirty) await this.run(['commit', '-q', '-m', message], this.dir);
      for (let i = 0; ; i++) {
        try { await this.run(['push', '-q', 'origin', 'HEAD:main'], this.dir); break; }
        catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 2000 * (i + 1))); await this.run(['pull', '-q', '--rebase', 'origin', 'main'], this.dir).catch(() => ''); }
      }
      return true;
    }).then(ok => { this.stats.ok++; this.stats.last = new Date().toISOString(); this.log(`published: ${message}`); return ok; })
      .catch((e: Error) => { this.stats.failed++; this.stats.errors.push(e.message); this.log(`publish failed: ${e.message}`); return false; });
    this.queue = job; return job;
  }
  idle(): Promise<unknown> { return this.queue; }
}
