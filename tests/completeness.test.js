const test = require("node:test");
const assert = require("node:assert/strict");
const c = require("../completeness.js");

const TODAY = "2026-12-18";

function addDays(iso, n) {
  const t = Date.parse(iso + "T00:00:00Z") + n * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

function byId(report, id) {
  return report.items.find((item) => item.id === id);
}

test("empty crew profile leads with availability", () => {
  const report = c.assessCrew({}, { today: TODAY });
  assert.equal(report.items[0].id, "availability");
  assert.equal(report.items[0].status, "missing");
  assert.equal(report.items[0].weight, 3);
  assert.equal(report.percent, 0);
  assert.equal(report.complete, false);
  assert.equal(byId(report, "photo"), undefined);
});

test("past days count as missing availability", () => {
  const report = c.assessCrew({}, { today: TODAY, availableDays: ["2026-11-01", "2026-12-17"] });
  const availability = byId(report, "availability");
  assert.equal(availability.status, "stale");
  assert.match(availability.detail, /2026-12-17/);
  assert.equal(c.leadGap(report).id, "availability");
});

test("a day that is today is still open, and old windows do not count", () => {
  const open = c.assessCrew({}, { today: TODAY, availableDays: [TODAY] });
  assert.equal(byId(open, "availability").status, "ok");

  const windowsOnly = c.assessCrew(
    { availability_windows: [{ start: "2026-01-01", end: null, kind: "rotation" }] },
    { today: TODAY }
  );
  assert.equal(byId(windowsOnly, "availability").status, "missing");
  assert.match(byId(windowsOnly, "availability").detail, /pick days/i);
});

test("certificate dates written as 10 Feb 2031 are read, and non-dates are not flagged", () => {
  const report = c.assessCrew(
    {
      certificates: [
        { name: "CoC", expires: "30 May 2028", status: "Valid" },
        { name: "STCW", expires: "—", status: "No expiry stated" },
        { name: "Medical", expires: "5-year cycle", status: "Current" },
      ],
    },
    { today: TODAY }
  );
  assert.equal(byId(report, "certificates").status, "ok");
  assert.equal(byId(report, "certificate-expiry"), undefined);
});

test("flags expired certificates and ones inside 90 days", () => {
  const soon = addDays(TODAY, 90);
  const later = addDays(TODAY, 91);
  const expiring = c.assessCrew(
    { certificates: [{ name: "ENG1", expires: "10 Feb 2027" }, { name: "Later", expires: later }] },
    { today: TODAY }
  );
  assert.equal(byId(expiring, "certificate-expiry").status, "expiring");
  assert.match(byId(expiring, "certificate-expiry").detail, /ENG1/);
  assert.doesNotMatch(byId(expiring, "certificate-expiry").detail, /Later/);

  const onTheDay = c.assessCrew(
    { certificates: [{ name: "ENG1", expires: soon }] },
    { today: TODAY }
  );
  assert.equal(byId(onTheDay, "certificate-expiry").status, "expiring");

  const expired = c.assessCrew(
    { certificates: [{ name: "Old ticket", expires: "1 Jan 2020" }, { name: "CoC", expires: "30 May 2028" }] },
    { today: TODAY }
  );
  assert.equal(byId(expired, "certificate-expiry").status, "expired");
  assert.match(byId(expired, "certificate-expiry").detail, /Old ticket expired/);
});

test("home base uses areas, or a home_base column when one exists", () => {
  const areas = c.assessCrew({ areas: ["Mediterranean", ""] }, { today: TODAY });
  assert.equal(byId(areas, "location").status, "ok");
  assert.match(byId(areas, "location").detail, /Mediterranean/);

  const empty = c.assessCrew({ areas: [] }, { today: TODAY });
  assert.equal(byId(empty, "location").status, "missing");

  const column = c.assessCrew({ areas: [], home_base: "Antibes" }, { today: TODAY });
  assert.equal(byId(column, "location").status, "ok");
  assert.equal(byId(column, "location").detail, "Antibes");
});

test("photo is listed only when the profile object has a photo column", () => {
  const without = c.assessCrew({ full_name: "A" }, { today: TODAY });
  assert.equal(byId(without, "photo"), undefined);

  const emptyPhoto = c.assessCrew({ photo_url: null }, { today: TODAY });
  assert.equal(byId(emptyPhoto, "photo").status, "missing");

  const withPhoto = c.assessCrew({ photo_url: "https://example.com/a.jpg" }, { today: TODAY });
  assert.equal(byId(withPhoto, "photo").status, "ok");
});

test("referees need an email and the detail never repeats a phone number", () => {
  const weak = c.assessCrew(
    { referees: [{ name: "Alex", phone: "+447700900123" }] },
    { today: TODAY }
  );
  assert.equal(byId(weak, "referees").status, "weak");
  assert.doesNotMatch(byId(weak, "referees").detail, /4477/);

  const ok = c.assessCrew(
    { referees: [{ name: "Alex", role: "Captain", email: "alex@example.com" }] },
    { today: TODAY }
  );
  assert.equal(byId(ok, "referees").status, "ok");
});

test("engineering experience needs size, engines, power, and years", () => {
  const namedOnly = c.assessCrew(
    { yachts_experience: [{ vessel: "M/Y Example", position: "Chief Engineer", dates: "2024 – present" }] },
    { today: TODAY }
  );
  assert.equal(byId(namedOnly, "yachts").status, "weak");
  assert.match(byId(namedOnly, "yachts").detail, /GT/);

  const full = c.assessCrew(
    {
      yachts_experience: [
        { vessel: "M/Y Example", length_m: "52", gt: "500", engines: "MTU 16V 2000", kw: "1400", years: "3" },
      ],
    },
    { today: TODAY }
  );
  assert.equal(byId(full, "yachts").status, "ok");
});

test("a filled engineer profile with only availability missing is not complete", () => {
  const report = c.assessCrew(
    {
      position: "Chief Engineer",
      work_status: "between_jobs",
      areas: ["Mediterranean"],
      cv_path: "uid/cv.pdf",
      certificates: [{ name: "CoC", level: "Y1", expires: "30 May 2028" }],
      yachts_experience: [
        { vessel: "M/Y Example", length_m: "52", gt: "500", engines: "MTU 16V 2000", kw: "1400", years: "3" },
      ],
      referees: [{ name: "Alex", email: "alex@example.com" }],
      email: "crew@example.com",
      availability_windows: [],
    },
    { today: TODAY }
  );
  assert.equal(byId(report, "availability").status, "missing");
  assert.equal(byId(report, "status").status, "ok");
  assert.equal(byId(report, "position").status, "ok");
  assert.equal(report.missingCount, 1);
  assert.equal(report.percent, 75);
  assert.equal(report.items[0].href, "#/profile?focus=calendar");
});

test("rank must be an engineering position, and rotation dates are checked", () => {
  const rank = c.assessCrew({ position: "Officer" }, { today: TODAY });
  assert.equal(byId(rank, "position").status, "missing");

  const rotation = c.assessCrew(
    { work_status: "on_rotation", rotation_pattern: "2/2", next_off_start: "2026-01-01", next_off_end: "2026-03-01" },
    { today: TODAY }
  );
  assert.equal(byId(rotation, "status").status, "stale");

  const open = c.assessCrew(
    { work_status: "on_rotation", rotation_pattern: "2/2", next_off_start: "2027-03-01", next_off_end: "2027-05-01" },
    { today: TODAY }
  );
  assert.equal(byId(open, "status").status, "ok");
  assert.match(byId(open, "status").detail, /2\/2/);
});

test("crew agent checklist asks for the agency name and email", () => {
  const report = c.assessAgent({ full_name: "Nora", email: "nora@example.com", agency_name: "" });
  assert.equal(byId(report, "agency").status, "missing");
  assert.equal(byId(report, "email").status, "ok");
  assert.equal(byId(report, "position"), undefined);
  const done = c.assessAgent({ full_name: "Nora", email: "nora@example.com", agency_name: "Harbour Crew" });
  assert.equal(done.complete, true);
});

test("captain profile checklist", () => {
  const report = c.assessCaptainProfile({ full_name: "Ada", email: "ada@example.com", position: "" });
  assert.equal(byId(report, "position").status, "missing");
  assert.equal(byId(report, "position").href, "#/captain?focus=position");
  assert.equal(byId(report, "email").status, "ok");
  assert.equal(byId(report, "cv"), undefined);
});

test("job posts flag missing role and location, and a past end date", () => {
  const report = c.assessJob(
    {
      id: "job-1",
      title: "Shipyard cover",
      role_needed: "",
      location: "",
      start_date: "2025-01-01",
      end_date: "2025-02-01",
      yacht_name: "M/Y Example",
    },
    { today: TODAY }
  );
  assert.equal(report.title, "Shipyard cover");
  assert.equal(byId(report, "role").status, "missing");
  assert.equal(byId(report, "location").status, "missing");
  assert.equal(byId(report, "dates").status, "stale");
  assert.equal(byId(report, "dates").weight, 3);
  assert.equal(byId(report, "yacht").status, "ok");
  assert.equal(byId(report, "role").href, "#/jobs/job-1/edit?focus=role");
  assert.equal(c.leadGap(report).id, "dates");
});

test("a job that still has dates ahead can be complete aside from a missing yacht name", () => {
  const report = c.assessJob(
    {
      id: "job-2",
      title: "Two-week relief",
      role_needed: "Chief Engineer",
      location: "La Ciotat",
      start_date: "2027-01-06",
      end_date: "2027-01-20",
    },
    { today: TODAY }
  );
  assert.equal(byId(report, "dates").status, "ok");
  assert.equal(byId(report, "yacht").status, "weak");
  assert.equal(report.missingCount, 0);
  assert.equal(report.weakCount, 1);
  assert.equal(report.complete, false);
});

test("job posts accept only engineering ranks", () => {
  const report = c.assessJob(
    {
      id: "job-3",
      title: "Deck cover",
      role_needed: "Stewardess",
      location: "Palma",
      start_date: "2027-02-01",
      end_date: "2027-02-14",
    },
    { today: TODAY }
  );
  assert.equal(byId(report, "role").status, "missing");
  assert.match(byId(report, "role").detail, /Chief Engineer/);
});
test("owner roster lists engineers only, incomplete first", () => {
  const bea = {
    id: "b",
    role: "crew",
    full_name: "Bea",
    position: "Chief Engineer",
    work_status: "between_jobs",
    email: "bea@example.com",
    areas: ["Palma"],
    cv_path: "x",
    certificates: [{ name: "CoC", level: "Y1", expires: "30 May 2028" }],
    yachts_experience: [
      { vessel: "M/Y Example", length_m: "50", gt: "480", engines: "CAT C32", kw: "1200", years: "4" },
    ],
    referees: [{ name: "Ref", email: "ref@example.com" }],
  };
  assert.deepEqual(
    c.assessCrewRoster(
      [
        bea,
        { id: "a", role: "crew", full_name: "Ada", email: "ada@example.com" },
        { id: "c", role: "captain", full_name: "Cap", email: "cap@example.com" },
      ],
      { today: TODAY, daysById: { b: ["2026-12-18"] } }
    ).map((row) => row.full_name),
    ["Ada", "Bea"]
  );
  const directory = c.assessDirectory(
    [
      bea,
      { id: "a", role: "crew", full_name: "Ada", email: "ada@example.com" },
      { id: "c", role: "captain", full_name: "Cap", email: "cap@example.com" },
      { id: "d", role: "agent", full_name: "Nora", email: "nora@example.com", agency_name: "" },
    ],
    { today: TODAY, daysById: { b: ["2026-12-18"] } }
  );
  assert.deepEqual(directory.map((row) => row.full_name), ["Ada", "Nora", "Bea"]);
  assert.equal(directory.find((row) => row.full_name === "Nora").role, "agent");
  assert.ok(directory.find((row) => row.full_name === "Nora").gaps.includes("Agency name"));
  assert.ok(directory.find((row) => row.full_name === "Ada").gaps.includes("Available days"));
  assert.deepEqual(directory.find((row) => row.full_name === "Bea").gaps, []);
});
