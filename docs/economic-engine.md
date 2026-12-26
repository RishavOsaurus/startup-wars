# Economic engine

Pure TypeScript with no model involved. All constants live in `src/engine/config.ts`.

**Money.** Whole dollars only. `Ledger.transfer` is the single way money moves. Founder, company and investor-fund accounts can never go below zero. Outside parties (consumers, workers, bank, suppliers, government) mirror every flow, so all balances always sum to zero. The run halts if the monthly audit fails.

**Demand.** For each market and customer segment, product appeal is `exp(quality term - elasticity x ln(price / typical price) + reputation term + segment fit)`, multiplied by awareness. A product's share is its pull divided by everyone's pull plus the incumbents', who push back harder as startups take share. Buyers = market size x seeded trend x economic demand. This runs daily.

**Supply.** Sales are capped by equipment, then by operations labour. The report names the limiting factor.

**Awareness** decays 6% a month and grows through marketing, sales staff, campaigns and word of mouth. Marketing has logarithmic returns beyond a comfortable level linked to product revenue.

**Quality** drifts down as the frontier moves, and R&D raises it with diminishing returns. R&D also gives a seeded chance of a breakthrough, which can be spent on inventing a new market category.

**Costs.** Goods, payroll with a complexity surcharge, overhead, equipment upkeep, interest, and 21% tax after carried losses. Dividends are taxed at 15% and limited to retained earnings.

**Finance.** Bank loans are limited by profits and assets and priced by leverage, over 24 months. An outside investor fund with finite cash accepts a round only if the asking price is at or below its own estimate. It recovers its money first in a liquidation.

**Valuation.** `cash - debt + max(operating value, liquidation value)`. Operating value = annual profit x 5 to 22 (growth and interest rates) + up to 0.5 x annual revenue (margin), averaged between the last quarter and trailing year, scaled by age in the first year.

**Net worth.** Personal cash + ownership share x company valuation + loans owed to the founder - loans owed by them. Loans in arrears count at half for the lender.

## Is $1 billion reachable?

Yes in principle. Markets start at $60M to $180M of spending a month and grow, and rule-based test founders have peaked in the tens to hundreds of millions in ten simulated years. It is not guaranteed.

## Simplifications

Incumbents, staff, customers, bank and fund are formulas. Goods are not traded between companies. There is no inventory, no personal bankruptcy, no inflation, and an unpaid balance after a founder-loan default is written off. A seed round lifts paper net worth straight away because its cash counts toward value.
