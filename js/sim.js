// Discrete-event queue simulation of one cashier day (8:00 to 16:00 arrivals).
function rng(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Sample arrivals per half hour. Replace with counts the group collects.
const ARRIVALS = [28, 33, 39, 36, 30, 22, 15, 11, 12, 16, 18, 17, 15, 13, 11, 7];
function runDay(o, seed) {
  const r = rng(seed);
  const total = ARRIVALS.reduce((a, b) => a + b, 0);
  const mean = total / ARRIVALS.length;
  const dayFactor = 0.92 + r() * 0.16;
  const students = [];
  ARRIVALS.forEach((n, slot) => {
    // appointment slots move part of each slot's demand toward the daily average
    const shaped = n + (mean - n) * o.spread / 100;
    const count = Math.round(shaped * o.demand / 100 * dayFactor);
    for (let i = 0; i < count; i++) {
      const lv = r();
      const base = lv < 0.2 ? 0.85 : lv < 0.5 ? 1 : 1.08;
      students.push({ at: slot * 30 + r() * 30, pri: r() < 0.15, svc: o.service * base * (0.6 + r() * 0.8) * (1 - o.faster / 100) });
    }
  });
  students.sort((a, b) => a.at - b.at);
  const cashiers = [];
  for (let c = 0; c < o.cashiers; c++) cashiers.push({ free: 0, pri: c === o.cashiers - 1, from: 0, to: Infinity });
  if (o.extra) cashiers.push({ free: 60, pri: false, from: 60, to: 210 });
  const qr = [], qp = [];
  let next = 0, t = 0, maxQ = 0, busy = 0, done = 0;
  while (done < students.length) {
    while (next < students.length && students[next].at <= t) { const s = students[next++]; (s.pri ? qp : qr).push(s); }
    for (const c of cashiers) {
      if (c.free > t || t < c.from || t >= c.to) continue;
      const s = c.pri ? (qp.shift() || qr.shift()) : (qr.shift() || qp.shift());
      if (!s) continue;
      s.wait = t - s.at; c.free = t + s.svc; done++;
      busy += Math.max(0, Math.min(t + s.svc, 480) - Math.min(t, 480));
    }
    maxQ = Math.max(maxQ, qr.length + qp.length);
    let nt = next < students.length ? students[next].at : Infinity;
    for (const c of cashiers) {
      if (c.free > t) nt = Math.min(nt, c.free);
      if (c.from > t) nt = Math.min(nt, c.from);
    }
    if (nt === Infinity) break;
    t = nt;
  }
  const open = o.cashiers * 480 + (o.extra ? 150 : 0);
  const slots = ARRIVALS.map((_, k) => {
    const g = students.filter((s) => s.at >= k * 30 && s.at < (k + 1) * 30);
    return g.length ? g.reduce((a, s) => a + s.wait, 0) / g.length : 0;
  });
  return { wait: students.reduce((a, s) => a + s.wait, 0) / students.length, util: busy / open * 100, maxQ: maxQ, served: students.length, slots: slots };
}
function simulate(o) {
  const runs = [];
  for (let i = 1; i <= 30; i++) runs.push(runDay(o, i * 97));
  const avg = (f) => runs.reduce((a, x) => a + f(x), 0) / runs.length;
  return {
    wait: avg((x) => x.wait), util: avg((x) => x.util), maxQ: avg((x) => x.maxQ), served: avg((x) => x.served),
    low: Math.min(...runs.map((x) => x.wait)), high: Math.max(...runs.map((x) => x.wait)),
    slots: ARRIVALS.map((_, k) => avg((x) => x.slots[k]))
  };
}
