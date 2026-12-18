/* Profile and job-post completeness. Pure functions, no network.
   Loaded in the browser as window.YCA_COMPLETENESS and required by node tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YCA_COMPLETENESS = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const EXPIRY_SOON_DAYS = 90;
  const MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  const CREDIT = { ok: 1, weak: 0.5, expiring: 0.5, missing: 0, expired: 0, stale: 0 };

  function todayISO(now) {
    const d = now instanceof Date ? now : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function iso(y, m, d) {
    return `${y}-${pad(m)}-${pad(d)}`;
  }

  function lastDay(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function monthIndex(name) {
    if (!name) return 0;
    return MONTHS[String(name).slice(0, 3).toLowerCase()] || 0;
  }

  /* Calendar dates stored on this site are ISO (from date inputs) or
     written as "10 Feb 2031". Em dashes, "5-year cycle", and similar
     notes are not dates. Month-only values use the last day when the
     date is an expiry, so "Feb 2031" stays valid through that month. */
  function isNonDateNote(value) {
    const lower = String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!lower) return true;
    if (
      lower === "—" ||
      lower === "–" ||
      lower === "-" ||
      lower === "n/a" ||
      lower === "na" ||
      lower === "none" ||
      lower === "no expiry" ||
      lower === "no expiry stated" ||
      lower === "current" ||
      lower === "valid" ||
      lower === "tbc" ||
      lower === "tba"
    ) {
      return true;
    }
    return /cycle|on request|not stated|unlimited|lifetime|no expiry/.test(lower);
  }

  function parseCalendarDate(value, options) {
    if (value == null) return null;
    const s = String(value).trim();
    if (!s || isNonDateNote(s)) return null;

    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;

    const endOfMonth = Boolean(options && options.endOfMonth);
    m = s.match(/^(\d{4})-(\d{2})$/);
    if (m) {
      const year = Number(m[1]);
      const month = Number(m[2]);
      if (month < 1 || month > 12) return null;
      const day = endOfMonth ? lastDay(year, month) : 1;
      return iso(m[1], month, day);
    }

    m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
    if (m) {
      const month = monthIndex(m[2]);
      const day = Number(m[1]);
      if (!month || day < 1 || day > 31) return null;
      return iso(m[3], month, day);
    }

    m = s.match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (m) {
      const month = monthIndex(m[1]);
      if (!month) return null;
      const year = Number(m[2]);
      const day = endOfMonth ? lastDay(year, month) : 1;
      return iso(m[2], month, day);
    }
    return null;
  }

  function daysFrom(today, isoDate) {
    const a = Date.parse(today + "T00:00:00Z");
    const b = Date.parse(isoDate + "T00:00:00Z");
    return Math.round((b - a) / 86400000);
  }

  function filled(value) {
    return String(value ?? "").trim().length > 0;
  }

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function textList(value) {
    return list(value)
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object") {
          return String(item.name || item.role || item.label || "").trim();
        }
        return "";
      })
      .filter(Boolean);
  }

  function hasEmail(value) {
    const s = String(value ?? "").trim();
    return s.includes("@") && s.includes(".");
  }

  function item(fields) {
    return Object.assign(
      { status: "missing", weight: 1, detail: "", href: "#/edit" },
      fields
    );
  }

  function summarise(kind, items, extra) {
    let earned = 0;
    let total = 0;
    let missing = 0;
    let weak = 0;
    items.forEach((it) => {
      const weight = it.weight || 1;
      const credit = CREDIT[it.status] == null ? 0 : CREDIT[it.status];
      total += weight;
      earned += weight * credit;
      if (it.status === "weak" || it.status === "expiring") weak += 1;
      else if (it.status !== "ok") missing += 1;
    });
    const percent = total ? Math.round((earned / total) * 100) : 0;
    return Object.assign(
      {
        kind,
        percent,
        complete: missing === 0 && weak === 0,
        missingCount: missing,
        weakCount: weak,
        items,
      },
      extra || {}
    );
  }

  function assessAvailability(days, today) {
    const href = "#/profile?focus=calendar";
    const parsed = list(days)
      .map((day) => parseCalendarDate(day))
      .filter(Boolean);
    const open = parsed.filter((day) => day >= today);
    if (!open.length) {
      const latest = parsed.filter((day) => day < today).sort().pop();
      return item({
        id: "availability",
        label: "Available days",
        status: latest ? "stale" : "missing",
        weight: 3,
        detail: latest
          ? `Your last open day was ${latest}. You are not available until you pick new days.`
          : "You are not available until you pick days on the calendar.",
        href,
      });
    }
    return item({
      id: "availability",
      label: "Available days",
      status: "ok",
      weight: 3,
      detail: open.length === 1 ? "1 day open." : `${open.length} days open.`,
      href,
    });
  }

  function certificateExpiryText(cert) {
    const status = String(cert.status || "").toLowerCase();
    if (/no expiry|does not expire|unlimited|lifetime/.test(status)) return "";
    return cert.expires;
  }

  function assessCertificates(certs, today) {
    const named = list(certs).filter((c) => c && typeof c === "object" && filled(c.name));
    const href = "#/edit?focus=certificates";
    if (!named.length) {
      return [
        item({
          id: "certificates",
          label: "Certificates",
          status: "missing",
          detail: "Add the tickets captains expect. Include an expiry date where the certificate expires.",
          href,
        }),
      ];
    }
    const items = [
      item({
        id: "certificates",
        label: "Certificates",
        status: "ok",
        detail: named.length === 1 ? "1 certificate listed." : `${named.length} certificates listed.`,
        href,
      }),
    ];
    const expired = [];
    const expiring = [];
    const unreadable = [];
    named.forEach((c) => {
      const raw = certificateExpiryText(c);
      if (!filled(raw)) return;
      const name = String(c.name).trim();
      if (isNonDateNote(raw)) return;
      const exp = parseCalendarDate(raw, { endOfMonth: true });
      if (!exp) {
        unreadable.push(name);
        return;
      }
      const days = daysFrom(today, exp);
      if (days < 0) expired.push(name);
      else if (days <= EXPIRY_SOON_DAYS) expiring.push(`${name} (${exp})`);
    });
    if (expired.length || expiring.length || unreadable.length) {
      const parts = [];
      if (expired.length) parts.push(`${expired.join(", ")} expired`);
      if (expiring.length) parts.push(`${expiring.join(", ")} expiring within 90 days`);
      if (unreadable.length) parts.push(`check the expiry written for ${unreadable.join(", ")}`);
      let status = "expiring";
      if (expired.length) status = "expired";
      else if (unreadable.length && !expiring.length) status = "weak";
      items.push(
        item({
          id: "certificate-expiry",
          label: "Certificate expiry",
          status,
          detail: parts.join(". ") + ".",
          href,
        })
      );
    }
    return items;
  }

  function locationValue(profile) {
    if (filled(profile.home_base)) return String(profile.home_base).trim();
    if (filled(profile.location)) return String(profile.location).trim();
    const areas = textList(profile.areas);
    return areas.length ? areas.join(", ") : "";
  }

  function assessCrew(profile, options) {
    const p = profile || {};
    const today = (options && options.today) || todayISO(new Date());
    const items = [];

    const daysForProfile =
      options && options.daysById
        ? options.daysById[p.id] || []
        : options && options.availableDays;
    items.push(assessAvailability(daysForProfile, today));

    const position = filled(p.position);
    const roles = textList(p.roles_list);
    items.push(
      item({
        id: "position",
        label: "Role / position",
        status: position ? "ok" : roles.length ? "weak" : "missing",
        detail: position
          ? String(p.position).trim()
          : roles.length
            ? "Roles are listed, but the position field is empty."
            : "Add your position, such as Chief Engineer.",
        href: "#/edit?focus=position",
      })
    );

    const where = locationValue(p);
    items.push(
      item({
        id: "location",
        label: "Home base / areas",
        status: where ? "ok" : "missing",
        detail: where || "Add where you are based, or the areas you can join from.",
        href: "#/edit?focus=location",
      })
    );

    items.push(
      item({
        id: "cv",
        label: "CV upload",
        status: filled(p.cv_path) ? "ok" : "missing",
        detail: filled(p.cv_path) ? "A CV is saved." : "Upload a PDF CV so captains can download it.",
        href: "#/edit?focus=cv",
      })
    );

    assessCertificates(p.certificates, today).forEach((row) => items.push(row));

    const yachts = list(p.yachts_experience).filter(
      (y) => y && typeof y === "object" && (filled(y.vessel) || filled(y.position) || filled(y.dates) || filled(y.description))
    );
    const namedYachts = yachts.filter((y) => filled(y.vessel));
    items.push(
      item({
        id: "yachts",
        label: "Yachts and experience",
        status: namedYachts.length ? "ok" : yachts.length ? "weak" : "missing",
        detail: namedYachts.length
          ? namedYachts.length === 1
            ? "1 yacht listed."
            : `${namedYachts.length} yachts listed.`
          : yachts.length
            ? "Experience is listed without a vessel name."
            : "Add the yachts you have worked on.",
        href: "#/edit?focus=yachts",
      })
    );

    const refs = list(p.referees).filter((r) => r && typeof r === "object" && filled(r.name));
    const refsWithEmail = refs.filter((r) => hasEmail(r.email));
    items.push(
      item({
        id: "referees",
        label: "Referees",
        status: refsWithEmail.length ? "ok" : refs.length ? "weak" : "missing",
        detail: refsWithEmail.length
          ? refsWithEmail.length === 1
            ? "1 referee with an email."
            : `${refsWithEmail.length} referees with an email.`
          : refs.length
            ? "Add an email for at least one referee. Phone numbers are not shown on this site."
            : "Add at least one referee with a name and email.",
        href: "#/edit?focus=referees",
      })
    );

    items.push(
      item({
        id: "email",
        label: "Contact email",
        status: hasEmail(p.email) ? "ok" : "missing",
        detail: hasEmail(p.email)
          ? "Captains can reach you by email."
          : "Your sign-in email should be on the profile. Phone and WhatsApp are not used.",
        href: "#/edit?focus=email",
      })
    );

    const photoKey = ["photo_url", "photo_path", "avatar_url"].find((key) =>
      Object.prototype.hasOwnProperty.call(p, key)
    );
    if (photoKey) {
      items.push(
        item({
          id: "photo",
          label: "Photo",
          status: filled(p[photoKey]) ? "ok" : "missing",
          detail: filled(p[photoKey]) ? "A photo is on your profile." : "Add a photo.",
          href: "#/edit?focus=photo",
        })
      );
    }

    return summarise("crew", items);
  }

  function assessCaptainProfile(profile) {
    const p = profile || {};
    const items = [
      item({
        id: "full_name",
        label: "Full name",
        status: filled(p.full_name) ? "ok" : "missing",
        detail: filled(p.full_name) ? String(p.full_name).trim() : "Add the name crew should see.",
        href: "#/captain?focus=full_name",
      }),
      item({
        id: "position",
        label: "Role / position",
        status: filled(p.position) ? "ok" : "missing",
        detail: filled(p.position) ? String(p.position).trim() : "Add your position, such as Captain.",
        href: "#/captain?focus=position",
      }),
      item({
        id: "email",
        label: "Contact email",
        status: hasEmail(p.email) ? "ok" : "missing",
        detail: hasEmail(p.email)
          ? "Crew can reach you by email."
          : "Your sign-in email should be on the profile. Phone and WhatsApp are not used.",
        href: "#/captain?focus=email",
      }),
    ];
    return summarise("captain", items);
  }

  function assessAgent(profile) {
    const p = profile || {};
    const agency = filled(p.agency_name);
    const items = [
      item({
        id: "full_name",
        label: "Full name",
        status: filled(p.full_name) ? "ok" : "missing",
        detail: filled(p.full_name) ? String(p.full_name).trim() : "Add the name crew should see.",
        href: "#/captain?focus=full_name",
      }),
      item({
        id: "agency",
        label: "Agency name",
        status: agency ? "ok" : "missing",
        detail: agency ? String(p.agency_name).trim() : "Add the agency you recruit for.",
        href: "#/captain?focus=agency",
      }),
      item({
        id: "email",
        label: "Contact email",
        status: hasEmail(p.email) ? "ok" : "missing",
        detail: hasEmail(p.email)
          ? "Crew can reach the agency by email."
          : "Your sign-in email should be on the profile. Phone and WhatsApp are not used.",
        href: "#/captain?focus=email",
      }),
    ];
    return summarise("agent", items);
  }

  function jobFocus(id, field) {
    if (!id) return "#/jobs?focus=" + field;
    return `#/jobs/${encodeURIComponent(id)}/edit?focus=${field}`;
  }

  function assessJob(job, options) {
    const j = job || {};
    const today = (options && options.today) || todayISO(new Date());
    const id = j.id ? String(j.id) : "";
    const start = parseCalendarDate(j.start_date);
    const end = parseCalendarDate(j.end_date);
    let dateStatus = "ok";
    let dateDetail = start && end ? `${start} – ${end}` : "";
    if (!start && !end) {
      dateStatus = "missing";
      dateDetail = "Add the start and end of the cover you need.";
    } else if (end && end < today) {
      dateStatus = "stale";
      dateDetail = `This post ended on ${end}. Update the dates if you still need cover.`;
    } else if (!start || !end) {
      dateStatus = "weak";
      dateDetail = !start ? "Add a start date." : "Add an end date.";
    } else if (start > end) {
      dateStatus = "weak";
      dateDetail = "The end date is before the start date.";
    }
    const items = [
      item({
        id: "title",
        label: "Job title",
        status: filled(j.title) ? "ok" : "missing",
        detail: filled(j.title) ? String(j.title).trim() : "Add a title.",
        href: jobFocus(id, "title"),
      }),
      item({
        id: "role",
        label: "Role needed",
        status: filled(j.role_needed) ? "ok" : "missing",
        detail: filled(j.role_needed) ? String(j.role_needed).trim() : "Say which role you need, such as Chief Engineer.",
        href: jobFocus(id, "role"),
      }),
      item({
        id: "location",
        label: "Location",
        status: filled(j.location) ? "ok" : "missing",
        detail: filled(j.location) ? String(j.location).trim() : "Add where the yacht is, or where crew should join.",
        href: jobFocus(id, "location"),
      }),
      item({
        id: "dates",
        label: "Dates",
        status: dateStatus,
        weight: 3,
        detail: dateDetail,
        href: jobFocus(id, "dates"),
      }),
      item({
        id: "yacht",
        label: "Yacht",
        status: filled(j.yacht_name) ? "ok" : "weak",
        detail: filled(j.yacht_name) ? String(j.yacht_name).trim() : "Add the yacht name so crew know the boat.",
        href: jobFocus(id, "yacht"),
      }),
    ];
    return summarise("job", items, {
      subjectId: id,
      title: filled(j.title) ? String(j.title).trim() : "Untitled job",
    });
  }

  function rosterRow(profile, report) {
    const role = profile.role || "crew";
    return {
      id: profile.id,
      role,
      full_name: filled(profile.full_name) ? String(profile.full_name).trim() : "Unnamed",
      position: role === "agent"
        ? (filled(profile.agency_name) ? String(profile.agency_name).trim() : "")
        : (filled(profile.position) ? String(profile.position).trim() : ""),
      email: filled(profile.email) ? String(profile.email).trim() : "",
      percent: report.percent,
      missingCount: report.missingCount,
      weakCount: report.weakCount,
      gaps: report.items.filter((it) => it.status !== "ok").map((it) => it.label),
    };
  }

  function assessCrewRoster(profiles, options) {
    return list(profiles)
      .filter((p) => p && (p.role || "crew") === "crew")
      .map((p) => rosterRow(p, assessCrew(p, options)))
      .sort((a, b) => a.percent - b.percent || a.full_name.localeCompare(b.full_name));
  }

  function assessDirectory(profiles, options) {
    return list(profiles)
      .filter((p) => p && (p.role === "crew" || p.role === "agent"))
      .map((p) => rosterRow(p, p.role === "agent" ? assessAgent(p) : assessCrew(p, options)))
      .sort((a, b) => a.percent - b.percent || a.full_name.localeCompare(b.full_name));
  }

  function leadGap(report) {
    if (!report) return null;
    return (
      report.items.find((it) => it.id === "availability" && it.status !== "ok") ||
      report.items.find((it) => it.id === "dates" && it.status !== "ok") ||
      report.items.find((it) => it.status !== "ok") ||
      null
    );
  }

  return {
    EXPIRY_SOON_DAYS,
    todayISO,
    parseCalendarDate,
    assessCrew,
    assessCaptainProfile,
    assessAgent,
    assessJob,
    assessCrewRoster,
    assessDirectory,
    leadGap,
  };
});
