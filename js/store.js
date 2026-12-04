/* =========================================================
   Tuition Queue: the data store.

   All queue data lives in ONE object, saved in the browser's
   localStorage under the key "tq.data". Every page reads and
   writes through the functions below, so the kiosk, board,
   cashier and dashboard always see the same data.

   Other tabs are told about changes by the browser's "storage"
   event. The tab that made the change gets a "tq-change" event.

   Everything is put on one global object, TQ, so a page can call
   for example TQ.issueTicket(...) or TQ.stats().
   ========================================================= */

var TQ = {};

(function () {
  var KEY = 'tq.data';
  var VERSION = 1;
  var MINUTE = 60 * 1000;   // one minute in milliseconds

  // The demo day: Friday, December 4, 2026. (Months count from 0, so 11 = December.)
  TQ.DEMO_START = new Date(2026, 11, 4, 10, 15).getTime();  // the clock starts at 10:15 AM
  TQ.DAY_OPEN = new Date(2026, 11, 4, 8, 0).getTime();      // the cashier opens at 8:00 AM
  TQ.MINUTE = MINUTE;
  TQ.LEVELS = ['College', 'Senior High', 'Junior High'];

  /* ---------- Loading and saving ---------- */

  // Read the data. If there is none yet (first visit), build the sample day.
  TQ.load = function () {
    var text = localStorage.getItem(KEY);
    if (text) {
      try {
        var data = JSON.parse(text);
        if (data.version === VERSION) return data;
      } catch (e) { /* broken data: fall through and rebuild */ }
    }
    var fresh = TQ.buildSeed(Date.now());   // from seed.js
    localStorage.setItem(KEY, JSON.stringify(fresh));
    return fresh;
  };

  // Save the data and tell this tab that something changed.
  // (Other tabs find out by themselves through the "storage" event.)
  TQ.save = function (data) {
    localStorage.setItem(KEY, JSON.stringify(data));
    window.dispatchEvent(new Event('tq-change'));
  };

  // Load, let fn change the data, save, and return whatever fn returned.
  // Every action below uses this, so no change is ever lost.
  function update(fn) {
    var data = TQ.load();
    var result = fn(data);
    TQ.save(data);
    return result;
  }

  // Run callback whenever the data changes, in this tab or another one.
  TQ.onChange = function (callback) {
    window.addEventListener('tq-change', callback);
    window.addEventListener('storage', function (e) {
      if (e.key === KEY || e.key === null) callback();
    });
  };

  // Put the sample day back (used by the "Reset demo data" button).
  TQ.resetDemo = function () {
    TQ.save(TQ.buildSeed(Date.now()));
  };

  /* ---------- Demo clock ----------
     The clock starts at 10:15 AM when the data is created and then
     runs at normal speed. realStart is the real time it was created. */

  TQ.now = function () {
    var data = TQ.load();
    return TQ.DEMO_START + (Date.now() - data.clock.realStart);
  };

  TQ.formatTime = function (ms) {
    return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };
  TQ.formatDate = function (ms) {
    return new Date(ms).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };
  TQ.minutesBetween = function (from, to) {
    return Math.round((to - from) / MINUTE);
  };

  /* ---------- Student numbers ----------
     Format: 4-digit year, dash, 5 digits, for example 2024-00381. */

  TQ.isValidStudentNo = function (sn) {
    return /^\d{4}-\d{5}$/.test(sn);
  };
  // "202400381" -> "2024-00381"
  TQ.formatStudentNo = function (digits) {
    return digits.slice(0, 4) + '-' + digits.slice(4);
  };

  /* ---------- Looking things up ---------- */

  function isActive(t) { return t.status === 'waiting' || t.status === 'serving'; }

  TQ.getTicket = function (no) {
    return TQ.load().tickets.find(function (t) { return t.no === no; }) || null;
  };

  // The student's current ticket (waiting or being served), or null.
  TQ.findActive = function (sn) {
    return TQ.load().tickets.find(function (t) { return t.sn === sn && isActive(t); }) || null;
  };

  // Order of the line: students who checked in for a booking go first,
  // then walk-ins. Within each group, whoever came first is first.
  TQ.lineOrder = function (a, b) {
    return (b.booked ? 1 : 0) - (a.booked ? 1 : 0) || a.issued - b.issued;
  };

  // Waiting tickets for one lane ("regular" or "priority"), first in line first.
  function waitingIn(data, lane) {
    return data.tickets
      .filter(function (t) { return t.status === 'waiting' && t.lane === lane; })
      .sort(TQ.lineOrder);
  }
  TQ.waitingList = function (lane) { return waitingIn(TQ.load(), lane); };

  // How many students are ahead of this ticket in its lane.
  TQ.aheadOf = function (no) {
    var t = TQ.getTicket(no);
    if (!t || t.status !== 'waiting') return 0;
    return TQ.waitingList(t.lane).findIndex(function (w) { return w.no === no; });
  };

  // The students a counter will call next, in order: its own lane first,
  // then the other lane (a free counter helps the other lane when its own is empty).
  // The priority counter only helps the regular lane if Settings allows it.
  function callOrder(data, counter) {
    var own = waitingIn(data, counter.lane);
    if (counter.lane === 'priority' && !data.settings.priority.helpRegular) return own;
    var other = counter.lane === 'priority' ? 'regular' : 'priority';
    return own.concat(waitingIn(data, other));
  }

  TQ.upNext = function (counterId, count) {
    var data = TQ.load();
    var c = data.counters.find(function (x) { return x.id === counterId; });
    return callOrder(data, c).slice(0, count);
  };

  /* ---------- Estimated wait ----------
     minutes = students ahead x 5.5 / open counters for that lane, rounded.
     If no counter of that lane is open, the other lane's counters help. */

  function countersFor(data, lane) {
    var own = data.counters.filter(function (c) { return c.open && c.lane === lane; }).length;
    if (own > 0) return own;
    return data.counters.filter(function (c) { return c.open; }).length;
  }

  // Minutes to wait with `ahead` students in front. null when every counter is closed.
  TQ.minutesFor = function (ahead, lane) {
    var data = TQ.load();
    var counters = countersFor(data, lane);
    if (counters === 0) return null;
    return Math.round(ahead * data.settings.avgService / counters);
  };

  // Estimated wait for a student who joins this lane now.
  TQ.estimateWait = function (lane) {
    return TQ.minutesFor(TQ.waitingList(lane).length, lane);
  };

  /* ---------- Queue actions ---------- */

  // Give a student a number. If they already have an active one, return that instead.
  // Returns { ticket, existing } or { error }.
  TQ.issueTicket = function (sn, level, lane) {
    if (!TQ.isValidStudentNo(sn)) return { error: 'Student number must look like 2024-00381.' };
    if (TQ.LEVELS.indexOf(level) < 0) return { error: 'Please choose a level.' };
    if (lane !== 'regular' && lane !== 'priority') return { error: 'Please choose a lane.' };
    return update(function (data) {
      var old = data.tickets.find(function (t) { return t.sn === sn && isActive(t); });
      if (old) return { ticket: old, existing: true };
      var letter = lane === 'priority' ? 'P' : 'R';
      var number = data.next[letter]++;
      var ticket = {
        no: letter + '-' + String(number).padStart(3, '0'),
        lane: lane, sn: sn, level: level,
        status: 'waiting',
        issued: TQ.DEMO_START + (Date.now() - data.clock.realStart),
        called: null, done: null, counter: null
      };
      data.tickets.push(ticket);
      return { ticket: ticket, existing: false };
    });
  };

  // Inside update(): give a counter its next student.
  // Its own lane first; if that lane is empty, help the other lane.
  function callNextInto(data, counter, now) {
    var next = callOrder(data, counter)[0];
    if (!next) { counter.current = null; return null; }
    next.status = 'serving';
    next.called = now;
    next.counter = counter.id;
    counter.current = next.no;
    return next;
  }

  // Inside update(): finish the counter's current student with a final status.
  function finishCurrent(data, counter, status, now) {
    if (!counter.current) return;
    var t = data.tickets.find(function (x) { return x.no === counter.current; });
    if (t) { t.status = status; t.done = now; }
    counter.current = null;
  }

  function counterById(data, id) {
    return data.counters.find(function (c) { return c.id === id; });
  }
  function nowIn(data) { return TQ.DEMO_START + (Date.now() - data.clock.realStart); }

  // Call the next student to an idle counter. Returns the ticket, or null.
  TQ.callNext = function (counterId) {
    return update(function (data) {
      var c = counterById(data, counterId);
      if (!c || !c.open || c.current) return null;
      return callNextInto(data, c, nowIn(data));
    });
  };

  // "Complete and call next": mark the current student served, then call the next.
  TQ.completeAndCallNext = function (counterId) {
    return update(function (data) {
      var c = counterById(data, counterId);
      if (!c || !c.open) return null;
      var now = nowIn(data);
      finishCurrent(data, c, 'served', now);
      return callNextInto(data, c, now);
    });
  };

  // "Mark as no-show": the student did not come, call the next one.
  TQ.markNoShow = function (counterId) {
    return update(function (data) {
      var c = counterById(data, counterId);
      if (!c || !c.open) return null;
      var now = nowIn(data);
      finishCurrent(data, c, 'no-show', now);
      return callNextInto(data, c, now);
    });
  };

  // "Recall number": show the same number again on the board.
  TQ.recall = function (counterId) {
    return update(function (data) {
      var c = counterById(data, counterId);
      if (!c || !c.current) return null;
      var t = data.tickets.find(function (x) { return x.no === c.current; });
      t.recalls = (t.recalls || 0) + 1;
      t.recalledAt = nowIn(data);
      return t;
    });
  };

  // A waiting student left the line.
  TQ.markLeft = function (no) {
    return update(function (data) {
      var t = data.tickets.find(function (x) { return x.no === no; });
      if (!t || t.status !== 'waiting') return null;
      t.status = 'left';
      t.done = nowIn(data);
      return t;
    });
  };

  // Open or close a counter. Closing sends its current student back to the front of the line.
  TQ.setCounterOpen = function (counterId, open) {
    return update(function (data) {
      var c = counterById(data, counterId);
      if (!c || c.open === open) return c;
      var now = nowIn(data);
      if (open) {
        c.open = true;
        c.openSince = now;
      } else {
        if (c.current) {
          var t = data.tickets.find(function (x) { return x.no === c.current; });
          t.status = 'waiting'; t.called = null; t.counter = null;
          c.current = null;
        }
        c.openMs += now - c.openSince;   // remember how long it was open
        c.open = false;
        c.openSince = null;
      }
      return c;
    });
  };

  /* ---------- Bookings (book.html, checked in at kiosk.html) ----------
     A student books a day and time to pay. One booking per student;
     booking again moves it. Each time slot takes 24 students.
     SAMPLE_TAKEN = places other (made-up) students already booked on Mon 7,
     so the page shows full and nearly full slots like the design.
     Today (Fri 4) is half as full; later days are a little emptier.
     Check-in at the kiosk is open from 15 minutes before to 30 minutes after
     the booked time. A checked-in student goes ahead of walk-ins in their lane. */
  TQ.TODAY = 'Fri 4';
  TQ.BOOKING_DAYS = ['Fri 4', 'Mon 7', 'Wed 9', 'Thu 10', 'Fri 11'];   // Tue 8 is a holiday
  TQ.BOOKING_TIMES = ['8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '1:00 PM', '2:00 PM', '3:00 PM', '3:30 PM'];
  var TIME_MINUTES = [480, 540, 600, 660, 780, 840, 900, 930];        // the same times, in minutes after midnight
  TQ.SLOT_SIZE = 24;
  TQ.CHECKIN_EARLY = 15;    // minutes before the booked time
  TQ.CHECKIN_LATE = 30;     // minutes after the booked time
  var SAMPLE_TAKEN = [18, 24, 24, 21, 10, 6, 3, 12];

  function activeBookings(data) {
    return (data.bookings || []).filter(function (b) { return b.status === 'booked'; });
  }

  // When a booked time starts, as a date: "Mon 7" + "1:00 PM" -> Dec 7, 2026, 1:00 PM
  TQ.slotStart = function (day, time) {
    var date = Number(day.split(' ')[1]);
    var minutes = TIME_MINUTES[TQ.BOOKING_TIMES.indexOf(time)];
    return new Date(2026, 11, date, 0, minutes).getTime();
  };

  // A time slot today can still be booked until its check-in window closes.
  TQ.slotPassed = function (day, time) {
    return TQ.slotStart(day, time) + TQ.CHECKIN_LATE * MINUTE <= TQ.now();
  };

  TQ.placesLeft = function (day, time) {
    var k = TQ.BOOKING_TIMES.indexOf(time);
    var sample = day === TQ.TODAY ? Math.round(SAMPLE_TAKEN[k] / 2)
      : Math.max(0, SAMPLE_TAKEN[k] - (TQ.BOOKING_DAYS.indexOf(day) - 1) * 3);
    var real = activeBookings(TQ.load()).filter(function (b) { return b.day === day && b.time === time; }).length;
    return Math.max(0, TQ.SLOT_SIZE - sample - real);
  };

  // Where a booking stands right now:
  // "early" / "open" / "late" for a booking today, or "other-day".
  TQ.checkInState = function (b) {
    if (b.day !== TQ.TODAY) return 'other-day';
    var start = TQ.slotStart(b.day, b.time), now = TQ.now();
    if (now < start - TQ.CHECKIN_EARLY * MINUTE) return 'early';
    if (now > start + TQ.CHECKIN_LATE * MINUTE) return 'late';
    return 'open';
  };

  // Check in at the kiosk: the student gets a number from their booking
  // and goes ahead of walk-ins. Returns { ticket } or { error }.
  TQ.checkIn = function (sn) {
    var b = TQ.findBooking(sn);
    if (!b) return { error: 'No booking found for this student number.' };
    if (TQ.checkInState(b) !== 'open') return { error: 'Check-in is open from 15 minutes before to 30 minutes after your booked time.' };
    if (TQ.findActive(sn)) return { ticket: TQ.findActive(sn) };
    return update(function (data) {
      var letter = b.lane === 'priority' ? 'P' : 'R';
      var ticket = {
        no: letter + '-' + String(data.next[letter]++).padStart(3, '0'),
        lane: b.lane, sn: sn, level: b.level,
        status: 'waiting', issued: nowIn(data), called: null, done: null, counter: null,
        booked: true, bookedTime: b.time
      };
      data.tickets.push(ticket);
      var mine = data.bookings.find(function (x) { return x.sn === sn && x.status === 'booked'; });
      mine.status = 'checked-in';
      mine.ticket = ticket.no;
      return { ticket: ticket };
    });
  };

  // The student's current booking, or null.
  TQ.findBooking = function (sn) {
    return activeBookings(TQ.load()).find(function (b) { return b.sn === sn; }) || null;
  };

  // Book a time. Returns { booking, moved } (moved = the old booking it replaced) or { error }.
  TQ.book = function (sn, level, lane, day, time) {
    if (!TQ.isValidStudentNo(sn)) return { error: 'Student number must look like 2024-00381.' };
    if (TQ.LEVELS.indexOf(level) < 0) return { error: 'Please choose your level.' };
    if (lane !== 'regular' && lane !== 'priority') return { error: 'Please choose a lane.' };
    if (TQ.BOOKING_DAYS.indexOf(day) < 0 || TQ.BOOKING_TIMES.indexOf(time) < 0) return { error: 'Please choose a day and time.' };
    var old = TQ.findBooking(sn);
    var sameSlot = old && old.day === day && old.time === time;
    if (day === TQ.TODAY && TQ.slotPassed(day, time)) return { error: 'That time has passed. Please pick a later one.' };
    if (!sameSlot && TQ.placesLeft(day, time) === 0) return { error: 'That time is full. Please pick another.' };
    return update(function (data) {
      data.bookings = data.bookings || [];
      var moved = null;
      data.bookings.forEach(function (b) {
        if (b.sn === sn && b.status === 'booked') { b.status = 'moved'; moved = b; }
      });
      var booking = { sn: sn, level: level, lane: lane, day: day, time: time, status: 'booked', made: nowIn(data) };
      data.bookings.push(booking);
      return { booking: booking, moved: moved };
    });
  };

  TQ.cancelBooking = function (sn) {
    return update(function (data) {
      var b = (data.bookings || []).find(function (x) { return x.sn === sn && x.status === 'booked'; });
      if (b) b.status = 'cancelled';
      return b || null;
    });
  };

  /* ---------- Simulation lab inputs ----------
     Saved so the Scenarios and Reports pages use the same numbers as the lab.
     The baseline matches the brief: 4 cashiers, 5.65 min service, 100% demand.
     Option sizes (spread 60, faster 15) are assumptions until the group measures them. */
  TQ.SIM_DEFAULTS = { cashiers: 4, service: 5.65, demand: 100, spread: 60, faster: 15 };

  TQ.simInputs = function () {
    return Object.assign({}, TQ.SIM_DEFAULTS, TQ.load().sim || {});
  };
  TQ.saveSimInputs = function (inputs) {
    return update(function (data) { data.sim = inputs; return inputs; });
  };

  TQ.saveSettings = function (settings) {
    return update(function (data) {
      Object.assign(data.settings, settings);
      return data.settings;
    });
  };

  /* ---------- Numbers for the dashboard ----------
     Everything is counted from the tickets; nothing is typed in by hand. */

  TQ.stats = function () {
    var data = TQ.load();
    var now = nowIn(data);
    var tickets = data.tickets;
    var by = function (status) { return tickets.filter(function (t) { return t.status === status; }); };

    var served = by('served');
    var waiting = by('waiting');
    var serving = by('serving');

    // Average wait = time called minus time issued, over students already served.
    var totalWait = served.reduce(function (sum, t) { return sum + (t.called - t.issued); }, 0);
    var avgWait = served.length ? totalWait / served.length / MINUTE : null;

    // Utilization = minutes spent serving / minutes the counter was open.
    var allBusy = 0, allOpen = 0;
    var counters = data.counters.map(function (c) {
      var busy = tickets
        .filter(function (t) { return t.counter === c.id && t.called; })
        .reduce(function (sum, t) { return sum + (Math.min(t.done || now, now) - t.called); }, 0);
      var openTime = c.openMs + (c.open ? now - c.openSince : 0);
      if (openTime > 0) { allBusy += busy; allOpen += openTime; }
      var mine = served.filter(function (t) { return t.counter === c.id; });
      var serviceTotal = mine.reduce(function (sum, t) { return sum + (t.done - t.called); }, 0);
      return {
        id: c.id, name: c.name, lane: c.lane, open: c.open, current: c.current,
        served: mine.length,
        noShows: tickets.filter(function (t) { return t.counter === c.id && t.status === 'no-show'; }).length,
        avgService: mine.length ? serviceTotal / mine.length / MINUTE : null,
        utilization: openTime > 0 ? Math.min(100, busy / openTime * 100) : null
      };
    });

    var levels = {};
    TQ.LEVELS.forEach(function (lv) {
      levels[lv] = waiting.filter(function (t) { return t.level === lv; }).length;
    });

    return {
      now: now,
      served: served.length,
      servedRegular: served.filter(function (t) { return t.lane === 'regular'; }).length,
      servedPriority: served.filter(function (t) { return t.lane === 'priority'; }).length,
      serving: serving.length,
      waiting: waiting.length,
      waitingRegular: waiting.filter(function (t) { return t.lane === 'regular'; }).length,
      waitingPriority: waiting.filter(function (t) { return t.lane === 'priority'; }).length,
      waitingByLevel: levels,
      noShows: by('no-show').length,
      left: by('left').length,
      avgWait: avgWait,
      utilization: allOpen > 0 ? allBusy / allOpen * 100 : null,
      counters: counters
    };
  };
})();
