const test = require("node:test");
const assert = require("node:assert/strict");
const a = require("../availability.js");

const TODAY = "2026-12-18";

test("December 2026 starts on a Tuesday in a Monday-first grid", () => {
  const cells = a.monthGrid(2026, 12);
  assert.equal(cells.length % 7, 0);
  assert.equal(cells[0].inMonth, false);
  assert.equal(cells[1].iso, "2026-12-01");
  assert.equal(cells[1].inMonth, true);
  assert.deepEqual(a.WEEKDAYS, ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
});

test("a range is bookable only when every day is open and not already booked", () => {
  const open = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"];
  const ok = a.rangeIsBookable("2026-12-22", "2026-12-20", open, [], TODAY);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.days, ["2026-12-20", "2026-12-21", "2026-12-22"]);

  const closed = a.rangeIsBookable("2026-12-20", "2026-12-24", open, [], TODAY);
  assert.equal(closed.ok, false);
  assert.match(closed.reason, /not opened/);

  const booked = a.rangeIsBookable("2026-12-20", "2026-12-22", open, [{ start: "2026-12-22", end: "2026-12-22" }], TODAY);
  assert.equal(booked.ok, false);
  assert.match(booked.reason, /already booked/);

  const past = a.rangeIsBookable("2026-12-17", "2026-12-20", ["2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"], [], TODAY);
  assert.equal(past.ok, false);
  assert.match(past.reason, /Past/);
});

test("marking and clearing a range changes only those days", () => {
  const added = a.applyRange(["2026-12-18"], "2026-12-20", "2026-12-22", "add");
  assert.deepEqual(added, ["2026-12-18", "2026-12-20", "2026-12-21", "2026-12-22"]);
  const removed = a.applyRange(added, "2026-12-21", "2026-12-18", "remove");
  assert.deepEqual(removed, ["2026-12-22"]);
});

test("open days ignore the past and a phone number is rejected", () => {
  assert.deepEqual(a.openDays(["2026-12-01", "2026-12-18", "2026-12-19"], TODAY), ["2026-12-18", "2026-12-19"]);
  assert.equal(a.containsPhone("Join us, call 07700 900123"), true);
  assert.equal(a.containsPhone("Two weeks in La Ciotat"), false);
  assert.equal(a.containsPhone("Relief from 2027"), false);
});

test("selected days are highlighted across the tapped range", () => {
  assert.equal(
    a.dayState("2026-12-21", {
      today: TODAY,
      available: ["2026-12-21"],
      blocked: [],
      anchor: "2026-12-20",
      focus: "2026-12-22",
    }),
    "selected"
  );
  assert.equal(
    a.dayState("2026-12-23", {
      today: TODAY,
      available: ["2026-12-23"],
      blocked: [{ start_date: "2026-12-23", end_date: "2026-12-24" }],
      anchor: null,
    }),
    "booked"
  );
  assert.equal(
    a.dayState("2026-12-25", { today: TODAY, available: [], blocked: [], anchor: null }),
    "closed"
  );
});
