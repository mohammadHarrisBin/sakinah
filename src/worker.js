// Sakinah API: small Cloudflare Worker in front of a D1 database.
// Routes:
//   GET  /api/health
//   POST /api/waitlist
//   POST /api/partner
// Everything else goes to the static site in /public.

const PRICE_BY_DURATION = Object.freeze({ 30: 6, 60: 12 });
const AREAS = new Set(["central", "east", "west", "north", "south", "unsure"]);
const START_TIMES = new Set(["08:00", "10:00", "12:00", "15:00", "17:00", "20:00"]);
const PRICE_RANGES = new Set(["under_8", "8_11", "12_15", "16_20", "over_20"]);
const PARTNER_ROLES = new Set(["mosque", "space_owner", "other"]);
const MAX_BODY_BYTES = 16 * 1024;

class RequestError extends Error {
  constructor(status, message, field = null) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders,
    },
  });
}

function fail(status, message, field = null) {
  return json({ ok: false, error: message, field }, status);
}

async function readJson(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new RequestError(415, "Please send this form as JSON.");
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    throw new RequestError(413, "That message is too long.");
  }

  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw new RequestError(413, "That message is too long.");
  }

  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new RequestError(400, "We could not read that request. Please try again.");
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError(400, "We could not read that request. Please try again.");
  }
  return body;
}

function cleanText(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function requireText(value, { min = 1, max = 200, message, longMessage }) {
  const text = cleanText(value);
  if (text.length < min) throw new RequestError(400, message);
  if (text.length > max) {
    throw new RequestError(400, longMessage || "Please keep that answer a little shorter.");
  }
  return text;
}

function requireEmail(value) {
  const email = cleanText(value).toLowerCase();
  // Deliberately simple. A confirmation email is not sent at this stage.
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new RequestError(400, "Please enter a valid email address.");
  }
  return email;
}

// Singapore is UTC+8 all year, with no daylight saving time.
function singaporeDate(offsetDays = 0) {
  const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function requireDay(value) {
  const day = typeof value === "string" ? value.trim() : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new RequestError(400, "Please choose a day.");
  }
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== day) {
    throw new RequestError(400, "Please choose a valid day.");
  }
  if (day < singaporeDate(0) || day > singaporeDate(30)) {
    throw new RequestError(400, "Please choose one of the next 31 days.");
  }
  return day;
}

function validateWaitlist(body) {
  // Hidden field for bots. Real visitors never see it.
  if (cleanText(body.website)) return { spam: true };

  const name = requireText(body.name, {
    max: 80,
    message: "Please tell us what to call you.",
    longMessage: "Please keep your name under 80 characters.",
  });
  const email = requireEmail(body.email);

  const area = typeof body.area === "string" ? body.area : "";
  if (!AREAS.has(area)) {
    throw new RequestError(400, "Please choose an area.");
  }

  const location = requireText(body.location, {
    min: 2,
    max: 200,
    message: "Please tell us where in Singapore you are.",
    longMessage: "Please keep your location under 200 characters.",
  });

  const day = requireDay(body.day);

  const startTime = typeof body.start_time === "string" ? body.start_time : "";
  if (!START_TIMES.has(startTime)) {
    throw new RequestError(400, "Please choose a time.");
  }

  const duration = Number(body.duration_minutes);
  if (![30, 60].includes(duration)) {
    throw new RequestError(400, "Please choose 30 or 60 minutes.");
  }

  const priceRange = typeof body.price_range === "string" ? body.price_range : "";
  if (!PRICE_RANGES.has(priceRange)) {
    throw new RequestError(400, "Please choose what you would pay per hour.");
  }

  let priceOther = null;
  if (body.price_other !== null && body.price_other !== undefined && body.price_other !== "") {
    const raw = body.price_other;
    const amount = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.trim()) : NaN;
    if (!Number.isFinite(amount) || amount < 0 || amount > 500) {
      throw new RequestError(400, "Please enter an amount between S$0 and S$500.");
    }
    priceOther = Math.round(amount * 100) / 100;
  }

  return {
    spam: false,
    value: {
      name,
      email,
      area,
      location,
      day,
      startTime,
      duration,
      priceRange,
      priceOther,
      quotedPrice: PRICE_BY_DURATION[duration],
    },
  };
}

function validatePartner(body) {
  if (cleanText(body.website)) return { spam: true };

  const name = requireText(body.name, {
    max: 80,
    message: "Please tell us your name.",
    longMessage: "Please keep your name under 80 characters.",
  });
  const email = requireEmail(body.email);

  const role = typeof body.role === "string" ? body.role : "";
  if (!PARTNER_ROLES.has(role)) {
    throw new RequestError(400, "Please tell us how you are connected to the space.");
  }

  const area = typeof body.area === "string" ? body.area : "";
  if (!AREAS.has(area)) {
    throw new RequestError(400, "Please choose an area.");
  }

  const spaceDetails = requireText(body.space_details, {
    min: 10,
    max: 1000,
    message: "Please tell us a little about the space.",
    longMessage: "Please keep your note under 1,000 characters.",
  });

  return { spam: false, value: { name, email, role, area, spaceDetails } };
}

async function handleWaitlist(request, env) {
  if (!env.DB) {
    return fail(500, "The waitlist is not set up yet. Please try again later.");
  }

  let parsed;
  try {
    const body = await readJson(request);
    parsed = validateWaitlist(body);
  } catch (error) {
    if (error instanceof RequestError) return fail(error.status, error.message, error.field);
    console.error("waitlist request failed", error && error.message);
    return fail(500, "We could not save your place right now. Please try again in a moment.");
  }

  if (parsed.spam) return json({ ok: true, id: null }, 201);

  const { name, email, area, location, day, startTime, duration, priceRange, priceOther, quotedPrice } = parsed.value;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    const row = await env.DB.prepare(
      `INSERT INTO waitlist (
         id, created_at, updated_at, name, email, area, location, day,
         start_time, duration_minutes, quoted_price_sgd, price_range,
         price_other_sgd, source
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (email, area, day, start_time, duration_minutes) DO UPDATE SET
         name = excluded.name,
         location = excluded.location,
         price_range = excluded.price_range,
         price_other_sgd = excluded.price_other_sgd,
         updated_at = excluded.updated_at
       RETURNING id, created_at, updated_at`
    )
      .bind(
        id, now, now, name, email, area, location, day,
        startTime, duration, quotedPrice, priceRange, priceOther, "website"
      )
      .first();

    if (!row) throw new Error("No row returned");
    return json({ ok: true, id: row.id, updated: row.created_at !== row.updated_at }, 201);
  } catch (error) {
    console.error("waitlist save failed", error && error.message);
    return fail(500, "We could not save your place right now. Please try again in a moment.");
  }
}

async function handlePartner(request, env) {
  if (!env.DB) {
    return fail(500, "The partner form is not set up yet. Please try again later.");
  }

  let parsed;
  try {
    const body = await readJson(request);
    parsed = validatePartner(body);
  } catch (error) {
    if (error instanceof RequestError) return fail(error.status, error.message, error.field);
    console.error("partner request failed", error && error.message);
    return fail(500, "We could not send your note right now. Please try again in a moment.");
  }

  if (parsed.spam) return json({ ok: true, id: null }, 201);

  const { name, email, role, area, spaceDetails } = parsed.value;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      `INSERT INTO partners (id, created_at, name, email, role, area, space_details, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(id, now, name, email, role, area, spaceDetails, "website")
      .run();

    return json({ ok: true, id }, 201);
  } catch (error) {
    console.error("partner save failed", error && error.message);
    return fail(500, "We could not send your note right now. Please try again in a moment.");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") return json({ ok: false, error: "Method not allowed." }, 405, { allow: "GET" });
      return json({ ok: true, service: "sakinah" });
    }

    if (url.pathname === "/api/waitlist") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405, { allow: "POST" });
      return handleWaitlist(request, env);
    }

    if (url.pathname === "/api/partner") {
      if (request.method !== "POST") return json({ ok: false, error: "Method not allowed." }, 405, { allow: "POST" });
      return handlePartner(request, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return fail(404, "Not found.");
    }

    return env.ASSETS.fetch(request);
  },
};
