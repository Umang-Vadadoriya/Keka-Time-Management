// Attendance-log helpers used by the Alt+T / Alt+R shortcuts and half-day detection.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadScript } = require('./load-script.js');

const { api } = loadScript();

test('todayRowLabel: matches the log row date format ("Thu, 12 Nov")', () => {
    assert.equal(api.todayRowLabel(new Date(2026, 10, 12)), 'Thu, 12 Nov');
    assert.equal(api.todayRowLabel(new Date(2026, 10, 3)), 'Tue, 03 Nov'); // zero-padded day
    assert.equal(api.todayRowLabel(new Date(2027, 0, 1)), 'Fri, 01 Jan');
});

// Just enough of an element for rowTextWithoutMenus: own text + child nodes, some of them menus.
function fakeRow(parts) {
    const make = (list) => ({
        list,
        get textContent() { return this.list.map((p) => p.text).join(''); },
        querySelector(sel) { return sel === '.dropdown-menu' ? (this.list.find((p) => p.menu) || null) : null; },
        querySelectorAll(sel) {
            if (sel !== '.dropdown-menu') return [];
            return this.list.filter((p) => p.menu).map((p) => ({ remove: () => { this.list = this.list.filter((q) => q !== p); } }));
        },
        cloneNode() { return make(this.list.slice()); },
    });
    return make(parts);
}

test('rowTextWithoutMenus: an opened holiday menu ("Request Leave") is not leave', () => {
    const row = fakeRow([{ text: 'Holiday' }, { text: 'Tue, 10 Nov' }, { text: 'HLDY' }, { text: 'RegularizeRequest Leave', menu: true }]);
    const text = api.rowTextWithoutMenus(row);
    assert.equal(/leave/i.test(text), false, text);
    assert.match(text, /10 Nov/);
});

test('rowTextWithoutMenus: a real leave row still reads as leave', () => {
    const row = fakeRow([{ text: 'Casual Leave' }, { text: 'Wed, 04 Nov' }, { text: 'Leave' }]);
    assert.equal(api.rowTextWithoutMenus(row), 'Casual LeaveWed, 04 NovLeave');
});

test('rowTextWithoutMenus: leave text outside the menu survives removing the menu', () => {
    const row = fakeRow([{ text: 'Casual Leave' }, { text: 'Wed, 04 Nov' }, { text: 'RegularizeRequest Leave', menu: true }]);
    assert.equal(api.rowTextWithoutMenus(row), 'Casual LeaveWed, 04 Nov');
});

test('rowHasDate: matches the row date, not a number elsewhere in the row', () => {
    // Real 9 Dec leave row: its "0h 18m" break used to make it match 18 Dec.
    const leaveRow = 'Wed, 09 DecLeave4h 21m 0h 18m4h 39m ';
    assert.equal(api.rowHasDate(leaveRow, '18', 'Dec'), false);
    assert.equal(api.rowHasDate(leaveRow, '9', 'Dec'), true);
    assert.equal(api.rowHasDate(leaveRow, '09', 'December'), true);
    assert.equal(api.rowHasDate('Fri, 11 Dec', '1', 'Dec'), false);
    assert.equal(api.rowHasDate('Mon, 21 Dec', '1', 'Dec'), false);
    assert.equal(api.rowHasDate('Tue, 01 Dec', '1', 'Dec'), true);
    assert.equal(api.rowHasDate('Fri, 18 Nov', '18', 'Dec'), false);
});
