import type { LedgerRow, State } from './types.ts';

export class ActionError extends Error {}

/** Accounts: f:<founder>, c:<company>, v:fund are real balances that can never go negative.
 *  ext:* accounts are the outside world (consumers, workers, bank, suppliers, government) and mirror every flow. */
export const isInternal = (a: string): boolean => /^(f|c|v):/.test(a);

export class Ledger {
  state: State;
  sink: (row: LedgerRow) => void;
  constructor(state: State, sink: (row: LedgerRow) => void) { this.state = state; this.sink = sink; }

  balance(account: string): number { return this.state.accounts[account] ?? 0; }

  open(account: string): void {
    if (!isInternal(account)) throw new ActionError('Only internal accounts can be opened');
    if (account in this.state.accounts) throw new ActionError(`Account ${account} already exists`);
    this.state.accounts[account] = 0;
  }

  transfer(from: string, to: string, amount: number, kind: string): void {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new ActionError(`Invalid amount ${amount}`);
    if (from === to) throw new ActionError('Cannot transfer to the same account');
    for (const a of [from, to]) {
      if (isInternal(a) ? !(a in this.state.accounts) : !a.startsWith('ext:')) throw new ActionError(`Unknown account ${a}`);
    }
    if (isInternal(from) && this.balance(from) < amount) throw new ActionError(`Insufficient funds: has $${this.balance(from)}, needs $${amount}`);
    this.state.accounts[from] = this.balance(from) - amount;
    this.state.accounts[to] = this.balance(to) + amount;
    this.sink({ id: ++this.state.ledgerSeq, day: this.state.day, from, to, amount, kind });
  }

  /** Double-entry invariant: money is only ever moved, so all balances sum to zero. */
  audit(): { total: number; negative: string[] } {
    const entries = Object.entries(this.state.accounts);
    return { total: entries.reduce((s, [, v]) => s + v, 0), negative: entries.filter(([k, v]) => isInternal(k) && v < 0).map(([k]) => k) };
  }
}
