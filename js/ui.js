/* =========================================================
   Tuition Queue: small drawing helpers shared by the pages.
   ========================================================= */

// "R-082" -> five flap tiles: R, -, 0, 8, 2 (the dash tile is narrower).
TQ.flapsHtml = function (no) {
  return no.split('').map(function (ch) {
    return '<span class="flap' + (ch === '-' ? ' narrow' : '') + '">' + ch + '</span>';
  }).join('');
};

// Put a queue number into a box as flap tiles, but only when it changed
// or was recalled. Redrawing restarts the flip animation, so the board
// flips exactly when a new number is called, not every few seconds.
TQ.showFlaps = function (box, ticket, emptyHtml) {
  var key = ticket ? ticket.no + '/' + (ticket.recalls || 0) : 'none';
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = ticket ? TQ.flapsHtml(ticket.no) : (emptyHtml || '');
};

// "About 51 min", or a fallback when every counter is closed.
TQ.waitText = function (minutes) {
  if (minutes === null) return 'Counters closed';
  return 'About ' + minutes + ' min';
};

// "9:30 AM" -> minutes after midnight (570). Returns null if it can't be read.
TQ.parseClock = function (text) {
  var m = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(text || '');
  if (!m) return null;
  var h = Number(m[1]), min = Number(m[2]);
  if (h < 1 || h > 12 || min > 59) return null;
  h = h % 12;                        // 12 AM is 0, 12 PM becomes 12 below
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + min;
};

// The full web address of a ticket's tracking page, for example
// https://.../track.html?no=R-110 (worked out from where this page is served).
TQ.trackUrl = function (no) {
  return new URL('track.html?no=' + encodeURIComponent(no), location.href).href;
};

// A QR code picture (SVG) for some text. Needs js/qrcode.js on the page.
// qrcode(0, 'M'): size 0 = pick the smallest that fits, 'M' = medium error correction.
TQ.qrSvg = function (text) {
  var qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true, title: 'QR code for ' + text });
};

// Read a number from the address bar, for example cashier.html?counter=4
TQ.param = function (name) {
  return new URLSearchParams(location.search).get(name);
};
