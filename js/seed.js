/* =========================================================
   Tuition Queue: sample data for the demo day.

   TQ.buildSeed(realNow) builds the morning of Friday, Dec 4, 2026
   as it looks at 10:15 AM:
     - 98 served: 27, 26, 25 at Counters 1-3 (regular), 20 at Counter 4 (priority)
     - being served: R-079, R-080, R-081 and P-021
     - waiting: R-082 to R-109 and P-022 to P-025 (32 students)
   The cashiers are busy about 95% of the time (the case study figure).
   Waits follow the simulation's current setup: a student who arrives
   at 8:00 waits about 5 minutes, at 9:00 about 44, at 9:30 about 68.
   So the morning matches the model, and the Reports validation table
   compares like with like. Because only the morning has passed by
   10:15, the average wait so far is lower than the full-day 45 minutes.

   A fixed "random" seed is used, so every reset gives the same data.
   All student numbers are made up.
   ========================================================= */

TQ.buildSeed = function (realNow) {
  var MIN = TQ.MINUTE;
  var OPEN = TQ.DAY_OPEN;        // 8:00 AM
  var NOW = TQ.DEMO_START;       // 10:15 AM
  var DAY_MIN = (NOW - OPEN) / MIN;   // 135 minutes since opening

  function at(h, m) { return new Date(2026, 11, 4, h, m).getTime(); }

  // Same small random-number generator as design/sim.js: same seed, same numbers.
  var seed = 2026;
  function rand() {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
  // n random positive numbers that add up to total
  function split(total, n) {
    var parts = [];
    for (var i = 0; i < n; i++) parts.push(0.7 + rand() * 0.6);
    var scale = total / sum(parts);
    return parts.map(function (p) { return p * scale; });
  }

  /* ---------- Made-up student numbers, never repeated ---------- */
  var usedSn = {};
  function newSn() {
    var sn;
    do {
      var year = 2022 + Math.floor(rand() * 5);
      sn = year + '-' + String(1 + Math.floor(rand() * 1500)).padStart(5, '0');
    } while (usedSn[sn]);
    usedSn[sn] = true;
    return sn;
  }
  function randomLevel() {
    var r = rand();
    return r < 0.2 ? 'Junior High' : r < 0.5 ? 'Senior High' : 'College';
  }

  // Students shown by name in the design screens, kept the same here.
  var known = {
    'R-079': ['2024-00342', 'College'],     'R-080': ['2025-01108', 'Senior High'],
    'R-081': ['2022-00519', 'College'],     'P-021': ['2023-01177', 'College'],
    'R-082': ['2024-00381', 'College'],     'R-083': ['2025-00944', 'Senior High'],
    'R-084': ['2023-00615', 'College'],     'R-085': ['2026-00158', 'Junior High'],
    'R-086': ['2025-00702', 'Senior High'], 'R-087': ['2023-00288', 'College'],
    'P-022': ['2026-00073', 'Junior High'], 'P-023': ['2024-01230', 'College']
  };
  Object.keys(known).forEach(function (no) { usedSn[known[no][0]] = true; });

  var tickets = [];
  function addTicket(no, lane, level, status, issued, called, done, counter) {
    var k = known[no];
    tickets.push({
      no: no, lane: lane,
      sn: k ? k[0] : newSn(),
      level: k ? k[1] : level,
      status: status, issued: issued, called: called, done: done, counter: counter
    });
  }
  function num(letter, n) { return letter + '-' + String(n).padStart(3, '0'); }

  /* ---------- Step 1: each counter's morning, 8:00 to 10:15 ----------
     busy share = utilization target. The rest is short idle gaps.
     The last service is still going on (started a few minutes ago). */
  var plan = [
    { id: 1, lane: 'regular',  served: 27, util: 0.97, startedAgo: 4 },
    { id: 2, lane: 'regular',  served: 26, util: 0.96, startedAgo: 3 },
    { id: 3, lane: 'regular',  served: 25, util: 0.94, startedAgo: 2 },
    { id: 4, lane: 'priority', served: 20, util: 0.93, startedAgo: 3 }
  ];
  var done = { regular: [], priority: [] };   // finished services
  var currentCall = {};                       // when each counter called its current student

  plan.forEach(function (p) {
    var busy = DAY_MIN * p.util - p.startedAgo;   // minutes of finished services
    var idle = DAY_MIN * (1 - p.util);
    var services = split(busy, p.served);
    var gaps = split(idle, p.served + 1);
    var t = OPEN;
    for (var i = 0; i < p.served; i++) {
      t += gaps[i] * MIN;
      var called = t;
      t += services[i] * MIN;
      done[p.lane].push({ counter: p.id, called: called, done: t });
    }
    currentCall[p.id] = t + gaps[p.served] * MIN;   // equals 10:15 minus startedAgo
  });

  /* ---------- Step 2: how long a student waits, by arrival time ----------
     The simulation's current setup (js/sim.js, 4 cashiers, 5.65 min) gives the
     average wait for each half hour. Points are [minutes after 8:00, wait in minutes],
     at the middle of each half hour. Copied here so the seed does not need sim.js. */
  var WAIT_CURVE = [[0, 2], [15, 4.8], [45, 20.2], [75, 43.5], [105, 68.1], [135, 79.9], [165, 83.4]];
  // The simulation's figure is for everyone. Regular students wait a little longer
  // than that, priority students (own counter) much less.
  var LANE_FACTOR = { regular: 1.12, priority: 0.3 };

  // Wait for a student who arrives at time t, read off the curve (straight lines between points).
  function waitAt(t, lane) {
    var m = (t - OPEN) / MIN;
    var w = WAIT_CURVE[WAIT_CURVE.length - 1][1];
    for (var k = 0; k < WAIT_CURVE.length - 1; k++) {
      var a = WAIT_CURVE[k], b = WAIT_CURVE[k + 1];
      if (m <= a[0]) { w = a[1]; break; }
      if (m <= b[0]) { w = a[1] + (b[1] - a[1]) * (m - a[0]) / (b[0] - a[0]); break; }
    }
    return Math.max(1, w * LANE_FACTOR[lane]) * MIN;
  }

  // We know when a student was called. Find when they arrived:
  // arrival + wait(arrival) = called. Halving the search range 40 times pins it down.
  function arrivalFor(called, lane) {
    var lo = called - 3 * 60 * MIN, hi = called;
    for (var step = 0; step < 40; step++) {
      var mid = (lo + hi) / 2;
      if (mid + waitAt(mid, lane) < called) lo = mid; else hi = mid;
    }
    return lo;
  }

  /* ---------- Step 3: give numbers in the order students were called ---------- */
  function serveLane(letter, lane) {
    var list = done[lane].sort(function (a, b) { return a.called - b.called; });
    list.forEach(function (s, i) {
      addTicket(num(letter, i + 1), lane, randomLevel(), 'served', arrivalFor(s.called, lane), s.called, s.done, s.counter);
    });
  }
  serveLane('R', 'regular');
  serveLane('P', 'priority');

  // The four students at a counter now
  addTicket('R-079', 'regular', null, 'serving', arrivalFor(currentCall[1], 'regular'), currentCall[1], null, 1);
  addTicket('R-080', 'regular', null, 'serving', arrivalFor(currentCall[2], 'regular'), currentCall[2], null, 2);
  addTicket('R-081', 'regular', null, 'serving', arrivalFor(currentCall[3], 'regular'), currentCall[3], null, 3);
  addTicket('P-021', 'priority', null, 'serving', arrivalFor(currentCall[4], 'priority'), currentCall[4], null, 4);
  var lastRegular = tickets[tickets.length - 2].issued;   // when R-081 arrived
  var lastPriority = tickets[tickets.length - 1].issued;  // when P-021 arrived

  /* ---------- Step 4: the 32 waiting students ----------
     They arrived after the last student called in their lane, up to 10:14.
     Levels must total College 15, Senior High 11, Junior High 6.
     The 8 named in the design use College 4, Senior High 2, Junior High 2,
     so the other 24 get College 11, Senior High 9, Junior High 4, shuffled. */
  var rest = [];
  [['College', 11], ['Senior High', 9], ['Junior High', 4]].forEach(function (pair) {
    for (var i = 0; i < pair[1]; i++) rest.push(pair[0]);
  });
  for (var i = rest.length - 1; i > 0; i--) {          // shuffle
    var j = Math.floor(rand() * (i + 1));
    var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
  }
  function nextLevel(no) { return known[no] ? null : rest.pop(); }

  function spread(first, last, i, n) { return first + (last - first) * (i + 1) / n; }
  for (var r = 82; r <= 109; r++) {                     // 28 regular, evenly up to 10:14
    var issued = spread(lastRegular, at(10, 14), r - 82, 28);
    addTicket(num('R', r), 'regular', nextLevel(num('R', r)), 'waiting', issued, null, null, null);
  }
  [22, 23, 24, 25].forEach(function (p, i) {           // 4 priority, evenly up to 10:12
    var issued = spread(lastPriority, at(10, 12), i, 4);
    addTicket(num('P', p), 'priority', nextLevel(num('P', p)), 'waiting', issued, null, null, null);
  });

  /* ---------- Counters ---------- */
  function counter(id, lane, open, staff, current) {
    return {
      id: id, name: 'Counter ' + id, lane: lane, open: open, staff: staff, current: current,
      openSince: open ? OPEN : null,   // when it was last opened
      openMs: 0                        // time it was open before that
    };
  }
  var counters = [
    counter(1, 'regular', true, '[Cashier name]', 'R-079'),
    counter(2, 'regular', true, '[Cashier name]', 'R-080'),
    counter(3, 'regular', true, '[Cashier name]', 'R-081'),
    counter(4, 'priority', true, '[Cashier name]', 'P-021'),
    counter(5, 'regular', false, '[Standby cashier]', null)
  ];
  counters[4].standby = true;

  return {
    version: 1,
    clock: { realStart: realNow },
    next: { R: 110, P: 26 },
    tickets: tickets,
    counters: counters,
    bookings: [],
    settings: {
      opens: '8:00 AM', closes: '4:00 PM', peakStart: '9:00 AM', peakEnd: '11:30 AM',
      avgService: 5.5,
      serviceByLevel: { 'Junior High': 4.8, 'Senior High': 5.7, 'College': 6.1 },
      targetWait: '', targetUtil: '', budget: '', warnQueue: 30,
      priority: { pwd: true, pregnant: true, senior: true, helpRegular: true }
    }
  };
};
