import type { Founder } from '../src/engine/types.ts';
import { World, newState, usd } from '../src/engine/world.ts';
import { mockReply } from '../src/agents/mock.ts';
import { round } from '../src/agents/founder.ts';
import { CONFIG } from '../src/engine/config.ts';
const styles=[.9,.7,.3,.6,.45];
for(const seed of ['a','b','c','d']){const w=new World(newState(seed),{ledger(){},event(){}});const t=Date.now();
const ask=async(f:Founder,ph:"main"|"response"|"reflection")=>JSON.parse(mockReply(w,f,ph,styles[CONFIG.founders.findIndex(x=>x.id===f.id)]));
for(let i=0;i<120;i++){await round(w,ask,'main',Object.values(w.s.founders),()=>{});const inb=Object.values(w.s.founders).filter(f=>w.s.offers.some(o=>o.to===f.id&&o.status==='open'));await round(w,ask,'response',inb,()=>{});w.advanceMonth();}
console.log(seed,Date.now()-t+'ms','bankr',w.s.events.filter(e=>e.type==='bankruptcy').length,'rows',w.s.ledgerSeq);
for(const f of Object.values(w.s.founders))console.log(' ',f.id.padEnd(7),[6,12,24,36,60,84,120].map(m=>usd(f.worth[m]!)).join(' '),w.owned(f.id).map(c=>c.name+' rev'+usd(c.history.at(-1)!.revenue)+' p'+usd(c.history.at(-1)!.profit)+' sh'+c.products.map(p=>(p.share*100).toFixed(1)).join('/')).join('; '));
const rej:Record<string,number>={};for(const d of w.s.decisions)for(const r of d.results)if(!r.ok)rej[r.type+': '+r.detail.replace(/[\d.,$KM]+/g,'#').slice(0,60)]=(rej[r.type+': '+r.detail.replace(/[\d.,$KM]+/g,'#').slice(0,60)]??0)+1;if(seed==='a')console.log(rej)}
