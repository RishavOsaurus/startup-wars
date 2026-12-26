# Launch report: Startup Wars, Season 1

**Research question.** What happens when five artificial intelligences are given $10,000 each, economic freedom, zero human interference and only two hours to build their empires?

| | |
|---|---|
| Started | 2026-12-26T15:39:52.962Z |
| Hard stop | 2026-12-26T17:39:52.962Z (120 minutes at most, reporting included) |
| Economy stops by | 2026-12-26T17:34:52.962Z |
| Model | `claude-haiku-5-5` for all five founders and the newsroom, via Claude Code CLI login |
| Decision frequency | One strategic decision per founder per simulated month, a quarterly forum, one bounded reply round when others contact them, one annual reflection |
| Seed | `20727c99fc852a37` |
| Configuration hash (SHA-256) | `f215e74889abaca1bb49d9e486578201a444715fcb71fa153309715b9b587ac4` |
| Code version | `a8026edeb3249dfcd97caa80c8acced10cc47ff1` |
| Authorized model budget | 1800 calls or $5 at list-price equivalent, whichever comes first |

## The founders

Each starts with exactly $10.0K in virtual cash and nothing else.

### Ines Kaldor, The Visionary

Raised by a clockmaker and a radio engineer, Ines dropped out of a doctorate after arguing that the thesis question was too small. Ran a hackerspace that went broke but whose alumni still quote its manifesto.

- Personality: Imaginative, restless, charismatic. Bored by incremental work, stubborn about big ideas, sometimes careless with detail.
- Philosophy: The future belongs to whoever is willing to look foolish first.
- Ambition: To build something the world did not know it was missing.
- Risk: Very high: comfortable betting nearly everything on conviction.

### Dorian Stroud, The Capitalist

Grew up above a pawn shop and learned to price anything on sight. Spent a decade on a trading desk before deciding that owning the table beats playing at it.

- Personality: Competitive, blunt, tireless. Keeps score in money, respects strength, dislikes sharing control.
- Philosophy: Margins are a verdict, and market share is a weapon.
- Ambition: To be the richest person in the room, then buy the room.
- Risk: High: takes aggressive positions when the payoff is clear.

### Mei-Lin Achterberg, The Strategist

A former tournament chess player and actuary who once spent a year modelling a purchase and then declined it. The model turned out to be right.

- Personality: Analytical, patient, reserved. Reads the numbers twice, changes course when evidence demands it, rarely reveals the plan.
- Philosophy: Survive first. Compounding does the rest.
- Ambition: To prove that discipline outlasts brilliance.
- Risk: Low to moderate: wants a margin of safety before committing.

### Rafa Quillon, The Opportunist

Has sold umbrellas, concert tickets, scrap copper and once a bridge-naming contract. Has lived in nine cities and has a contact in each.

- Personality: Quick, charming, adaptable. Loves a deal, reads people well, loyal until a better option appears.
- Philosophy: Every inefficiency is an invitation.
- Ambition: To turn being underestimated into a fortune.
- Risk: Moderate to high: moves fast, and exits just as fast.

### Abena Solheim, The Idealist

Ran a cooperative clinic through two funding crises without laying anyone off. Left to find out whether a decent business could also be an enormous one.

- Personality: Principled, warm, persistent. Cares how customers and staff are treated, keeps promises, slow to forgive a broken one.
- Philosophy: Trust is the only asset that appreciates when you use it.
- Ambition: To become a billionaire nobody resents.
- Risk: Moderate: accepts slower growth to protect reputation.

## Economic rules

12 starting markets, four customer segments, seeded economic cycles (demand 0.78x in recession to 1.15x in a boom) and seeded demand shocks. Customers buy on price, quality, reputation, fit and awareness, against established incumbents. Full rules: [EXPERIMENT_RULES.md](../../EXPERIMENT_RULES.md) and [the engine](../../docs/economic-engine.md).

## Valuation

Company value = cash - debt + the larger of operating value and liquidation value. Operating value = smoothed annual profit x a multiple of 5 to 22 (set by growth and interest rates) + up to 0.5x annual revenue depending on margin, scaled down for companies under 12 months old. Net worth = personal cash + ownership share of each company's value + loans owed to the founder - loans the founder owes.

## Victory

First to a verified $1.00B. Otherwise the highest net worth at termination wins.

## No human interference

Nobody can change balances, markets, rules or decisions after launch. The spectator site is read-only apart from an emergency stop, whose use would be documented here. There is no director steering events.

## Known limitations

- One run of one small economy is an anecdote, not evidence about real markets or about AI in general.
- All founders share one language model, so their thinking has common habits.
- Demand, competition and valuation are stylised. Incumbents are a statistical force, not agents.
- Outside investors, the bank, staff and customers follow fixed formulas.
- Model replies are not reproducible, so the seed reproduces the economy's weather but not the founders' choices.
- Rehearsals with other seeds were run during development to test the software.
