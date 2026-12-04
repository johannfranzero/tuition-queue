# Tuition Queue Management System (class prototype)

Final project for Modeling and Simulation. A working prototype of a queue for tuition fee payment.
**Class project prototype. Not an official National Teachers College system.** No real student data, no real payments, no passwords.

## How to run it
It is plain HTML, CSS and JavaScript. No install or build step.

Online: open the site link and start from the demo launcher (`index.html`).

On your own computer:
1. Open PowerShell in this folder (`tuition-queue`).
2. Start a small local web server:
   ```powershell
   python -m http.server 8000
   ```
3. Open `http://localhost:8000/` in the browser.

A local server is used instead of double-clicking the files so the browser treats the pages the same way it does online.

## Pages
| Page | Who uses it | What it does |
|---|---|---|
| `index.html` | Presenter | Demo launcher: links to every screen. |
| `kiosk.html` | Students | Student number, level and lane, then the ticket with a QR code. |
| `phone.html` | Students (phone) | Sign in with a student number, then a home page: today's number, your booking, "Book a payment time" and "Find my queue number". |
| `find.html` | Students (phone) | Find your place with queue number and student number. |
| `track.html` | Students (phone) | Your place in line, live (`track.html?no=R-110`). The kiosk's QR code leads here. |
| `book.html` | Students (phone) | Book a day and time to pay. Booking again moves it; it can be cancelled. |
| `board.html` | Public display | Now serving board for the office TV. |
| `priority.html` | Public display | Priority lane screen for Counter 4. |
| `staff.html` | Staff | Sign-in with two demo role buttons, no password. |
| `cashier.html` | Cashier | Call and complete numbers. `cashier.html?counter=4` opens Counter 4. |
| `dashboard.html` | Administrator | Today's figures, all worked out from the tickets. The dashed forecast comes from the simulation. |
| `queue.html` | Administrator | Everyone being served or waiting, with filters and search. |
| `counters.html` | Administrator | Open and close counters. |
| `simulation.html` | Administrator | Simulation lab: sliders rerun 30 simulated days for each of the four options. |
| `scenarios.html` | Administrator | The four options side by side, with a recommendation from the results and the school target. |
| `reports.html` | Administrator | Arrival pattern, recorded vs simulated wait, scenarios tested. "Export report" prints it (Save as PDF). |
| `settings.html` | Administrator | Office hours, service times, targets, priority rules, and "Reset demo data". |

Student and board pages never link to staff pages.

## Bookings and check-in
- A student books a day and time (today, Fri 4, or next week). One booking per student; booking again moves it.
- At the kiosk, a booked student who arrives from 15 minutes before to 30 minutes after their time can **check in**. They get a number in their booked lane and go **ahead of walk-ins** (after other checked-in students). The board and queue list mark them "booked".
- Too early, too late or another day: the kiosk says so and offers a walk-in number.
- To demo it at 10:15: book **today, 10:00 AM** on `book.html`, then check in at the kiosk before 10:30 on the demo clock.

## Staff roles
`staff.html` has two demo buttons. **Cashier** sees only the cashier station; opening an administrator page sends them back to it. **Administrator** sees the full menu. The role lasts until "Sign out" or the tab is closed. There are no passwords: a real system would check each staff account.

## Code files
| File | Purpose |
|---|---|
| `css/style.css` | Colors, fonts and shared shapes (flap tiles, ticket stubs, menu, cards, buttons, phone layout). |
| `js/store.js` | The data store: loading, saving, the demo clock, queue actions, bookings and dashboard numbers. |
| `js/seed.js` | The sample morning used on first visit and by "Reset demo data". |
| `js/nav.js` | Draws the left menu on staff pages. |
| `js/ui.js` | Small helpers: flap tiles, wait text, time parsing, QR code. |
| `js/sim.js` | The discrete-event simulation (30 runs per scenario). Arrival counts are assumptions. |
| `js/options.js` | The four options (current setup, appointments, extra cashier, better registration). |
| `js/qrcode.js` | QR code library: qrcode-generator 2.0.4 by Kazuhiko Arase, MIT licence (notice kept in the file). |

## How the data works
All data is one object saved in the browser's **localStorage**. Every page reads and writes it through `js/store.js`. When one tab changes it, the browser's `storage` event tells the other tabs, so the kiosk, board, cashier and dashboard stay in step.

The demo clock starts at 10:15 AM, Friday, December 4, 2026, and keeps running at normal speed.

## Known limit
Because there is no server, the data lives in **one browser on one computer**. Tabs and windows of the same browser stay in step. A phone or a second computer has its own separate data. For the class demo, run every screen on one laptop, with a narrow window standing in for the phone.

The phone sign-in only asks for a student number, so anyone who knows a student number could see that student's number and booking. A real system would need a proper login.

The kiosk's QR code holds the web address of the tracking page. A phone that scans it opens the page, but it has its own separate data, so it cannot see the queue on the demo laptop. For the demo, click the QR code or open `track.html` in a narrow window.

## Sample data assumptions
- Cashiers are busy 95% of the time, the case study figure.
- Waits follow the simulation's current setup: about 5 minutes for a student arriving at 8:00, 44 at 9:00, 68 at 9:30. So the Reports validation table compares like with like.
- Because only the morning has passed at 10:15, the average wait so far is about 20 minutes. The case study's 45 minutes is a full-day average, which the simulation also gives.
- Booking slots take 24 students each. Some places are already taken by made-up sample bookings, so the page shows full and nearly full times.
- Arrival counts and the effect of each option (appointments, faster registration, extra cashier) are assumptions until the group replaces them with observed data.
- All student numbers are made up.
