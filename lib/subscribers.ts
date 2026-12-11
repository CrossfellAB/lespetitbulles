import { promises as fs } from "fs";
import path from "path";
import { BlobNotFoundError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { site } from "@/content/site";
import { sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/url";

// Kundlistan: nyhetsbrevet och VIP-klubben.
// Listan innehåller e-postadresser och får därför aldrig ligga i den publika Blob-lagringen.
// På Vercel sparas den i en egen, privat Blob-lagring (KUNDLISTA_READ_WRITE_TOKEN).
// Lokalt, utan nyckel, i .data/subscribers.json så att allt går att testa.

export type Status = "pending" | "active" | "unsubscribed";
export type Vip = "none" | "invited" | "member";

export type Subscriber = {
  id: string;
  email: string;
  name?: string;
  status: Status; // nyhetsbrevet: väntar på bekräftelse, aktiv eller avregistrerad
  vip: Vip;
  source: string; // var personen anmälde sig: sidfot, nyhetsbrev, butik, ipad, admin
  note?: string; // Josefins anteckning, syns bara i admin
  token: string; // hemlig nyckel i länkarna för bekräfta, VIP och avregistrera
  createdAt: string;
  confirmedAt?: string;
  vipInvitedAt?: string;
  vipJoinedAt?: string;
  unsubscribedAt?: string;
  lastMailAt?: string;
  consent?: string; // texten personen godkände, sparas som bevis
};

export const SOURCES: Record<string, string> = {
  sidfot: "Hemsidan (sidfoten)",
  band: "Hemsidan (rutan på sidan)",
  nyhetsbrev: "Hemsidan (nyhetsbrevssidan)",
  butik: "Butiken (QR-kod)",
  ipad: "Butiken (iPad)",
  admin: "Inbjuden av Josefin",
};

export const NEWS_CONSENT =
  "Jag vill få nyhetsbrev från Les Petit Bulles med nyheter om ost, chark, delikatesser, champagne, provningar och erbjudanden. Jag har fyllt 25 år.";
export const VIP_CONSENT =
  "Jag vill vara med i Les Petit Bulles VIP-klubb och få inbjudningar och erbjudanden på provningar, delikatesser och rabatter via e-post. Jag har fyllt 25 år.";

const FILE = "private/subscribers.json";
const localFile = path.join(process.cwd(), ".data", "subscribers.json");
const token = () => process.env.KUNDLISTA_READ_WRITE_TOKEN;
export const listConfigured = () => !!token() || process.env.VERCEL !== "1";

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 200;
export const normEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 200) : "");
const now = () => new Date().toISOString();

function randomId(bytes = 16) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function load(): Promise<{ list: Subscriber[]; etag?: string }> {
  const t = token();
  if (t) {
    const res = await get(FILE, { access: "private", token: t, useCache: false }).catch((e: unknown) => {
      if (e instanceof BlobNotFoundError) return null;
      throw e;
    });
    if (!res || res.statusCode !== 200) return { list: [] };
    const data = JSON.parse(await new Response(res.stream).text());
    return { list: Array.isArray(data) ? data : [], etag: res.blob.etag };
  }
  if (process.env.VERCEL === "1") throw new Error("Kundlistan saknar lagring (KUNDLISTA_READ_WRITE_TOKEN).");
  try {
    return { list: JSON.parse(await fs.readFile(localFile, "utf8")) };
  } catch {
    return { list: [] };
  }
}

async function save(list: Subscriber[], etag?: string) {
  const body = JSON.stringify(list, null, 1);
  const t = token();
  if (t) {
    await put(FILE, body, {
      access: "private",
      token: t,
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      ...(etag ? { ifMatch: etag } : {}),
    });
    return;
  }
  await fs.mkdir(path.dirname(localFile), { recursive: true });
  await fs.writeFile(localFile, body);
}

// Läser, ändrar och sparar listan. Om två ändringar sker samtidigt görs den senare om.
export async function update<T>(fn: (list: Subscriber[]) => T): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const { list, etag } = await load();
    const result = fn(list);
    try {
      await save(list, etag);
      return result;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError && attempt < 4) continue;
      throw e;
    }
  }
}

export async function allSubscribers() {
  return (await load()).list;
}

export function newSubscriber(email: string, source: string, name?: string): Subscriber {
  return { id: randomId(8), email, name: name || undefined, status: "pending", vip: "none", source, token: randomId(), createdAt: now() };
}

export const findByToken = (list: Subscriber[], t: unknown) =>
  typeof t === "string" && /^[a-f0-9]{32}$/.test(t) ? list.find((s) => s.token === t) : undefined;

// ---------- Mejl ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export const link = (p: string, s: Subscriber) => `${siteUrl()}${p}?t=${s.token}`;

function layout(opts: { greeting: string; paragraphs: string[]; button?: { label: string; url: string }; after?: string[]; unsubscribe?: string }) {
  const p = (t: string) => `<p style="margin:0 0 16px;font:16px/1.55 Georgia,serif;color:#2a231c">${esc(t)}</p>`;
  const html = `<!DOCTYPE html><html lang="sv"><body style="margin:0;background:#efe7da;padding:24px 12px">
<div style="max-width:560px;margin:0 auto;background:#faf5ec;border-radius:18px;padding:32px 28px">
<p style="margin:0 0 20px;font:600 12px/1 Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:#b5603a">Les Petit Bulles</p>
${p(opts.greeting)}${opts.paragraphs.map(p).join("")}
${opts.button ? `<p style="margin:24px 0"><a href="${esc(opts.button.url)}" style="display:inline-block;background:#74263a;color:#faf5ec;text-decoration:none;font:600 16px Arial,sans-serif;padding:14px 26px;border-radius:999px">${esc(opts.button.label)}</a></p>` : ""}
${(opts.after ?? []).map(p).join("")}
<p style="margin:24px 0 0;font:14px/1.5 Arial,sans-serif;color:#7a6650">Josefin<br>Les Petit Bulles · Champagnebar &amp; deli · ${esc(site.address.line1)}, ${esc(site.address.city)}<br>${esc(site.phone)}</p>
${opts.unsubscribe ? `<p style="margin:16px 0 0;font:12px/1.5 Arial,sans-serif;color:#7a6650">Vill du inte längre få mejl från oss? <a href="${esc(opts.unsubscribe)}" style="color:#7a6650">Avregistrera dig här</a>.</p>` : ""}
</div></body></html>`;
  const text = [
    opts.greeting,
    "",
    ...opts.paragraphs.flatMap((t) => [t, ""]),
    ...(opts.button ? [`${opts.button.label}: ${opts.button.url}`, ""] : []),
    ...(opts.after ?? []).flatMap((t) => [t, ""]),
    `Josefin`,
    `Les Petit Bulles · Champagnebar & deli · ${site.address.line1}, ${site.address.city} · ${site.phone}`,
    ...(opts.unsubscribe ? ["", `Avregistrera dig: ${opts.unsubscribe}`] : []),
  ].join("\n");
  return { html, text };
}

const hello = (s: Subscriber) => (s.name ? `Hej ${s.name.split(" ")[0]}!` : "Hej!");
const unsubHeaders = (s: Subscriber) => ({ "List-Unsubscribe": `<${link("/avregistrera", s)}>` });

export function sendConfirm(s: Subscriber) {
  const m = layout({
    greeting: hello(s),
    paragraphs: [
      "Tack för att du vill få vårt nyhetsbrev! Klicka på knappen för att bekräfta din e-postadress.",
      "Sedan får du nyheter om ostar, chark och delikatesser på hyllan, champagne, provningar och erbjudanden från Les Petit Bulles.",
    ],
    button: { label: "Ja, bekräfta min anmälan", url: link("/nyhetsbrev/bekrafta", s) },
    after: ["Har du inte anmält dig? Då kan du bortse från det här mejlet, så hör vi inte av oss igen."],
  });
  return sendMail({ to: s.email, subject: "Bekräfta din anmälan till Les Petit Bulles nyhetsbrev", ...m });
}

export function sendWelcome(s: Subscriber) {
  const m = layout({
    greeting: hello(s),
    paragraphs: [
      "Välkommen! Nu är du med på Les Petit Bulles nyhetsbrev.",
      "Vi hör av oss när det kommer nya ostar och delikatesser på hyllan, när vi har provningar och event, och när vi har erbjudanden. Inte för ofta, bara när det finns något värt att berätta.",
      "Välkommen in till oss i Lindens Galleria!",
    ],
    unsubscribe: link("/avregistrera", s),
  });
  return sendMail({ to: s.email, subject: "Välkommen till Les Petit Bulles", ...m, headers: unsubHeaders(s) });
}

export function sendVipInvite(s: Subscriber) {
  const m = layout({
    greeting: hello(s),
    paragraphs: [
      "Jag vill bjuda in dig till Les Petit Bulles VIP-klubb.",
      "Som VIP får du förtur och särskilda erbjudanden på provningar, smakbitar av nyheter på hyllan och rabatter som bara går till klubben.",
      "Klicka på knappen om du vill vara med. Det är gratis och du kan gå ur när du vill.",
    ],
    button: { label: "Ja, jag vill vara med", url: link("/vip", s) },
    after: ["Vill du inte vara med behöver du inte göra något."],
  });
  return sendMail({ to: s.email, subject: "Du är inbjuden till Les Petit Bulles VIP-klubb", ...m });
}

export function sendVipWelcome(s: Subscriber) {
  const m = layout({
    greeting: hello(s),
    paragraphs: [
      "Välkommen till Les Petit Bulles VIP-klubb!",
      "Du får våra VIP-erbjudanden på provningar, delikatesser och rabatter först, direkt i mejlen. Säg gärna att du är VIP när du kommer in, så hälsar vi extra varmt.",
    ],
    unsubscribe: link("/avregistrera", s),
  });
  return sendMail({ to: s.email, subject: "Välkommen till VIP-klubben", ...m, headers: unsubHeaders(s) });
}

// ---------- Valfri koppling till Resend (för utskick) ----------
// Med RESEND_AUDIENCE_NYHETSBREV och RESEND_AUDIENCE_VIP läggs bekräftade personer in i
// Resends kontaktlistor, så att Josefin kan göra utskick med Resend Broadcasts.
// Fel loggas bara: kundlistan här är alltid huvudregistret.

async function resend(pathname: string, method: string, body: unknown) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    const res = await fetch(`https://api.resend.com${pathname}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok && !(method === "POST" && res.status === 409)) console.error("Resend contacts", method, pathname, res.status, await res.text());
  } catch (e) {
    console.error("Resend contacts", e);
  }
}

export async function syncToResend(s: Subscriber) {
  const lists = [
    [process.env.RESEND_AUDIENCE_NYHETSBREV, s.status === "active" || s.vip === "member"],
    [process.env.RESEND_AUDIENCE_VIP, s.vip === "member"],
  ] as const;
  for (const [audience, on] of lists) {
    if (!audience) continue;
    const base = `/audiences/${encodeURIComponent(audience)}/contacts`;
    if (on) {
      await resend(base, "POST", { email: s.email, first_name: s.name || undefined, unsubscribed: false });
      await resend(`${base}/${encodeURIComponent(s.email)}`, "PATCH", { first_name: s.name || undefined, unsubscribed: false });
    } else {
      await resend(`${base}/${encodeURIComponent(s.email)}`, "PATCH", { unsubscribed: true });
    }
  }
}
