const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const usd = n => { const a = Math.abs(n), s = n < 0 ? '-' : ''; return a >= 1e9 ? `${s}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${s}$${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${s}$${(a / 1e3).toFixed(1)}K` : `${s}$${Math.round(a).toLocaleString('en-US')}`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = m => m < 0 ? 'Start' : `${MONTHS[m % 12]}, Year ${Math.floor(m / 12) + 1}`;
let D = null, live = false, newest = '', filter = 'all', who = 'all';

const founder = id => D.founders.find(f => f.id === id);
const company = id => D.companies.find(c => c.id === id);
const fl = id => { const f = founder(id); return f ? `<a href="#/founder/${f.id}"><span class="key" style="--c:${f.color}"></span>${esc(f.name)}</a>` : id === 'fund' ? 'Outside investors' : esc(id); };
const cl = id => { const c = company(id); return c ? `<a href="#/company/${c.id}">${esc(c.name)}</a>` : esc(id); };
const none = t => `<p class="empty">${t}</p>`;
const rank = () => [...D.founders].sort((a, b) => b.netWorth - a.netWorth);
const change = f => { const o = f.worth.at(-13) ?? f.worth[0], r = o ? f.netWorth / o - 1 : 0; return `<span class="${r >= 0 ? 'up' : 'down'}">${r >= 0 ? '▲' : '▼'} ${Math.abs(r * 100).toFixed(0)}%</span> over ${f.worth.length > 13 ? '12 months' : 'the run'}`; };

/* Net worth race on a log scale, from $1K to $1B or beyond. */
const charts = {};
function lines(id, series, { h = 430, log = true, goal = false, label = true, start = 0 } = {}) {
  const W = innerWidth < 700 ? 480 : 980, L = 58, R = label ? 128 : 14, T = 22, B = 28, n = Math.max(2, ...series.map(s => s.v.length));
  const all = series.flatMap(s => s.v), lo = log ? 1e3 : Math.min(0, ...all), hi = goal ? log ? Math.max(1e9, 10 ** Math.ceil(Math.log10(Math.max(1, ...all)))) : Math.max(1e9, ...all) * 1.08 : log ? 10 ** Math.ceil(Math.log10(Math.max(1e4, ...all))) : Math.max(1, ...all) * 1.08;
  const x = i => L + (W - L - R) * i / (n - 1), y = v => { const t = log ? (Math.log10(Math.max(v, lo)) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo)) : (v - lo) / (hi - lo); return h - B - (h - T - B) * Math.min(1, t); };
  const ticks = log ? Array.from({ length: Math.round(Math.log10(hi / lo)) + 1 }, (_, i) => lo * 10 ** i) : (() => { const raw = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].find(k => k * p >= raw) * p; return Array.from({ length: Math.floor(hi / st) - Math.ceil(lo / st) + 1 }, (_, i) => (Math.ceil(lo / st) + i) * st); })();
  if (goal && !ticks.includes(1e9)) ticks.push(1e9);
  const step = Math.max(1, Math.ceil(n / (W < 600 ? 4 : 9) / 3) * 3), ends = series.map(s => ({ s, y: y(s.v.at(-1) ?? 0) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 17) ends[i].y = ends[i - 1].y + 17;
  const over = Math.max(0, (ends.at(-1)?.y ?? 0) - (h - B)); if (over) for (let i = ends.length - 1; i >= 0; i--) ends[i].y = Math.min(ends[i].y, h - B - (ends.length - 1 - i) * 17);
  charts[id] = { series, n, x, W, h, start };
  return `<svg viewBox="0 0 ${W} ${h}" data-chart="${id}" role="img" aria-label="${esc(series.map(s => `${s.name} ${usd(s.v.at(-1) ?? 0)}`).join(', '))}">
  ${ticks.map(t => { const g = goal && t === 1e9; return `<line class="${g ? 'goal' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/><text class="${g ? 'goalt' : ''}" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${t >= 1e9 ? '$' + t / 1e9 + 'B' : t >= 1e6 ? '$' + +(t / 1e6).toFixed(1) + 'M' : t >= 1e3 ? '$' + +(t / 1e3).toFixed(1) + 'K' : usd(t)}</text>`; }).join('')}
  ${Array.from({ length: Math.floor((n - 1) / step) + 1 }, (_, i) => i * step).filter(i => i < n - step / 2 || i === 0).map(i => `<text x="${x(i)}" y="${h - 6}" text-anchor="${i ? 'middle' : 'start'}">${when(i + start - 1)}</text>`).join('')}
  ${series.map(s => `<polyline fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round" points="${s.v.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(s.v.length - 1)}" cy="${y(s.v.at(-1) ?? 0)}" r="4.5" fill="${s.c}" stroke="#142a38" stroke-width="2"/>`).join('')}
  ${label ? ends.map(e => `<text class="name" x="${W - R + 14}" y="${e.y + 4}">${esc(e.s.name)}</text>`).join('') : ''}
  <line data-cross stroke="#a9bcc6" y1="${T}" y2="${h - B}" visibility="hidden"/></svg>`;
}
function hover(ev) {
  const svg = ev.target.closest?.('svg[data-chart]'), tip = $('#tip');
  document.querySelectorAll('[data-cross]').forEach(l => l.setAttribute('visibility', 'hidden'));
  if (!svg) { tip.hidden = true; return; }
  const c = charts[svg.dataset.chart], b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width * c.W;
  const i = Math.max(0, Math.min(c.n - 1, Math.round((px - c.x(0)) / (c.x(1) - c.x(0))))), l = svg.querySelector('[data-cross]');
  l.setAttribute('x1', c.x(i)); l.setAttribute('x2', c.x(i)); l.setAttribute('visibility', 'visible');
  tip.innerHTML = `<b>${when(i + c.start - 1)}</b>${c.series.filter(s => s.v[i] !== undefined).sort((p, q) => q.v[i] - p.v[i]).map(s => `<div><span><span class="key" style="--c:${s.c}"></span>${esc(s.name)}</span><b>${usd(s.v[i])}</b></div>`).join('')}`;
  tip.hidden = false; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 10, ev.clientX + 16) + 'px'; tip.style.top = Math.min(innerHeight - tip.offsetHeight - 10, ev.clientY + 14) + 'px';
}
const feed = (ev, cls = '') => ev.length ? `<ul class="feed ${cls}">${ev.map(e => `<li class="${e.importance === 3 ? 'big' : ''} ${e.id > newest && newest ? 'fresh' : ''}">${esc(e.text)}<time>${esc(e.date)}, ${e.id}${e.private ? ', private' : ''}</time></li>`).join('')}</ul>` : none('Nothing yet. Events appear here as founders act.');
const article = (a, lead) => `<article class="${lead ? 'lead' : ''}"><h3>${esc(a.headline)}</h3><p class="meta">${esc(a.date)}, ${esc(a.kind)} <span class="tag">${esc(a.label)}</span></p><p>${esc(a.body)}</p><p class="meta">Based on ${a.eventIds.map(esc).join(', ') || 'published standings'}</p></article>`;
const story = t => `<li><a href="#/storylines/${t.id}">${esc(t.title)}</a><time>${esc(t.kind)}, ${esc(t.status)}, since ${esc(t.start)}</time>${esc(t.beats.at(-1)?.text)}</li>`;
const DEALS = ['investment', 'acquisition', 'merger', 'partnership', 'noncompete', 'founder_loan', 'founder_payment', 'share_sale'];
let scale = 'dollars';
const raceSeries = () => D.founders.map(f => ({ name: f.name.split(' ')[0], c: f.color, v: f.worth }));
const active = () => D.companies.filter(c => c.status === 'active').sort((a, b) => b.valuation - a.valuation);

const views = {
  home() {
    const news = [...D.articles].reverse(), ev = [...D.events].reverse();
    return `<div class="stage"><section class="race"><h1 style="font-size:24px;margin:0 0 4px 6px">The race from $10,000</h1>${`<div class="filters" style="margin:4px 6px 0">${[['dollars', 'Dollars'], ['growth', 'Growth']].map(([k, t]) => `<button data-scale="${k}" aria-pressed="${scale === k}">${t}</button>`).join('')}</div>` + lines('race', raceSeries(), { goal: true, log: scale === 'growth' })}</section>
    <section><h2>Net worth</h2><ol class="ranks">${rank().map(f => `<li><a href="#/founder/${f.id}" style="--c:${f.color}"><i></i><strong>${esc(f.name)}</strong><span class="w">${usd(f.netWorth)}</span><small>${esc(f.archetype)}, ${change(f)}</small><small>${esc(active().filter(c => c.founderId === f.id).map(c => c.name).join(', ') || 'No company')}</small></a></li>`).join('')}</ol></section></div>
    <dl class="facts"><div><dt>Economy</dt><dd>${esc(D.macro.regime)}</dd></div><div><dt>Total output</dt><dd>${usd(D.consumerSpend)}</dd></div><div><dt>Sales last month</dt><dd>${usd(D.outputHistory.at(-1) ?? 0)}</dd></div><div><dt>Active companies</dt><dd>${active().length}</dd></div><div><dt>Base interest</dt><dd>${(D.macro.rate * 100).toFixed(1)}%</dd></div><div><dt>Founder decisions</dt><dd>${D.decisions}</dd></div><div><dt>Model calls</dt><dd>${D.meta.usage.calls} of ${D.meta.maxCalls}</dd></div><div><dt>Cost at list price</dt><dd>$${D.meta.usage.cost.toFixed(2)} of $${D.meta.maxCost}</dd></div></dl>
    <div class="cols"><section><h2>Startup Wars Daily</h2>${news.length ? news.slice(0, 4).map((a, i) => article(a, !i)).join('') : none('The first edition comes out after four simulated months.')}</section>
    <section><h2>Storylines</h2>${D.storylines.length ? `<ul class="feed">${[...D.storylines].sort((a, b) => b.lastMonth - a.lastMonth).slice(0, 7).map(story).join('')}</ul>` : none('No storyline has formed yet.')}<h2 style="margin-top:30px">Recent deals</h2>${feed(ev.filter(e => DEALS.includes(e.type)).slice(0, 6))}</section>
    <section><h2>Live events</h2>${feed(ev.slice(0, 45), 'scroll')}</section></div>
    <section style="margin-top:36px"><h2>Markets</h2>${markets()}</section>`;
  },
  founder(id) {
    const f = founder(id); if (!f) return none('No such founder.');
    const mine = D.companies.filter(c => c.founderId === id || c.owners.some(o => o.id === id)), said = D.messages.filter(m => m.from === id && m.channel !== 'private').reverse();
    return `<div class="who" style="--c:${f.color}"><h1>${esc(f.name)}</h1><p>${esc(f.archetype)}. ${esc(f.bio)}</p><div class="w">${usd(f.netWorth)}</div><span class="meta">${change(f)}; ${usd(f.cash)} in personal cash</span></div>
    <section class="race">${lines('f', [{ name: f.name, c: f.color, v: f.worth }], { h: 300, label: false })}</section>
    <div class="two"><div><section><h2>Companies and investments</h2>${companies(mine, id)}</section><section><h2>Achievements and failures</h2>${feed(D.events.filter(e => e.founders.includes(id) && e.importance >= 2).reverse().slice(0, 40), 'scroll')}</section></div>
    <div><section><h2>From their diary</h2>${f.thought ? `<blockquote style="--c:${f.color}">${esc(f.thought)}</blockquote>` : none('No decision yet.')}<dl class="kv"><dt>Strategy</dt><dd>${esc(f.strategy) || 'Not stated'}</dd><dt>Objective</dt><dd>${esc(f.objective) || 'Not stated'}</dd><dt>Personality</dt><dd>${esc(f.personality)}</dd><dt>Risk</dt><dd>${esc(f.risk)}</dd></dl></section>
    <section><h2>Relationships</h2><div class="wrap"><table><tr><th>Founder</th><th class="n">Trust</th><th class="n">Rivalry</th><th class="n">Loyalty</th></tr>${Object.entries(f.relations).map(([k, r]) => `<tr><td>${fl(k)}${r.notes.length ? `<span class="meta">${esc(r.notes.at(-1))}</span>` : ''}</td><td class="n">${r.trust}</td><td class="n">${r.rivalry}</td><td class="n">${r.loyalty}</td></tr>`).join('')}</table></div></section>
    <section><h2>Public statements</h2>${said.slice(0, 8).map(m => `<blockquote style="--c:${f.color}">“${esc(m.text)}”<span class="meta">${esc(m.date)}</span></blockquote>`).join('') || none('Nothing said in public yet.')}</section>
    <section><h2>Storylines</h2>${D.storylines.some(t => t.founders.includes(id)) ? `<ul class="feed">${D.storylines.filter(t => t.founders.includes(id)).reverse().map(story).join('')}</ul>` : none('Not part of a storyline yet.')}</section></div></div>`;
  },
  companies() { return `<h1 style="margin-bottom:18px">Companies</h1>${companies([...active(), ...D.companies.filter(c => c.status !== 'active').reverse()])}`; },
  company(id) {
    const c = company(id); if (!c) return none('No such company.');
    const l = c.last, f = founder(c.founderId), col = f?.color ?? '#a9bcc6', mk = new Set(c.products.filter(p => p.active).map(p => p.market));
    const rivals = active().filter(x => x.id !== id && x.products.some(p => p.active && mk.has(p.market))), start = (c.history[0]?.[0] ?? 0) + 1;
    return `<div class="who" style="--c:${col}"><h1>${esc(c.name)}</h1><p>${esc(c.tagline)} ${esc(c.description)}</p><div class="w">${usd(c.valuation)}</div><span class="meta">Run by ${fl(c.founderId)}, ${esc(c.status)}${c.endedMonth !== null ? ' ' + when(c.endedMonth) : ''}, founded ${when(c.createdMonth)}</span></div>
    <dl class="facts">${[['Monthly revenue', l?.revenue], ['Monthly profit', l?.profit], ['Monthly expenses', l ? l.revenue - l.profit : undefined], ['Cash', c.cash], ['Debt', c.debt]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v === undefined ? 'No accounts yet' : usd(v)}</dd></div>`).join('')}<div><dt>Employees</dt><dd>${c.staff}</dd></div><div><dt>Reputation</dt><dd>${c.reputation}/100</dd></div></dl>
    <div class="two"><section class="race"><h2>Revenue and profit</h2>${c.history.length > 1 ? `<p class="meta"><span class="key" style="--c:#3987e5"></span>Revenue &nbsp; <span class="key" style="--c:#c98500"></span>Profit</p>${lines('c', [{ name: 'Revenue', c: '#3987e5', v: c.history.map(h => h[1]) }, { name: 'Profit', c: '#c98500', v: c.history.map(h => h[2]) }], { h: 320, log: false, start })}` : none('Charts appear after two months of accounts.')}</section>
    <section><h2>Ownership</h2><div class="wrap"><table>${c.owners.map(o => `<tr><td>${fl(o.id)}</td><td class="n">${o.pct.toFixed(1)}%</td></tr>`).join('')}</table></div><h2 style="margin-top:24px">Competitors</h2>${rivals.length ? rivals.map(x => cl(x.id)).join(', ') : none('No rival founder sells in the same market.')}</section></div>
    <section style="margin-top:28px"><h2>Products</h2><div class="wrap"><table><tr><th>Product</th><th>Market</th><th>Segment</th><th class="n">Price</th><th class="n">Quality</th><th class="n">Known by</th><th class="n">Sold last month</th><th class="n">Market share</th></tr>${c.products.map(p => `<tr><td>${esc(p.name)}${p.active ? '' : ' (ended)'}<span class="meta">${esc(p.description)}</span></td><td>${esc(D.markets.find(m => m.id === p.market)?.name)}</td><td>${p.segment}</td><td class="n">$${p.price}</td><td class="n">${p.quality}</td><td class="n">${(p.awareness * 100).toFixed(2)}%</td><td class="n">${p.units.toLocaleString()}</td><td class="n">${(p.share * 100).toFixed(2)}%</td></tr>`).join('')}</table></div></section>
    <section><h2>History</h2>${feed(D.events.filter(e => e.companies.includes(id)).reverse().slice(0, 50))}</section>`;
  },
  newsroom() { const a = [...D.articles].reverse(); return `<h1 style="margin-bottom:20px">Startup Wars Daily</h1><div class="two" style="margin-top:0"><section>${a.map((x, i) => article(x, !i)).join('') || none('The first edition comes out after four simulated months.')}</section><section><h2>Breaking</h2>${feed(D.events.filter(e => e.importance === 3).reverse().slice(0, 30))}</section></div>`; },
  storylines(id) {
    const t = D.storylines.find(s => s.id === id);
    if (t) return `<p><a href="#/storylines">All storylines</a></p><h1>${esc(t.title)}</h1><p class="meta">${esc(t.kind)}, ${esc(t.status)}, began ${esc(t.start)}. ${t.founders.map(fl).join(', ')}</p><p>${esc(t.summary)}</p><ul class="feed">${t.beats.map(b => `<li class="${b.turning ? 'big' : ''}">${esc(b.text)}<time>${esc(b.date)}, ${b.eventId}${b.turning ? ', turning point' : ''}</time></li>`).join('')}</ul><h2 style="margin-top:24px">Outcome</h2><p>${esc(t.ending ?? 'Still unfolding.')}</p>`;
    return `<h1 style="margin-bottom:18px">Storylines</h1>${D.storylines.length ? `<ul class="feed" style="max-width:80ch">${[...D.storylines].sort((a, b) => b.lastMonth - a.lastMonth).map(story).join('')}</ul>` : none('No storyline has formed yet. They are detected from connected events.')}`;
  },
  timeline() {
    const ev = [...D.events].reverse().filter(e => (filter === 'all' || (filter === 'major' ? e.importance === 3 : DEALS.includes(e.type) || e.type.startsWith('offer'))) && (who === 'all' || e.founders.includes(who)));
    return `<h1 style="margin-bottom:16px">Timeline</h1><div class="filters">${[['all', 'Everything'], ['major', 'Major events'], ['deals', 'Deals and offers']].map(([k, n]) => `<button data-filter="${k}" aria-pressed="${filter === k}">${n}</button>`).join('')}<select id="who" aria-label="Founder"><option value="all">All founders</option>${D.founders.map(f => `<option value="${f.id}" ${who === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></div>${feed(ev.slice(0, 400))}`;
  },
  network() {
    const P = Object.fromEntries(D.founders.map((f, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [f.id, [400 + 230 * Math.cos(a), 270 + 195 * Math.sin(a)]]; })), pairs = D.founders.flatMap((a, i) => D.founders.slice(i + 1).map(b => ({ a, b, t: (a.relations[b.id].trust + b.relations[a.id].trust) / 2, r: (a.relations[b.id].rivalry + b.relations[a.id].rivalry) / 2, k: D.contracts.filter(k => k.status === 'active' && [k.a, k.b].includes(a.id) && [k.a, k.b].includes(b.id)).length })));
    return `<h1 style="margin-bottom:14px">Relationships</h1><div class="two" style="margin-top:0"><section class="race"><p class="meta">Solid lines are trust, dashed lines are rivalry. Thicker means stronger. The number on a line counts active contracts.</p><svg viewBox="0 0 800 540" role="img" aria-label="Map of trust and rivalry between founders">${pairs.map(p => { const [x1, y1] = P[p.a.id], [x2, y2] = P[p.b.id], w = Math.min(9, Math.abs(p.t) / 9), z = Math.min(9, p.r / 9), dx = (y2 - y1) / 90, dy = (x1 - x2) / 90; return `${p.t > 1 ? `<line x1="${x1 + dx}" y1="${y1 + dy}" x2="${x2 + dx}" y2="${y2 + dy}" stroke="#7fd6a8" stroke-width="${1 + w}"/>` : ''}${p.r > 1 ? `<line x1="${x1 - dx}" y1="${y1 - dy}" x2="${x2 - dx}" y2="${y2 - dy}" stroke="#ff9d8f" stroke-width="${1 + z}" stroke-dasharray="9 7"/>` : ''}${p.k ? `<text class="name" x="${(x1 + x2) / 2 + 8}" y="${(y1 + y2) / 2 - 8}">${p.k}</text>` : ''}`; }).join('')}${D.founders.map(f => { const [x, y] = P[f.id]; return `<a href="#/founder/${f.id}"><circle cx="${x}" cy="${y}" r="25" fill="${f.color}" stroke="#142a38" stroke-width="4"/><text class="name" x="${x}" y="${y + (y < 270 ? -36 : 46)}" text-anchor="middle">${esc(f.name)}</text></a>`; }).join('')}</svg></section>
    <section><h2>Every pair</h2><div class="wrap"><table><tr><th>Founders</th><th class="n">Trust</th><th class="n">Rivalry</th><th class="n">Contracts</th></tr>${pairs.sort((a, b) => b.r + Math.abs(b.t) - a.r - Math.abs(a.t)).map(p => `<tr><td>${esc(p.a.name)} and ${esc(p.b.name)}</td><td class="n">${p.t.toFixed(0)}</td><td class="n">${p.r.toFixed(0)}</td><td class="n">${p.k}</td></tr>`).join('')}</table></div></section></div>
    <section><h2>Private messages</h2><p class="meta">Spectators can read these. Other founders cannot.</p><ul class="feed">${D.messages.filter(m => m.channel === 'private').reverse().slice(0, 40).map(m => `<li>${fl(m.from)} to ${fl(m.to)}: ${esc(m.text)}<time>${esc(m.date)}</time></li>`).join('') || '<li class="empty">No messages yet.</li>'}</ul></section>`;
  },
};
const companies = (l, holder) => l.length ? `<div class="wrap"><table><tr><th>Company</th><th>Run by</th>${holder ? '<th class="n">Stake</th>' : ''}<th class="n">Revenue / month</th><th class="n">Profit / month</th><th class="n">Staff</th><th class="n">Valuation</th><th>Status</th></tr>${l.map(c => `<tr><td>${cl(c.id)}</td><td>${fl(c.founderId)}</td>${holder ? `<td class="n">${(c.owners.find(o => o.id === holder)?.pct ?? 0).toFixed(0)}%</td>` : ''}<td class="n">${usd(c.last?.revenue ?? 0)}</td><td class="n">${usd(c.last?.profit ?? 0)}</td><td class="n">${c.staff}</td><td class="n">${usd(c.valuation)}</td><td>${esc(c.status)}</td></tr>`).join('')}</table></div>` : none('No companies yet.');
const markets = () => `<div class="wrap"><table><tr><th>Market</th><th class="n">Spending / month</th><th class="n">Demand against normal</th><th class="n">Typical price</th><th>Founder companies by share</th></tr>${[...D.markets].sort((a, b) => b.size - a.size).map(m => { const s = active().flatMap(c => c.products.filter(p => p.active && p.market === m.id).map(p => ({ c, p }))).sort((a, b) => b.p.share - a.p.share); return `<tr><td>${esc(m.name)}${m.invented ? ' <span class="tag">invented</span>' : ''}</td><td class="n">${usd(m.size)}</td><td class="n">${m.trend >= 1 ? '▲' : '▼'} ${Math.abs((m.trend - 1) * 100).toFixed(0)}%</td><td class="n">$${m.refPrice}</td><td>${s.slice(0, 4).map(({ c, p }) => `${cl(c.id)} ${(p.share * 100).toFixed(2)}%`).join(', ') || '<span class="empty">None</span>'}</td></tr>`; }).join('')}</table></div>`;

const NAV = [['', 'Race'], ['companies', 'Companies'], ['newsroom', 'Newsroom'], ['storylines', 'Storylines'], ['timeline', 'Timeline'], ['network', 'Relationships']];
const hms = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function bar() {
  const m = D.meta, here = location.hash.split('/')[1] ?? '', done = m.status === 'finished', now = m.endedAt ?? Date.now();
  $('#bar').innerHTML = `<a class="brand" href="#/">Startup Wars</a><nav aria-label="Main">${NAV.map(([k, n]) => `<a href="#/${k}" ${here === k ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div class="clocks"><div><span>Simulated </span><b>${esc(D.date)}</b></div><div><span>Elapsed </span><b data-el>${m.startedAt ? hms(now - m.startedAt) : '0:00:00'}</b></div>${done ? '<div><b>Finished</b></div>' : `<div><span>Remaining </span><b data-rem>${m.hardStopAt ? hms(m.hardStopAt - now) : ''}</b></div>`}${live && !done ? '<button class="stopbtn" id="stopbtn">Emergency stop</button>' : ''}</div>`;
  $('#notice').textContent = m.mode === 'mock' ? 'Test data from rule-based stand-ins. This is not the experiment.' : m.rehearsal ? 'Rehearsal used to test the software. This is not the experiment.' : m.status === 'reporting' ? 'The economy has stopped. Final reports are being written.' : done ? `Final results. Ended because ${m.termination}.` : '';
}
function render(top) {
  if (!D) return;
  const [, v = '', id] = location.hash.split('/'), s = document.querySelector('.scroll')?.scrollTop ?? 0, y = scrollY;
  $('#main').innerHTML = (views[v || 'home'] ?? views.home)(id && decodeURIComponent(id)); bar();
  const n = document.querySelector('.scroll'); if (n && !top) n.scrollTop = s;
  scrollTo(0, top ? 0 : y);
}
async function load() {
  for (const u of ['api/state', 'data.json']) try { const r = await fetch(u); if (!r.ok) continue; const d = await r.json(); newest = D?.events.at(-1)?.id ?? ''; D = d; live = u === 'api/state'; render(); return; } catch (e) { console.error(e); }
  if (!D) $('#main').innerHTML = none('No data found. Start the simulation, then reload this page.');
}
addEventListener('hashchange', () => { render(true); $('#main').focus({ preventScroll: true }); });
addEventListener('pointermove', hover); addEventListener('resize', () => render());
document.addEventListener('click', e => { const g = e.target.closest('[data-scale]'); if (g) { scale = g.dataset.scale; render(); } const f = e.target.closest('[data-filter]'); if (f) { filter = f.dataset.filter; render(); } if (e.target.id === 'stopbtn') { $('#stopword').value = ''; $('#stopgo').disabled = true; $('#stop').showModal(); } });
document.addEventListener('change', e => { if (e.target.id === 'who') { who = e.target.value; render(); } });
$('#stopword').addEventListener('input', e => { $('#stopgo').disabled = e.target.value !== 'STOP'; });
$('#stop').addEventListener('close', () => { if ($('#stop').returnValue === 'yes' && $('#stopword').value === 'STOP') fetch('api/emergency-stop', { method: 'POST', headers: { 'X-Confirm': 'STOP' } }); });
setInterval(() => { if (!D?.meta.startedAt || D.meta.endedAt) return; const e = $('[data-el]'), r = $('[data-rem]'); if (e) e.textContent = hms(Date.now() - D.meta.startedAt); if (r) r.textContent = hms(D.meta.hardStopAt - Date.now()); }, 1000);
await load();
if (live && D.meta.status !== 'finished') { const es = new EventSource('api/stream'); es.onmessage = load; es.onerror = () => { if (D.meta.status !== 'finished') $('#notice').textContent = 'Connection to the simulation lost. Retrying…'; }; }
