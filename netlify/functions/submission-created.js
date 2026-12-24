/*
 * One In Experience · Netlify Forms → Brevo
 * Netlify runs this function automatically for every verified submission
 * of any form on the site (event name "submission-created").
 * Forms handled: oie-booking · oie-tailor-made · oie-events · oie-contact
 *   1. creates / updates the contact in Brevo (never duplicated: updateEnabled)
 *   2. sends the confirmation-of-receipt email to the guest, in the guest's language
 *   3. sends the internal notification to the Concierge team
 * The submission is always kept in Netlify → Forms, so nothing is lost if Brevo fails.
 *
 * Environment variables (Netlify → Project configuration → Environment variables):
 *   BREVO_API_KEY            required   Brevo → Settings → SMTP & API → API keys (never in the code)
 *   BREVO_SENDER_EMAIL       required   a sender validated in Brevo (e.g. reservas@oneinexperience.com)
 *   BREVO_SENDER_NAME        optional   default "One In Experience"
 *   CONCIERGE_EMAIL          required   where the team notification goes (comma-separated for several)
 *   BREVO_LIST_ID            optional   list for every request     (default 8 · "OIE | Leads Inbound")
 *   BREVO_MARKETING_LIST_ID  optional   list only for guests who ticked the marketing box (default 7 · "Comerciales de marketing")
 *   BREVO_TEMPLATE_CLIENT / BREVO_TEMPLATE_CONCIERGE   optional Brevo template ids (oie-booking only)
 *   Template params: NAME, DATE, START, GUESTS, HOTEL, ROUTE, TOTAL, WHATSAPP, COUNTRY, REF, NOTES, LANG
 */
const BREVO = "https://api.brevo.com/v3";
const FORMS = { "oie-booking": "Reserva", "oie-tailor-made": "Tailor made", "oie-events": "Eventos", "oie-contact": "Contacto" };

async function brevo(path, body, method) {
  const res = await fetch(BREVO + path, {
    method: method || "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = new Error(`Brevo ${path} ${res.status}: ${await res.text()}`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json().catch(() => null);
}

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (s) => String(s == null ? "" : s).trim();
const oneLine = (s) => clean(s).replace(/[\r\n]+/g, " ");

/* ---------- texts ---------- */
const COPY = {
  es: {
    subject: "Tu ruta con One In Experience está en manos de tu concierge",
    hello: (n) => `Estimado/a ${n},`,
    body: "Hemos recibido tu solicitud. Tu concierge te escribirá por WhatsApp en menos de 2 horas para confirmar cada reserva.",
    invite: "Nos encantaría hacerle llegar una invitación oficial física por parte de ONE IN EXPERIENCE directo a su hotel. Para coordinar el envío de sus pulseras de acceso, su reserva debe realizarse con al menos 3 días hábiles de antelación. En reservas de menor margen, su acceso estará garantizado y coordinado directamente en la entrada de su local seleccionado.",
    route: "Tu ruta", sign: "Con cariño, el equipo de concierge de ONE IN EXPERIENCE",
    reqSubject: "Hemos recibido tu solicitud · One In Experience",
    reqBody: "Gracias por contactar con ONE IN EXPERIENCE. Un asesor te responderá con una primera propuesta en menos de 24 horas, por email o WhatsApp.",
    contactBody: "Gracias por escribir a ONE IN EXPERIENCE. Hemos recibido tu mensaje y te responderemos lo antes posible.",
  },
  en: {
    subject: "Your One In Experience route is with your concierge",
    hello: (n) => `Dear ${n},`,
    body: "We have received your request. Your concierge will write to you on WhatsApp within 2 hours to confirm every booking.",
    invite: "We would be delighted to send an official printed invitation from ONE IN EXPERIENCE directly to your hotel. To coordinate the delivery of your access wristbands, your booking must be made at least 3 business days in advance. For bookings made at shorter notice, your access will be guaranteed and coordinated directly at the entrance of your selected venue.",
    route: "Your route", sign: "Warm regards, the ONE IN EXPERIENCE concierge team",
    reqSubject: "We have received your request · One In Experience",
    reqBody: "Thank you for contacting ONE IN EXPERIENCE. An advisor will reply with a first proposal within 24 hours, by email or WhatsApp.",
    contactBody: "Thank you for writing to ONE IN EXPERIENCE. We have received your message and will reply as soon as possible.",
  },
  fr: {
    subject: "Votre itinéraire One In Experience est entre les mains de votre concierge",
    hello: (n) => `Bonjour ${n},`,
    body: "Nous avons bien reçu votre demande. Votre concierge vous écrira sur WhatsApp dans les 2 heures pour confirmer chaque réservation.",
    invite: "Nous serions ravis de vous faire parvenir une invitation officielle imprimée de ONE IN EXPERIENCE directement à votre hôtel. Pour organiser la livraison de vos bracelets d'accès, votre réservation doit être effectuée au moins 3 jours ouvrables à l'avance. Pour les réservations plus tardives, votre accès sera garanti et coordonné directement à l'entrée de l'établissement choisi.",
    route: "Votre itinéraire", sign: "Bien cordialement, l'équipe de conciergerie ONE IN EXPERIENCE",
  },
  de: {
    subject: "Ihre One In Experience Route liegt bei Ihrem Concierge",
    hello: (n) => `Guten Tag ${n},`,
    body: "Wir haben Ihre Anfrage erhalten. Ihr Concierge schreibt Ihnen innerhalb von 2 Stunden per WhatsApp, um jede Reservierung zu bestätigen.",
    invite: "Gerne senden wir Ihnen eine offizielle gedruckte Einladung von ONE IN EXPERIENCE direkt in Ihr Hotel. Für die Zustellung Ihrer Zugangsarmbänder muss die Buchung mindestens 3 Werktage im Voraus erfolgen. Bei kurzfristigeren Buchungen wird Ihr Zugang garantiert und direkt am Eingang des gewählten Lokals koordiniert.",
    route: "Ihre Route", sign: "Herzliche Grüße, Ihr Concierge-Team von ONE IN EXPERIENCE",
  },
  ru: {
    subject: "Ваш маршрут One In Experience уже у консьержа",
    hello: (n) => `Здравствуйте, ${n}!`,
    body: "Мы получили ваш запрос. Консьерж напишет вам в WhatsApp в течение 2 часов, чтобы подтвердить каждое бронирование.",
    invite: "Мы будем рады отправить официальное печатное приглашение ONE IN EXPERIENCE прямо в ваш отель. Чтобы организовать доставку браслетов для входа, бронирование нужно оформить не менее чем за 3 рабочих дня. При более поздних бронированиях ваш вход гарантирован и согласовывается непосредственно у входа в выбранное заведение.",
    route: "Ваш маршрут", sign: "С уважением, консьерж-команда ONE IN EXPERIENCE",
  },
  zh: {
    subject: "您的 One In Experience 行程已交由礼宾处理",
    hello: (n) => `${n}，您好：`,
    body: "我们已收到您的需求。礼宾将在 2 小时内通过 WhatsApp 与您联系，逐一确认预订。",
    invite: "我们很乐意将 ONE IN EXPERIENCE 的正式纸质邀请函直接送至您的酒店。为安排入场手环的配送，请至少提前 3 个工作日预订。若预订时间较短，我们将保证您的入场，并在所选场所入口处直接为您安排。",
    route: "您的行程", sign: "ONE IN EXPERIENCE 礼宾团队 敬上",
  },
};

function shell(inner) {
  return `<div style="background:#f6f1ec;padding:32px 12px;font-family:Georgia,'Times New Roman',serif">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-top:4px solid #401012">
  <div style="background:#401012;color:#fff;padding:22px 28px;font-size:20px;letter-spacing:.06em">ONE IN <i>Experience</i></div>
  <div style="padding:28px;color:#2b2222;font-size:15px;line-height:1.6">${inner}</div></div></div>`;
}
const box = (txt) => `<pre style="white-space:pre-wrap;font-family:inherit;background:#faf6f2;padding:14px;border-left:3px solid #c9a46a">${esc(txt)}</pre>`;

/* ---------- contact ---------- */
/* Attributes created by this integration (NOMBRE, APELLIDOS, OPT_IN, HOTEL_PREFERIDO and WHATSAPP already exist in the account) */
const WEB_ATTRIBUTES = {
  WEB_WHATSAPP: "text", WEB_FORMULARIO: "text", WEB_TIPO_EXPERIENCIA: "text", WEB_FECHA_EXPERIENCIA: "date",
  WEB_PERSONAS: "float", WEB_IDIOMA: "text", WEB_PAIS: "text", WEB_CODIGO_AFILIADO: "text", WEB_ULTIMA_SOLICITUD: "date",
};
async function ensureAttributes() {
  const res = await brevo("/contacts/attributes", null, "GET");
  const have = new Set(((res && res.attributes) || []).map((a) => a.name));
  for (const [name, type] of Object.entries(WEB_ATTRIBUTES)) {
    if (!have.has(name)) await brevo(`/contacts/attributes/normal/${name}`, { type }).catch((e) => console.error(e.message));
  }
}
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

function experienceType(form, d) {
  if (form === "oie-events") return ["Event", clean(d.event_type)].filter(Boolean).join(" · ");
  if (form === "oie-tailor-made") return ["Tailor Made", clean(d.interests)].filter(Boolean).join(" · ");
  if (form === "oie-contact") return clean(d.interests);
  try {
    const stops = JSON.parse(d.payload || "{}").stops || [];
    return [...new Set(stops.map((s) => String(s.line || "").replace("ONE IN ", "")).filter(Boolean))].join(" · ");
  } catch (e) { return ""; }
}

async function saveContact(form, d) {
  let first = clean(d.name), last = clean(d.last_name);
  if (form === "oie-booking") { const p = first.split(/\s+/); first = p.shift() || ""; last = p.join(" "); }
  const optIn = d.marketing === "yes";
  const date = d.date || d.event_date || d.arrival;
  const base = { NOMBRE: first, APELLIDOS: last };
  if (clean(d.hotel)) base.HOTEL_PREFERIDO = clean(d.hotel);
  if (optIn) base.OPT_IN = true; // never set to false here, so an earlier consent is not erased
  const web = {
    WEB_WHATSAPP: clean(d.whatsapp), WEB_FORMULARIO: FORMS[form], WEB_TIPO_EXPERIENCIA: experienceType(form, d),
    WEB_FECHA_EXPERIENCIA: isDate(date) ? date : "", WEB_PERSONAS: Number(d.guests) || "", WEB_IDIOMA: clean(d.lang).slice(0, 2),
    WEB_PAIS: clean(d.country), WEB_CODIGO_AFILIADO: clean(d.ref), WEB_ULTIMA_SOLICITUD: new Date().toISOString().slice(0, 10),
  };
  Object.keys(web).forEach((k) => { if (web[k] === "") delete web[k]; });
  const listIds = [Number(process.env.BREVO_LIST_ID) || 8];
  if (optIn) listIds.push(Number(process.env.BREVO_MARKETING_LIST_ID) || 7);
  const contact = (attributes) => brevo("/contacts", { email: clean(d.email), updateEnabled: true, listIds, attributes });

  try { await ensureAttributes(); } catch (e) { console.error(e.message); }
  try { await contact({ ...base, ...web }); }
  catch (e) { // e.g. an attribute that Brevo rejects: keep at least name, email and list
    if (e.status !== 400) throw e;
    console.error(e.message);
    await contact(base);
  }
  /* Brevo's own WHATSAPP field must be a valid number and unique among contacts, so it goes on its own */
  const wa = clean(d.whatsapp).replace(/[^\d]/g, "");
  if (wa.length >= 7) await brevo("/contacts/" + encodeURIComponent(clean(d.email)) + "?identifierType=email_id", { attributes: { WHATSAPP: "+" + wa } }, "PUT").catch((e) => console.error(e.message));
}

/* ---------- emails ---------- */
function emails(form, d) {
  const lang = String(d.lang || "en").toLowerCase().slice(0, 2);
  const T = { ...COPY.en, ...(COPY[lang] || {}) };
  const name = oneLine(`${clean(d.name)} ${clean(d.last_name)}`), email = clean(d.email);
  const sender = { email: process.env.BREVO_SENDER_EMAIL, name: process.env.BREVO_SENDER_NAME || "One In Experience" };
  const guest = { sender, to: [{ email, name: name || email }], replyTo: { email: sender.email } };
  const team = (process.env.CONCIERGE_EMAIL || "").split(",").map((e) => e.trim()).filter(Boolean).map((e) => ({ email: e }));
  const inner = { sender, to: team, replyTo: { email, name: name || email } };

  if (form === "oie-booking") {
    const params = {
      NAME: name, DATE: d.date || "", START: d.start || "", GUESTS: d.guests || "", HOTEL: d.hotel || "",
      ROUTE: d.route || "", TOTAL: d.total || "", WHATSAPP: d.whatsapp || "", COUNTRY: d.country || "",
      REF: d.ref || "", NOTES: d.notes || "", LANG: lang,
    };
    if (process.env.BREVO_TEMPLATE_CLIENT) Object.assign(guest, { templateId: Number(process.env.BREVO_TEMPLATE_CLIENT), params });
    else Object.assign(guest, {
      subject: T.subject,
      htmlContent: shell(`<p>${esc(T.hello(name))}</p><p>${T.body}</p><h3 style="font-weight:400">${T.route}</h3>${box(d.route)}` +
        (clean(d.hotel) ? `<p style="font-style:italic;color:#5a4636;border-left:3px solid #c9a46a;padding-left:12px">${T.invite}</p>` : "") +
        `<p>${T.sign}</p>`),
    });
    if (process.env.BREVO_TEMPLATE_CONCIERGE) Object.assign(inner, { templateId: Number(process.env.BREVO_TEMPLATE_CONCIERGE), params });
    else Object.assign(inner, {
      subject: `Nueva ruta · ${name} · ${oneLine(d.date)} ${oneLine(d.start)} · ${oneLine(d.total)}`,
      htmlContent: shell(`<p><b>Nueva solicitud desde el route builder</b></p>
        <p>Cliente: ${esc(name)} · ${esc(d.email)} · WhatsApp ${esc(d.whatsapp)} · ${esc(d.country)}<br>
        Hotel / lugar de estadía: ${esc(d.hotel || "—")}<br>${d.instagram ? `Instagram (guest list): ${esc(d.instagram)}<br>` : ""}Código: ${esc(d.ref || "—")} · Idioma: ${esc(lang)}</p>${box(d.route)}
        <p>Notas: ${esc(d.notes || "—")}</p>`),
    });
  } else {
    const label = FORMS[form], text = form === "oie-contact" ? "" : d.summary;
    Object.assign(guest, {
      subject: T.reqSubject,
      htmlContent: shell(`<p>${esc(T.hello(clean(d.name) || name))}</p><p>${form === "oie-contact" ? T.contactBody : T.reqBody}</p>${clean(text) ? box(text) : ""}<p>${T.sign}</p>`),
    });
    Object.assign(inner, {
      subject: `Nueva solicitud ${label} · ${name} · ${oneLine(d.event_date || d.arrival)}`,
      htmlContent: shell(`<p><b>Nueva solicitud desde el formulario ${esc(label)}</b></p><p>${esc(name)} · ${esc(email)}${d.whatsapp ? ` · Tel./WhatsApp ${esc(d.whatsapp)}` : ""}${d.interests ? `<br>${esc(d.interests)}` : ""}</p>${clean(text) ? box(text) : ""}<p>Página: ${esc(d.page || "")}</p>`),
    });
  }
  return team.length ? [guest, inner] : [guest];
}

exports.handler = async (event) => {
  let payload;
  try { payload = JSON.parse(event.body).payload; } catch (e) { return { statusCode: 400, body: "bad body" }; }
  const form = payload && payload.form_name;
  if (!FORMS[form]) return { statusCode: 200, body: "ignored" };
  if (!process.env.BREVO_API_KEY || !process.env.BREVO_SENDER_EMAIL) {
    console.error("Missing BREVO_API_KEY / BREVO_SENDER_EMAIL");
    return { statusCode: 200, body: "brevo not configured" };
  }
  const d = payload.data || {};
  if (!/^\S+@\S+\.\S+$/.test(clean(d.email))) { console.error(`${form}: no valid email`); return { statusCode: 200, body: "no email" }; }
  const results = await Promise.allSettled([saveContact(form, d), ...emails(form, d).map((m) => brevo("/smtp/email", m))]);
  const failed = results.filter((r) => r.status === "rejected");
  failed.forEach((r) => console.error(r.reason && r.reason.message));
  console.log(`${form}: ${results.length - failed.length}/${results.length} Brevo tasks ok`);
  return { statusCode: 200, body: failed.length ? "partial" : "ok" };
};
