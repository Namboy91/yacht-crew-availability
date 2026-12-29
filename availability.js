/* Day-level availability and booking ranges. No network.
   Loaded as window.YCA_AVAILABILITY and required by node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YCA_AVAILABILITY = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const MAX_RANGE_DAYS = 366;

  function todayISO(now) {
    const d = now instanceof Date ? now : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function parseISO(value) {
    const match = String(value ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const iso = `${match[1]}-${match[2]}-${match[3]}`;
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
      return null;
    }
    return iso;
  }

  function addDays(iso, n) {
    const parsed = parseISO(iso);
    if (!parsed) return null;
    const [year, month, day] = parsed.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + n));
    return next.toISOString().slice(0, 10);
  }

  function eachDay(start, end) {
    const from = parseISO(start);
    const to = parseISO(end);
    if (!from || !to || from > to) return [];
    const days = [];
    let cursor = from;
    while (cursor <= to) {
      days.push(cursor);
      if (days.length > MAX_RANGE_DAYS) return [];
      cursor = addDays(cursor, 1);
    }
    return days;
  }

  function normalizeRange(start, end) {
    const a = parseISO(start);
    const b = parseISO(end);
    if (!a || !b) return null;
    return a <= b ? { start: a, end: b } : { start: b, end: a };
  }

  function monthGrid(year, month) {
    const y = Number(year);
    const m = Number(month);
    if (!y || m < 1 || m > 12) return [];
    const first = new Date(Date.UTC(y, m - 1, 1));
    const pad = (first.getUTCDay() + 6) % 7;
    const cells = [];
    for (let i = 0; i < pad; i += 1) {
      const date = new Date(Date.UTC(y, m - 1, 1 - (pad - i)));
      cells.push({ iso: date.toISOString().slice(0, 10), inMonth: false });
    }
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    for (let day = 1; day <= count; day += 1) {
      cells.push({
        iso: `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        inMonth: true,
      });
    }
    while (cells.length % 7) {
      cells.push({ iso: addDays(cells[cells.length - 1].iso, 1), inMonth: false });
    }
    return cells;
  }

  function monthLabel(year, month) {
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
    return date.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  }

  function shiftMonth(year, month, delta) {
    const date = new Date(Date.UTC(Number(year), Number(month) - 1 + delta, 1));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
  }

  function toSet(days) {
    const set = new Set();
    (Array.isArray(days) ? days : []).forEach((day) => {
      const iso = parseISO(day);
      if (iso) set.add(iso);
    });
    return set;
  }

  function blockedSet(ranges) {
    const set = new Set();
    (Array.isArray(ranges) ? ranges : []).forEach((range) => {
      if (!range) return;
      eachDay(range.start || range.start_date, range.end || range.end_date).forEach((day) => set.add(day));
    });
    return set;
  }

  function openDays(days, today) {
    const start = parseISO(today) || todayISO(new Date());
    return [...toSet(days)].filter((day) => day >= start).sort();
  }

  function applyRange(days, start, end, mode) {
    const range = normalizeRange(start, end);
    if (!range) return [...toSet(days)].sort();
    const next = toSet(days);
    eachDay(range.start, range.end).forEach((day) => {
      if (mode === "remove") next.delete(day);
      else next.add(day);
    });
    return [...next].sort();
  }

  function rangeIsBookable(start, end, availableDays, blockedRanges, today) {
    const range = normalizeRange(start, end);
    if (!range) return { ok: false, reason: "Choose a start and an end.", days: [] };
    const days = eachDay(range.start, range.end);
    if (!days.length) return { ok: false, reason: "That range is too long to book in one request.", days: [] };
    const startDay = parseISO(today) || todayISO(new Date());
    if (days.some((day) => day < startDay)) {
      return { ok: false, reason: "Past days cannot be booked.", days };
    }
    const open = toSet(availableDays);
    if (days.some((day) => !open.has(day))) {
      return { ok: false, reason: "That range includes a day this crew member has not opened.", days };
    }
    const taken = blockedSet(blockedRanges);
    if (days.some((day) => taken.has(day))) {
      return { ok: false, reason: "That range includes a day that is already booked.", days };
    }
    return { ok: true, reason: "", days };
  }

  function dayState(iso, model) {
    const day = parseISO(iso);
    if (!day) return "empty";
    const today = parseISO(model.today) || todayISO(new Date());
    const selected = normalizeRange(model.anchor, model.focus || model.anchor);
    if (selected && day >= selected.start && day <= selected.end && model.anchor) return "selected";
    if (blockedSet(model.blocked).has(day)) return "booked";
    if (day < today) return "past";
    if (toSet(model.available).has(day)) return "available";
    return "closed";
  }

  function containsPhone(value) {
    return (String(value ?? "").match(/\d/g) || []).length >= 8;
  }

  function sameDays(a, b) {
    const left = [...toSet(a)].sort().join(",");
    const right = [...toSet(b)].sort().join(",");
    return left === right;
  }

  return {
    WEEKDAYS,
    MAX_RANGE_DAYS,
    todayISO,
    parseISO,
    addDays,
    eachDay,
    normalizeRange,
    monthGrid,
    monthLabel,
    shiftMonth,
    openDays,
    applyRange,
    blockedSet,
    rangeIsBookable,
    dayState,
    containsPhone,
    sameDays,
  };
});
