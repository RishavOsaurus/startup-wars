export type Role = 'operations' | 'engineering' | 'sales';
export type Level = 'junior' | 'senior' | 'expert';
export type Segment = 'budget' | 'mainstream' | 'premium' | 'business';
export type Regime = 'expansion' | 'boom' | 'slowdown' | 'recession';

export interface Market {
  id: string; name: string; parent: string | null; inventedBy: string | null; createdMonth: number;
  refPrice: number; size: number; growth: number; cap: number;
  cogs: number; elasticity: number; qualityWeight: number; reachCost: number; capex: number;
  revPerWorker: number; setup: number; devMonths: number; incumbents: number;
  segments: Record<Segment, number>; trend: number;
  lastSales: number;
}
export interface Product {
  id: string; name: string; description: string; market: string; segment: Segment;
  price: number; tier: number; quality: number; awareness: number; capacity: number;
  launchMonth: number; active: boolean;
  lastUnits: number; lastDemand: number; lastRevenue: number; share: number;
  monthUnits: number; monthDemand: number; monthRevenue: number; carry: number; cogsCarry: number;
}
export interface Staff { role: Role; level: Level; count: number; salaryMult: number }
export interface Loan { id: string; principal: number; outstanding: number; rate: number; monthly: number; monthTaken: number }
export interface Books { revenue: number; cogs: number; payroll: number; marketing: number; rnd: number; overhead: number; interest: number; tax: number; other: number }
export interface MonthRow extends Books { month: number; profit: number; cash: number; debt: number; valuation: number; staff: number }
export interface Company {
  id: string; name: string; description: string; tagline: string; founderId: string; createdMonth: number;
  status: 'active' | 'bankrupt' | 'closed' | 'acquired'; endedMonth: number | null;
  shares: Record<string, number>; products: Product[]; staff: Staff[]; loans: Loan[];
  marketingBudget: number; rndBudget: number; reputation: number; arrears: number; distress: number;
  breakthroughs: number; lossCarry: number; lastRaise: number; fundInvested: number; dividendsPaid: number; lastCampaign: number; books: Books; history: MonthRow[]; valuation: number;
  bottleneck: string;
}
export interface Relationship { trust: number; rivalry: number; loyalty: number; notes: string[] }
export interface Memory { strategy: string; objective: string; lessons: string[]; observations: string[]; summary: string }
export interface Founder {
  id: string; name: string; archetype: string; bio: string; personality: string; philosophy: string; ambition: string;
  risk: string; color: string; memory: Memory; relations: Record<string, Relationship>;
  worth: number[]; netWorth: number; brokeMonths: number; feedback: string[]; research: string[]; outlook: string;
}
export type OfferKind = 'invest' | 'acquire' | 'merge' | 'partnership' | 'noncompete' | 'loan';
export interface Offer {
  id: string; kind: OfferKind; from: string; to: string; month: number; status: 'open' | 'accepted' | 'rejected' | 'expired' | 'failed' | 'withdrawn';
  companyFrom: string | null; companyTo: string | null; market: string | null;
  cash: number; pct: number; months: number; monthlyRate: number; penalty: number; note: string;
}
export interface Contract {
  id: string; kind: 'partnership' | 'noncompete' | 'loan'; a: string; b: string; companyA: string | null; companyB: string | null;
  market: string | null; startMonth: number; endMonth: number; penalty: number; outstanding: number; monthly: number; rate: number; missed: number;
  status: 'active' | 'completed' | 'broken' | 'defaulted' | 'void';
}
export interface Message { id: string; month: number; from: string; to: string; text: string; channel: 'private' | 'public' | 'interview' }
export interface SimEvent {
  id: string; month: number; day: number; type: string; importance: 1 | 2 | 3; text: string;
  founders: string[]; companies: string[]; data: Record<string, string | number | boolean | null>; private: boolean;
}
export interface LedgerRow { id: number; day: number; from: string; to: string; amount: number; kind: string }
export type Phase = 'main' | 'forum' | 'response' | 'reflection';
export interface Decision {
  id: number; month: number; founderId: string; phase: Phase; thought: string;
  results: { type: string; ok: boolean; detail: string }[]; error: string | null; ms: number;
}
export interface Article { id: string; month: number; kind: string; label: string; headline: string; body: string; eventIds: string[]; author: 'ai' | 'program' }
export interface Storyline {
  id: string; key: string; kind: string; title: string; summary: string; founders: string[]; companies: string[];
  startMonth: number; lastMonth: number; status: 'active' | 'dormant' | 'resolved' | 'unresolved';
  beats: { month: number; eventId: string; text: string; turning: boolean }[]; ending: string | null;
}
export interface State {
  seed: string; month: number; day: number;
  macro: { regime: Regime; monthsIn: number; demand: number; rate: number; index: number };
  markets: Record<string, Market>; founders: Record<string, Founder>; companies: Record<string, Company>;
  offers: Offer[]; contracts: Contract[]; messages: Message[]; events: SimEvent[]; accounts: Record<string, number>;
  decisions: Decision[]; articles: Article[]; storylines: Storyline[];
  outputHistory: number[]; consumerSpend: number; seq: number; ledgerSeq: number;
}
export interface Action { type: string; [k: string]: unknown }
