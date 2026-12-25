// Shows the slot summary on the thank-you page. Only non-sensitive slot details
// travel in the URL; the personal answers stay in the database.
(() => {
  const ticket = document.getElementById("thanks-ticket");
  if (!ticket) return;

  const AREA_LABELS = {
    central: "Central",
    east: "East",
    west: "West",
    north: "North",
    south: "South",
    unsure: "Not sure yet",
  };

  const TIME_LABELS = {
    "08:00": "8:00 am",
    "10:00": "10:00 am",
    "12:00": "12:00 pm",
    "15:00": "3:00 pm",
    "17:00": "5:00 pm",
    "20:00": "8:00 pm",
  };

  const PRICE_BY_DURATION = { 30: 6, 60: 12 };

  const params = new URLSearchParams(window.location.search);
  const area = params.get("area") || "";
  const day = params.get("day") || "";
  const start = params.get("start") || "";
  const duration = Number(params.get("duration"));

  const dateIsValid =
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(new Date(`${day}T12:00:00Z`).getTime()) &&
    new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day;

  const isValid =
    Object.prototype.hasOwnProperty.call(AREA_LABELS, area) &&
    Object.prototype.hasOwnProperty.call(TIME_LABELS, start) &&
    Object.prototype.hasOwnProperty.call(PRICE_BY_DURATION, duration) &&
    dateIsValid;

  if (!isValid) return;

  const date = new Date(`${day}T12:00:00Z`);
  const dayText = new Intl.DateTimeFormat("en-SG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  document.getElementById("thanks-area").textContent = AREA_LABELS[area];
  document.getElementById("thanks-day").textContent = dayText;
  document.getElementById("thanks-time").textContent = TIME_LABELS[start];
  document.getElementById("thanks-duration").textContent = `${duration} minutes`;
  document.getElementById("thanks-price").textContent = `S$${PRICE_BY_DURATION[duration]}`;
  ticket.hidden = false;
})();
