/* Presentational helpers for page banners, icons, and the availability calendar. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.YCA_CALENDAR_UI = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ICONS = {
    calendar:
      '<rect x="4" y="5" width="16" height="15" rx="1"/><path d="M8 3.5v3M16 3.5v3M4 10h16"/>',
    badge: '<circle cx="12" cy="9" r="3.2"/><path d="M8 14.5l4 6 4-6"/>',
    pin: '<path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10z"/><circle cx="12" cy="11" r="1.6"/>',
    file: '<path d="M7 3.5h7l4 4V20.5H7z"/><path d="M14 3.5V8h4.5"/>',
    ribbon: '<circle cx="12" cy="9" r="4"/><path d="M9.2 12.2L8 20l4-2.2L16 20l-1.2-7.8"/>',
    ship: '<path d="M3 15l2.2-6h13.6L21 15"/><path d="M4 15c1.2 1.4 2.6 2 4 2s2.6-.6 4-2c1.4 1.4 2.8 2 4 2s2.8-.6 4-2"/><path d="M12 9V4"/>',
    people: '<circle cx="9" cy="9" r="2.4"/><circle cx="16" cy="10" r="2"/><path d="M4.5 18c.6-2.4 2.4-3.6 4.5-3.6s3.9 1.2 4.5 3.6M13 14.6c1.2-.5 2.4-.6 3.4-.4 1.6.3 2.8 1.4 3.3 3.3"/>',
    mail: '<rect x="3.5" y="6" width="17" height="12"/><path d="M4 7l8 6 8-6"/>',
    agency: '<path d="M4 20V8l8-4 8 4v12"/><path d="M9 20v-6h6v6"/>',
  };

  function icon(name) {
    const body = ICONS[name] || ICONS.badge;
    return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  }

  function itemIcon(id) {
    const map = {
      availability: "calendar",
      position: "badge",
      location: "pin",
      cv: "file",
      certificates: "ribbon",
      "certificate-expiry": "ribbon",
      yachts: "ship",
      referees: "people",
      email: "mail",
      agency: "agency",
      full_name: "badge",
      title: "file",
      role: "badge",
      dates: "calendar",
      yacht: "ship",
    };
    return icon(map[id] || "badge");
  }

  function photo(key) {
    const photos = (typeof window !== "undefined" && window.YCA_CONFIG && window.YCA_CONFIG.photos) || {};
    return photos[key] || photos.homeHero || { file: "assets/hero.jpg", alt: "" };
  }

  function pageBanner(esc, kicker, title, key) {
    const shot = photo(key);
    return `<section class="page-banner" data-photo="${esc(key || "homeHero")}">
      <img src="${esc(shot.file)}" alt="">
      <div class="page-banner-copy">
        <p class="eyebrow">${esc(kicker)}</p>
        <h1>${esc(title)}</h1>
      </div>
    </section>`;
  }

  function badge(status) {
    const label = status === "accepted" ? "Accepted" : status === "declined" ? "Declined" : "Pending";
    return `<span class="badge ${status || "pending"}">${label}</span>`;
  }

  function emptyState(esc, title, text, href, label) {
    return `<div class="empty card">
      <p class="eyebrow">Nothing here yet</p>
      <h2>${esc(title)}</h2>
      <p>${esc(text)}</p>
      ${href ? `<a class="btn" href="${esc(href)}">${esc(label)}</a>` : ""}
    </div>`;
  }

  function calendarHtml(esc, availability, model) {
    const cells = availability.monthGrid(model.year, model.month);
    const heads = availability.WEEKDAYS.map((day) => `<span>${day}</span>`).join("");
    const buttons = cells
      .map((cell) => {
        const state = cell.inMonth
          ? availability.dayState(cell.iso, model)
          : "outside";
        const clickable = cell.inMonth && state !== "past";
        const num = Number(String(cell.iso).slice(-2));
        return `<button type="button" class="day ${state}" data-day="${esc(cell.iso)}" ${clickable ? "" : "disabled"} aria-pressed="${state === "selected" || state === "available" ? "true" : "false"}" aria-label="${esc(cell.iso)}">${num}</button>`;
      })
      .join("");
    const openCount = availability.openDays(model.available, model.today).length;
    return `<div class="calendar" id="field-calendar">
      <div class="cal-nav">
        <button type="button" class="secondary cal-prev" aria-label="Previous month">Prev</button>
        <h2>${esc(availability.monthLabel(model.year, model.month))}</h2>
        <button type="button" class="secondary cal-next" aria-label="Next month">Next</button>
      </div>
      <div class="cal-week">${heads}</div>
      <div class="cal-grid">${buttons}</div>
      <ul class="legend">
        <li><i class="swatch available"></i> Available</li>
        <li><i class="swatch selected"></i> Selected</li>
        <li><i class="swatch booked"></i> Booked</li>
        <li><i class="swatch closed"></i> Not open</li>
      </ul>
      <p class="muted">${openCount === 1 ? "1 day open from today." : `${openCount} days open from today.`} You are not available on any other day.</p>
    </div>`;
  }

  return { icon, itemIcon, photo, pageBanner, badge, emptyState, calendarHtml };
});
