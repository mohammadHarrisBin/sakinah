// Booking mock-up + waitlist form on the home page.
(() => {
  const form = document.getElementById("waitlist-form");
  if (!form) return;

  // Keep this in step with PRICE_BY_DURATION in src/worker.js.
  const PRICE_PER_HOUR_SGD = 12;
  const SINGAPORE_TZ = "Asia/Singapore";

  const dayChips = document.getElementById("day-chips");
  const statusEl = document.getElementById("waitlist-status");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn ? submitBtn.querySelector("span") : null;
  const submitText = submitLabel ? submitLabel.textContent : "";

  const ticket = {
    area: document.getElementById("ticket-area"),
    day: document.getElementById("ticket-day"),
    time: document.getElementById("ticket-time"),
    duration: document.getElementById("ticket-duration"),
    price: document.getElementById("ticket-price"),
    note: document.getElementById("ticket-note"),
  };

  const fieldForServerName = {
    name: 'input[name="name"]',
    email: 'input[name="email"]',
    area: 'input[name="area"]',
    location: 'input[name="location"]',
    day: 'input[name="day"]',
    start_time: 'input[name="time"]',
    duration_minutes: 'input[name="duration"]',
    price_range: 'input[name="price_range"]',
    price_other: 'input[name="price_other"]',
  };

  const pad = (value) => String(value).padStart(2, "0");

  function singaporeToday() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: SINGAPORE_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const pick = (type) => {
      const found = parts.find((part) => part.type === type);
      return found ? found.value : "";
    };
    return `${pick("year")}-${pick("month")}-${pick("day")}`;
  }

  function addDays(isoDate, days) {
    const date = new Date(`${isoDate}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  function dayLabel(isoDate) {
    const date = new Date(`${isoDate}T12:00:00Z`);
    const weekday = new Intl.DateTimeFormat("en-SG", { weekday: "short", timeZone: "UTC" }).format(date);
    const dayMonth = new Intl.DateTimeFormat("en-SG", { day: "numeric", month: "short", timeZone: "UTC" }).format(date);
    const year = date.getUTCFullYear();
    return { weekday, dayMonth, long: `${weekday}, ${dayMonth} ${year}` };
  }

  function priceFor(minutes) {
    return Math.round((PRICE_PER_HOUR_SGD * minutes * 100) / 60) / 100;
  }

  function formatPrice(amount) {
    return `S$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
  }

  // Build the next seven days in Singapore time. Tomorrow is selected by default.
  if (dayChips) {
    const today = singaporeToday();
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < 7; index += 1) {
      const iso = addDays(today, index);
      const parts = dayLabel(iso);

      const label = document.createElement("label");
      label.className = "chip chip--day";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = "day";
      input.value = iso;
      input.required = true;
      if (index === 1) input.checked = true;

      const face = document.createElement("span");

      const top = document.createElement("span");
      top.className = "chip__top";
      top.textContent = index === 0 ? "Today" : parts.weekday;

      const sub = document.createElement("span");
      sub.className = "chip__sub";
      sub.textContent = parts.dayMonth;

      face.append(top, sub);
      label.append(input, face);
      fragment.append(label);
    }

    dayChips.replaceChildren(fragment);
  }

  // Set friendly defaults. The area has no default on purpose: it is a key answer.
  const defaultTime = form.querySelector('input[name="time"][value="10:00"]');
  if (defaultTime) defaultTime.checked = true;
  const defaultDuration = form.querySelector('input[name="duration"][value="60"]');
  if (defaultDuration) defaultDuration.checked = true;

  function updateSummary() {
    if (!ticket.area) return;

    const area = form.querySelector('input[name="area"]:checked');
    const day = form.querySelector('input[name="day"]:checked');
    const time = form.querySelector('input[name="time"]:checked');
    const durationInput = form.querySelector('input[name="duration"]:checked');
    const minutes = durationInput ? Number(durationInput.value) : 60;
    const price = priceFor(minutes);

    ticket.area.textContent = area ? area.dataset.label || area.value : "Choose an area";
    ticket.area.classList.toggle("is-empty", !area);

    ticket.day.textContent = day ? dayLabel(day.value).long : "Choose a day";
    ticket.time.textContent = time ? time.dataset.label || time.value : "Choose a time";
    ticket.duration.textContent = `${minutes} minutes`;
    ticket.price.textContent = formatPrice(price);
    ticket.note.textContent = `Test price for ${minutes} minutes. No payment today, and no room is confirmed.`;
  }

  function setStatus(message, state) {
    if (!statusEl) return;
    statusEl.textContent = message || "";
    statusEl.classList.toggle("is-error", state === "error");
    statusEl.classList.toggle("is-ok", state === "ok");
  }

  function setBusy(isBusy) {
    if (!submitBtn) return;
    submitBtn.disabled = isBusy;
    form.setAttribute("aria-busy", String(isBusy));
    if (submitLabel) submitLabel.textContent = isBusy ? "Saving your place…" : submitText;
  }

  form.addEventListener("change", updateSummary);
  updateSummary();

  // Restoring the page from the back/forward cache should show current answers.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      setBusy(false);
      updateSummary();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("");

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const otherRaw = String(data.get("price_other") || "").trim();

    const payload = {
      name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      area: String(data.get("area") || ""),
      location: String(data.get("location") || "").trim(),
      day: String(data.get("day") || ""),
      start_time: String(data.get("time") || ""),
      duration_minutes: Number(data.get("duration")),
      price_range: String(data.get("price_range") || ""),
      price_other: otherRaw === "" ? null : Number(otherRaw),
      website: String(data.get("website") || ""),
    };

    setBusy(true);
    let errorMessage = "We could not save your place. Please check your connection and try again.";

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      let result = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok || !result.ok) {
        errorMessage = result.error || errorMessage;
        setBusy(false);
        setStatus(errorMessage, "error");
        if (result.field && fieldForServerName[result.field]) {
          const field = form.querySelector(fieldForServerName[result.field]);
          if (field) field.focus();
        }
        return;
      }

      const params = new URLSearchParams({
        area: payload.area,
        day: payload.day,
        start: payload.start_time,
        duration: String(payload.duration_minutes),
      });
      window.location.assign(`/thank-you?${params.toString()}`);
    } catch {
      setBusy(false);
      setStatus(errorMessage, "error");
    }
  });
})();
