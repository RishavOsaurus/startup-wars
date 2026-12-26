import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export interface Usage { calls: number; failures: number; input: number; output: number; cost: number }
export interface Request { agent: string; system: string; prompt: string; timeoutMs: number; reserve?: boolean }
export interface Provider { name: string; model: string; complete(r: Request): Promise<string> }
export class BudgetError extends Error {}
export class DeadlineError extends Error {}

/** Hard limits on model use. `reserve` calls (final reporting) may use the last slice that ordinary calls cannot. */
export class Budget {
  total: Usage = { calls: 0, failures: 0, input: 0, output: 0, cost: 0 };
  byAgent: Record<string, Usage> = {};
  maxCalls: number; maxCost: number; reserveShare: number;
  constructor(maxCalls: number, maxCost: number, reserveShare = 0.04) { this.maxCalls = maxCalls; this.maxCost = maxCost; this.reserveShare = reserveShare; }
  exhausted(reserve = false): boolean {
    const k = reserve ? 1 : 1 - this.reserveShare;
    return this.total.calls >= this.maxCalls * k || this.total.cost >= this.maxCost * k;
  }
  add(agent: string, u: Partial<Usage>): void {
    const a = this.byAgent[agent] ??= { calls: 0, failures: 0, input: 0, output: 0, cost: 0 };
    for (const t of [this.total, a]) for (const k of Object.keys(u) as (keyof Usage)[]) t[k] += u[k] ?? 0;
  }
}

/** Runs the local Claude Code CLI as a bare text model: no tools, no MCP, no settings, no session, empty working folder. */
export class ClaudeCli implements Provider {
  name = 'claude-cli';
  model: string; effort: string; dir: string; budget: Budget; deadline: () => number;
  constructor(model: string, effort: string, runtime: string, budget: Budget, deadline: () => number) {
    this.model = model; this.effort = effort; this.budget = budget; this.deadline = deadline;
    this.dir = join(runtime, 'agent-sandbox'); mkdirSync(this.dir, { recursive: true });
  }
  complete(r: Request): Promise<string> {
    if (this.budget.exhausted(r.reserve)) return Promise.reject(new BudgetError('Authorized model budget exhausted'));
    const timeout = Math.min(r.timeoutMs, this.deadline() - Date.now());
    if (timeout < 3000) return Promise.reject(new DeadlineError('Experiment deadline reached'));
    const file = join(this.dir, createHash('sha256').update(r.system).digest('hex').slice(0, 16) + '.txt');
    writeFileSync(file, r.system);
    const env: NodeJS.ProcessEnv = {};
    for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE_?CODE|GH_|GITHUB_|GIT_)/.test(k)) env[k] = v;
    this.budget.add(r.agent, { calls: 1 });
    return new Promise((resolve, reject) => {
      const p = spawn('claude', ['-p', '--model', this.model, '--effort', this.effort, '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--disable-slash-commands', '--no-session-persistence', '--output-format', 'json', '--system-prompt-file', file], { cwd: this.dir, env, windowsHide: true });
      let out = '', err = '', done = false;
      const finish = (e: Error | null, text = '') => { if (done) return; done = true; clearTimeout(t); if (e) { this.budget.add(r.agent, { failures: 1 }); reject(e); } else resolve(text); };
      const t = setTimeout(() => { p.kill(); finish(new Error(`Model call timed out after ${timeout}ms`)); }, timeout);
      p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
      p.on('error', finish);
      p.on('close', () => {
        try {
          const j = JSON.parse(out), u = j.usage ?? {};
          this.budget.add(r.agent, { input: (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), output: u.output_tokens ?? 0, cost: j.total_cost_usd ?? 0 });
          if (j.is_error) finish(new Error('Provider error: ' + String(j.result ?? j.subtype).slice(0, 200))); else finish(null, String(j.result));
        } catch { finish(new Error('Unreadable model output: ' + (err || out).slice(0, 200))); }
      });
      p.stdin.on('error', () => {}); p.stdin.end(r.prompt);
    });
  }
}

export function parseJson(text: string): Record<string, unknown> {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('No JSON object in reply');
  const v: unknown = JSON.parse(text.slice(a, b + 1));
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Reply is not a JSON object');
  return v as Record<string, unknown>;
}
