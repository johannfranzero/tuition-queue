/* =========================================================
   Tuition Queue: the four options the group compares.
   Uses simulate() from sim.js. Each option changes ONE thing
   from the current setup, so the effect of that one change shows.
   ========================================================= */

TQ.OPTIONS = [
  { key: 'base',  name: 'Current setup',         short: 'Baseline',                  what: function (i) { return (i.cashiers - 1) + ' regular and 1 priority cashier'; } },
  { key: 'appt',  name: 'Appointment slots',     short: 'A. Appointment schedule',   what: function (i) { return 'Peak demand smoothed by ' + i.spread + '%'; } },
  { key: 'extra', name: 'Extra cashier at peak', short: 'B. Extra cashier at peak',  what: function () { return 'Counter 5 open 9:00 to 11:30'; } },
  { key: 'reg',   name: 'Better registration',   short: 'C. Better registration',    what: function (i) { return 'Service time ' + i.faster + '% shorter'; } }
];

// Run all four options with these inputs. Returns the simulate() result for each, in TQ.OPTIONS order.
TQ.runOptions = function (i) {
  var base = { cashiers: i.cashiers, service: i.service, demand: i.demand, spread: 0, faster: 0, extra: false };
  return [
    simulate(base),
    simulate(Object.assign({}, base, { spread: i.spread })),
    simulate(Object.assign({}, base, { extra: true })),
    simulate(Object.assign({}, base, { faster: i.faster }))
  ];
};

// Half-hour labels for the 16 simulated slots: 8:00 ... 3:30
TQ.SLOT_LABELS = ['8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00', '11:30',
                  '12:00', '12:30', '1:00', '1:30', '2:00', '2:30', '3:00', '3:30'];
