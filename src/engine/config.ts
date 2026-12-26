import { createHash } from 'node:crypto';
import type { Level, Regime, Segment } from './types.ts';
import { FOUNDERS } from '../agents/founders.ts';

const seg = (budget: number, mainstream: number, premium: number, business: number): Record<Segment, number> => ({ budget, mainstream, premium, business });
/** size = consumer dollars per month at launch. reachCost and capex are multiples of the reference price. */
const M = (name: string, refPrice: number, sizeM: number, growth: number, cogs: number, elasticity: number, qualityWeight: number, reachCost: number, capex: number, revPerWorker: number, setup: number, devMonths: number, segments: Record<Segment, number>) =>
  ({ name, refPrice, size: sizeM * 1e6, growth, cogs, elasticity, qualityWeight, reachCost, capex, revPerWorker, setup, devMonths, segments });

export const CONFIG = {
  version: 1,
  startingCash: 10_000,
  victoryNetWorth: 1_000_000_000,
  daysPerMonth: 30,
  markets: {
    technology: M('Technology', 40, 90, 0.011, 0.22, 2.0, 1.2, 1.0, 0.25, 15_000, 2000, 1, seg(.15, .35, .2, .3)),
    retail: M('Retail', 60, 160, 0.005, 0.56, 3.0, 0.7, 0.35, 0.35, 24_000, 1800, 0, seg(.35, .4, .2, .05)),
    entertainment: M('Entertainment', 15, 80, 0.008, 0.28, 2.1, 1.3, 0.8, 0.4, 15_000, 1800, 1, seg(.3, .45, .2, .05)),
    healthcare: M('Healthcare', 120, 140, 0.008, 0.42, 2.0, 1.2, 0.65, 0.6, 18_000, 4000, 2, seg(.15, .4, .3, .15)),
    transportation: M('Transportation', 25, 100, 0.006, 0.5, 2.6, 0.8, 0.4, 0.8, 19_000, 3000, 0, seg(.35, .35, .1, .2)),
    manufacturing: M('Manufacturing', 200, 150, 0.004, 0.52, 2.6, 0.9, 0.4, 0.8, 24_000, 3600, 1, seg(.15, .25, .15, .45)),
    food: M('Food', 18, 150, 0.004, 0.44, 2.7, 0.9, 0.42, 0.4, 14_500, 1200, 0, seg(.35, .4, .2, .05)),
    education: M('Education', 50, 60, 0.008, 0.25, 2.1, 1.1, 0.95, 0.2, 13_500, 1200, 0, seg(.3, .35, .15, .2)),
    energy: M('Energy', 150, 170, 0.007, 0.53, 2.5, 0.7, 0.4, 1.0, 28_000, 4500, 1, seg(.2, .35, .1, .35)),
    finance: M('Finance', 80, 130, 0.007, 0.25, 2.1, 1.0, 1.0, 0.25, 17_000, 4000, 1, seg(.15, .35, .25, .25)),
    realestate: M('Real Estate', 900, 180, 0.004, 0.62, 2.6, 0.8, 0.3, 0.7, 30_000, 4500, 1, seg(.15, .35, .3, .2)),
    services: M('Professional Services', 300, 110, 0.005, 0.32, 2.2, 1.1, 0.75, 0.1, 13_500, 900, 0, seg(.05, .2, .15, .6)),
  },
  /** priceSens and qualitySens scale the market's elasticity and quality weight for each customer segment. */
  segments: {
    budget: { priceSens: 1.35, qualitySens: 0.6 }, mainstream: { priceSens: 1, qualitySens: 1 },
    premium: { priceSens: 0.7, qualitySens: 1.5 }, business: { priceSens: 0.85, qualitySens: 1.2 },
  } as Record<Segment, { priceSens: number; qualitySens: number }>,
  segmentFit: 0.35, segmentMisfit: -0.35,
  incumbents: 4.5, incumbentResponse: 2.0,
  awarenessDecay: 0.06, wordOfMouth: 0.09, adEfficientBase: 4000, adEfficientRevenueShare: 0.4,
  staff: {
    junior: { salary: 3200, skill: 0.85 }, senior: { salary: 5500, skill: 1.45 }, expert: { salary: 9500, skill: 2.3 },
  } as Record<Level, { salary: number; skill: number }>,
  founderLabour: 1.5, hiringFee: 0.3, severance: 0.5, hireCapBase: 5, hireCapGrowth: 0.4,
  engineerRnd: 5000, salesReach: 5500,
  overheadBase: 130, overheadRevenueShare: 0.03, complexity: 0.045, maintenance: 0.01, capacityDecay: 0.01,
  qualityDrift: 0.7, qualityGain: 2.0, qualityScale: 4000,
  breakthroughMax: 0.2, breakthroughScale: 500_000, inventCost: 25_000,
  corporateTax: 0.21, dividendTax: 0.15,
  living: 400, freelance: 1600,
  loan: { termMonths: 24, starter: 5000, ebitdaMultiple: 2, assetShare: 0.5, spread: 0.04, leverageSpread: 0.06 },
  distressLimit: 3, liquidation: 0.35,
  fund: { initial: 30_000_000, inflow: 1_500_000, inflowGrowth: 0.02, cooldownMonths: 6, maxShareOfValue: 0.3, seedValue: 60_000, minEquity: 0.02, maxEquity: 0.4 },
  valuation: { basePE: 8, growthPE: 25, minPE: 5, maxPE: 22, revenueMultiple: 0.5, maturityMonths: 12 },
  regimes: {
    expansion: { demand: 1, rate: 0.06 }, boom: { demand: 1.15, rate: 0.08 },
    slowdown: { demand: 0.93, rate: 0.055 }, recession: { demand: 0.78, rate: 0.035 },
  } as Record<Regime, { demand: number; rate: number }>,
  regimeNext: {
    expansion: { boom: 0.03, slowdown: 0.025 }, boom: { slowdown: 0.08, expansion: 0.04 },
    slowdown: { recession: 0.09, expansion: 0.12 }, recession: { expansion: 0.13 },
  } as Record<Regime, Partial<Record<Regime, number>>>,
  forumEveryMonths: 3,
  trendVol: 0.035, trendPull: 0.05, shockChance: 0.02,
  limits: { mainActions: 8, responseActions: 4, messageChars: 400 },
  agent: { model: 'claude-haiku-5-5', effort: 'medium', timeoutMs: 60_000, retries: 1 },
  founders: FOUNDERS,
};
export type Config = typeof CONFIG;
export const configHash = (extra: unknown = null): string =>
  createHash('sha256').update(JSON.stringify({ CONFIG, extra })).digest('hex');
