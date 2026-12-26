# Storylines and newsroom

`src/news/storylines.ts` reads new events each month and links related ones: price wars, alliances, betrayals, takeovers, ascents, falls, collapses, restarts, invented industries, monopolies, debt gambles and economic cycles. It never creates a business event. The one record it adds is a market-dominance notice, measured from actual share. Every beat keeps its event ID. A storyline goes quiet after ten months without news, resolves when its ending condition is recorded, and is marked unresolved if the run ends first.

Startup Wars Daily gets a read-only brief every four months and writes two or three labelled articles. `factCheck` discards any article with a dollar figure, percentage or quotation missing from that brief or the public record, or without a valid event ID. It cannot catch every loose adjective or wrong inference, so the event IDs are the authority. If nothing passes, a plain programmatic summary runs instead.
