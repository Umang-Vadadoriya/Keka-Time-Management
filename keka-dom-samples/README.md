# Keka DOM samples

Structural snapshots of the Keka pages our scripts click into or read from, so that when Keka ships a UI
change we can see exactly what moved instead of guessing. Companion to `../keka-api-samples/` (API shapes).

| File | What |
|---|---|
| `capture-dom.js` | Console snippet that produces the snapshots. Run on `#/me/attendance/logs`. |
| `logs-rows.txt` | One working-day, holiday, weekly-off and leave row from the attendance log, dropdowns open where the row has one. |
| `regularize-modal.txt` | The "Request Attendance Regularization" modal, opened from today's row. |

Format is an outline, not raw HTML: `tag.classes [attrs] "own text"`, indented by depth. Angular noise
(`_ngcontent-*`, `ng-reflect-*`, comments, `.ng-star-inserted`) is dropped, identical sibling subtrees are
collapsed to `(xN)`, and clock times are redacted to `HH:MM`.

## Checking for drift

1. Open the attendance logs page, close any modal, and disable the main userscript (it injects its own UI
   into the modal).
2. Paste `capture-dom.js` into the DevTools console. It opens and closes row dropdowns and the Regularize
   modal (nothing is submitted), prints the outline and copies it to the clipboard.
3. Paste the two sections over `logs-rows.txt` / `regularize-modal.txt` (keep the `# captured` line, update
   its date) and `git diff`.

Expect some noise: the working-day row reflects today's punches (status icon, `MISSING` cells, number of
log rows), and the holiday/weekly-off rows are whichever ones fall in the last 30 days.

## Selectors that depend on this DOM

`keka-time-helper.user.js`, attendance shortcuts (`initAttendanceShortcuts`: Alt+T / Alt+R / Esc, hint icon):

| Selector | Where in the snapshot |
|---|---|
| `.attendance-logs-row` | working-day row root |
| `.on-hover` with `:scope > .w-250` | holiday / weekly-off row root |
| `.w-250 span` + text like `Thu, 12 Nov` | row date |
| `[dropdowntoggle]` | row toggle (working day: the whole row; holiday: the `...` icon) |
| `.dropdown-menu a` with text `Regularize` | menu link that opens the modal |
| `.modal-body form div[formarrayname="logs"]` | "modal is open" check |
| `.modal-content .modal-footer button` with text `Cancel` | Esc clicks it, because Keka's own Esc close skips the log reload |
| `[role="group"][aria-label="months"]` → closest `.d-flex.justify-content-between` → `h5` | "Last 30 Days" / month heading that gets the shortcut-hint icon (not in the snapshots, which cover rows and the modal only) |
| `.tooltip.bs-tooltip-bottom > .tooltip-arrow.arrow + .tooltip-inner` | Keka's Bootstrap tooltip CSS, reused for the hint tooltip |

`keka-time-helper.user.js` (main script):

| Selector | Where in the snapshot |
|---|---|
| `.on-hover`, `[class*="border-bottom"]` + row text containing the day, month and `Leave` | half-day detection (`detectHalfDayMode`), matches the leave row. Text inside `.dropdown-menu` is ignored (`rowTextWithoutMenus`), because an opened holiday/weekly-off `...` menu leaves "Request Leave" in the row. `.attendance-log-row` in that list matches nothing (the real class is `attendance-logs-row`). |
| `.modal-body form div[formarrayname="logs"]` | Biometric Logs list (primary hook) |
| `.modal-body form div[formarrayname="premises"]` | outer adjustment container (fallback) |
| `.modal-body kk-text-styles[label="Selected date"]` | date shown at the top of the modal |
| `.modal-dialog.right-modal.right-modal-450` | modal width override |
| `.d-flex.align-items-center .w-120.mr-20 .text-small` | punch-in time cell |
| `.d-flex.align-items-center .w-120:not(.mr-20) .text-small` | punch-out time cell |
| `.modal-body .form-group` | note field group (legacy date fallback) |
