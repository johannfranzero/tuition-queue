/* =========================================================
   Tuition Queue: the left-hand menu on every staff page.

   A staff page has an empty <nav id="staff-nav"></nav> and calls
       TQ.drawStaffNav('dashboard');
   This writes the menu into it and highlights the current page.
   The list of links is kept here only, so it is changed in one place.
   ========================================================= */

TQ.STAFF_LINKS = [
  { id: 'dashboard',  href: 'dashboard.html',  label: 'Dashboard' },
  { id: 'queue',      href: 'queue.html',      label: 'Queue list' },
  { id: 'counters',   href: 'counters.html',   label: 'Counters' },
  { id: 'cashier',    href: 'cashier.html',    label: 'Cashier station' },
  { id: 'scenarios',  href: 'scenarios.html',  label: 'Scenarios' },
  { id: 'simulation', href: 'simulation.html', label: 'Simulation' },
  { id: 'reports',    href: 'reports.html',    label: 'Reports' },
  { id: 'settings',   href: 'settings.html',   label: 'Settings' }
];

// The role picked on staff.html is kept for this browser tab (sessionStorage).
// "cashier" sees only the cashier station; anything else gets the full administrator menu.
TQ.staffRole = function () {
  return sessionStorage.getItem('tq.role') || 'admin';
};

TQ.drawStaffNav = function (currentId) {
  var cashierOnly = TQ.staffRole() === 'cashier';

  // A cashier who opens an administrator page is sent back to the station.
  if (cashierOnly && currentId !== 'cashier') {
    location.replace('cashier.html');
    return;
  }

  var nav = document.getElementById('staff-nav');
  nav.className = 'side-nav';
  nav.setAttribute('aria-label', 'Main');

  var html = '<div class="brand">Tuition Queue<small>' + (cashierOnly ? 'Cashier' : 'National Teachers College') + '</small></div>';
  TQ.STAFF_LINKS.forEach(function (link) {
    if (cashierOnly && link.id !== 'cashier') return;
    var current = link.id === currentId ? ' aria-current="page"' : '';
    html += '<a href="' + link.href + '"' + current + '>' + link.label + '</a>';
  });
  if (!cashierOnly) html += '<a href="board.html" class="board-link">Open public board</a>';
  html += '<a href="staff.html" class="signout">Sign out</a>';
  html += '<div class="disclaimer">Class project prototype. Not an official National Teachers College system.</div>';

  nav.innerHTML = html;
};
