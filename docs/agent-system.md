# Agent system

Each decision is one `claude -p` call with tools, MCP servers, settings, slash commands and session storage all switched off, in an empty folder, with GitHub variables removed from the environment. The model only turns text into text.

**Monthly round.** `observe()` builds a private briefing: the founder's books, memory, results of last month's actions, public markets, rivals, news and messages. The founder answers in JSON with up to eight actions. Anyone contacted that month gets one reply round of up to four actions. Every third month a founders' forum adds one optional conversation round before replies. Loops are impossible because the number of rounds is fixed.

**Memory.** Strategy, objective and lessons update with each decision. Once a year the founder rewrites their private account, their outlook and their lessons, and gives a public interview. This keeps the context small and lets a personality drift through experience.

**Relationships.** Trust, rivalry and loyalty change through recorded events (deals, price cuts, broken contracts, defaults). Founders can also shift their own trust by up to 10 points a month.

**Untrusted output.** Text is stripped of control characters and markup, shortened and quoted. Messages from others are labelled as talk. Every action passes the engine's checks, and nothing a founder writes is executed.

**Limits.** Calls and list-price cost are capped, with a slice reserved for final reports. Calls time out after 60 seconds and are retried once. None starts after the deadline.

**Mock mode** replaces the model with simple rules for tests. All its output is labelled test data.
