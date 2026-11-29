// Trash and recycling pickup days, used by the Territories screen to flag a street on its pickup day.
//
// This list is EMPTY on purpose. Pickup schedules are not in any free service, and they must not be guessed.
// Each row has to come from the town's own published schedule. Rows can be added here by hand, or entered in the app
// by a manager (Territories → Pickup days → Add pickup data); rows entered in the app are saved in that browser only.
// A street is flagged only when a row covers it.
//
// One row:
//   {
//     town: 'Wethersfield',            // the town, spelled as in data/ct-towns.js
//     street: 'all',                   // a street name, or 'all' when the whole town shares one day
//     weekday: 'Thursday',             // the usual trash and recycling day
//     holiday: 'Thanksgiving week: one day later',     // the holiday rule, in the town's words
//     shifts: [{ from: '2026-11-26', to: '2026-11-27' }],   // each pickup a holiday moves: the usual date, and the date it moves to
//     source: 'Who publishes the schedule',
//     sourceUrl: 'https://…',          // where the schedule can be read
//     lastChecked: '2026-11-12',       // the date someone last compared this row with the source
//   }
window.PICKUP_DAYS = [];
