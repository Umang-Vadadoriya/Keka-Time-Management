// Keka DOM snapshot — paste into DevTools console on https://<tenant>.keka.com/#/me/attendance/logs
//
// Prints (and copies to clipboard, if DevTools `copy()` is available) a structural outline of the
// parts of Keka's page our scripts depend on, so a later run can be diffed against the saved
// snapshots in this folder to see what Keka changed.
//
// Usage:
//   1. Open the attendance logs page. Close any open modal. Don't run the main userscript
//      (it adds its own UI into the modal) — or ignore the extra nodes it adds.
//   2. Paste this file. It snapshots the logs rows, then opens today's Regularize modal,
//      snapshots it, and closes it again (nothing is submitted).
//   3. Save the two sections into logs-rows.txt / regularize-modal.txt and `git diff`.
//
// Output format, one node per line, indented by depth:
//   tag.class1.class2 [attr, attr="value"] "leaf text"
// Angular noise (_ngcontent-*, _nghost-*, ng-reflect-*, comments, .ng-star-inserted) is dropped.
// Clock times are replaced with HH:MM so personal punch data doesn't end up in the repo.

(async function () {
    'use strict';

    // Attributes whose *values* matter to our selectors; others are listed by name only.
    const KEEP_VALUES = new Set(['formarrayname', 'formcontrolname', 'formgroupname', 'label', 'type', 'name',
        'role', 'aria-haspopup', 'placement', 'container']);
    const SKIP_ATTR = (n) => n === 'class' || n === 'style' || n.startsWith('_ng') || n.startsWith('ng-reflect')
        || n === 'id' || n === 'href' || n === 'src' || n === 'value' || n.startsWith('aria-describedby');

    const redact = (s) => s
        .replace(/\b\d{1,2}:\d{2}(:\d{2})?(\s?[ap]m)?\b/gi, 'HH:MM')
        .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '<email>');

    function outline(el, depth = 0, out = []) {
        if (el.nodeType !== 1) return out;
        const tag = el.tagName.toLowerCase();
        if (tag === 'svg' || tag === 'script' || tag === 'style') {
            out.push('  '.repeat(depth) + tag);
            return out;
        }
        const cls = [...el.classList].filter((c) => c !== 'ng-star-inserted').map((c) => '.' + c).join('');
        const attrs = [...el.attributes].filter((a) => !SKIP_ATTR(a.name))
            .map((a) => (KEEP_VALUES.has(a.name) && a.value ? `${a.name}="${a.value}"` : a.name));
        const kids = [...el.children];
        // Own text nodes only (children print their own), so mixed content like "0h 1m <span>+</span>" keeps both parts.
        const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ')
            .trim().replace(/\s+/g, ' ');
        out.push('  '.repeat(depth) + tag + cls + (attrs.length ? ` [${attrs.join(', ')}]` : '')
            + (text ? ` "${redact(text).slice(0, 80)}"` : ''));
        // Collapse runs of identical sibling subtrees (e.g. the ruler's time ticks) into one "(xN)".
        let prev = null;
        let count = 0;
        const flush = () => {
            if (!prev) return;
            if (count > 1) prev[0] += ` (x${count})`;
            out.push(...prev);
        };
        for (const k of kids) {
            const sub = outline(k, depth + 1, []);
            if (prev && sub.join('\n') === prev.join('\n')) { count++; continue; }
            flush();
            prev = sub;
            count = 1;
        }
        flush();
        return out;
    }

    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const dateOf = (row) => (row.querySelector('.w-250 span') || {}).textContent;
    const sections = [];

    // --- Logs rows: one of each kind, with the row dropdown open so its menu is captured ---
    const allRows = [...document.querySelectorAll('.on-hover')].filter((r) => r.querySelector(':scope > .w-250'));
    const workRow = document.querySelector('.attendance-logs-row');
    const holidayRow = allRows.find((r) => /holiday/i.test(r.textContent) && !r.closest('.attendance-logs-row'));
    const weeklyOffRow = allRows.find((r) => /weekly-?off/i.test(r.textContent) && !r.closest('.attendance-logs-row'));
    // Main script's half-day detection reads these. Match on the badge, not row text: an opened
    // holiday/weekly-off menu leaves "Request Leave" in the row's text.
    const leaveRow = allRows.find((r) => /^leave$/i.test(((r.querySelector('.badge') || {}).textContent || '').trim()));

    const rowsOut = [];
    for (const [kind, row] of [['working day', workRow], ['holiday', holidayRow], ['weekly off', weeklyOffRow],
        ['leave', leaveRow]]) {
        if (!row) { rowsOut.push(`## ${kind}: NOT FOUND`, ''); continue; }
        const toggle = row.querySelector('[dropdowntoggle]');
        if (toggle && toggle.getAttribute('aria-expanded') !== 'true') { toggle.click(); await sleep(600); }
        const root = row.closest('.attendance-logs-row') || row;
        rowsOut.push(`## ${kind} (${dateOf(row)}), ${toggle ? 'dropdown open' : 'no dropdown'}`, ...outline(root), '');
        document.body.click();
        await sleep(300);
    }
    sections.push('# logs-rows', ...rowsOut);

    // --- Regularize modal for the working-day row ---
    if (workRow) {
        workRow.querySelector('[dropdowntoggle]').click();
        await sleep(600);
        const link = [...workRow.querySelectorAll('.dropdown-menu a')].find((a) => /regularize/i.test(a.textContent));
        if (link) {
            link.click();
            await sleep(2000);
            const modal = document.querySelector('.modal.show') || document.querySelector('.modal-dialog');
            sections.push('', '# regularize-modal', `## opened from ${dateOf(workRow)}`,
                ...(modal ? outline(modal) : ['MODAL NOT FOUND']));
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            const close = modal && modal.querySelector('.modal-header button, button.close, [aria-label="Close"]');
            if (close) close.click();
        } else {
            sections.push('', '# regularize-modal', 'REGULARIZE LINK NOT FOUND');
        }
    }

    const text = sections.join('\n');
    if (typeof copy === 'function') copy(text);
    console.log(text);
    return text;
})();
