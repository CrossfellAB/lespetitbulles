import { promises as fs } from "fs";
import path from "path";
import { BlobNotFoundError, del, get, list, put } from "@vercel/blob";
import { site } from "@/content/site";
import { sendMail } from "@/lib/mail";
import { siteUrl } from "@/lib/url";

// Kundlistan: nyhetsbrevet och VIP-klubben.
// Listan innehåller e-postadresser och får därför aldrig ligga i den publika Blob-lagringen.
// På Vercel sparas den i en egen, privat Blob-lagring (KUNDLISTA_READ_WRITE_TOKEN).
// Lokalt, utan nyckel, i .data/subs/ så att allt går att testa.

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

// Varje kund sparas som en egen fil (private/subs/<nyckel>.json). En gemensam listfil fungerade inte:
// Blob-lagringen kan ge en äldre version av en fil som just skrivits över, och då vägrade den spara.
const LEGACY = "private/subscribers.json";
const PREFIX = "private/subs/";
const localDir = path.join(process.cwd(), ".data", "subs");
const token = () => process.env.KUNDLISTA_READ_WRITE_TOKEN;
export const doubleOptIn = () => process.env.NEWSLETTER_DOUBLE_OPT_IN === "1";
export const listConfigured = () => !!token() || process.env.VERCEL !== "1";

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 200;
export const normEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 200) : "");
const now = () => new Date().toISOString();

function randomId(bytes = 16) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function fileKey(email: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)));
  return Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function readBlob(pathname: string): Promise<unknown | null> {
  const res = await get(pathname, { access: "private", token: token()!, useCache: false }).catch((e: unknown) => {
    if (e instanceof BlobNotFoundError) return null;
    throw e;
  });
  if (!res || res.statusCode !== 200) return null;
  return JSON.parse(await new Response(res.stream).text());
}

async function writeOne(s: Subscriber) {
  const name = `${await fileKey(s.email)}.json`;
  const body = JSON.stringify(s);
  if (token()) {
    await put(PREFIX + name, body, { access: "private", token: token()!, addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
  } else {
    await fs.mkdir(localDir, { recursive: true });
    await fs.writeFile(path.join(localDir, name), body);
  }
}

async function deleteOne(s: Subscriber) {
  const name = `${await fileKey(s.email)}.json`;
  if (token()) await del(PREFIX + name, { token: token()! });
  else await fs.rm(path.join(localDir, name), { force: true });
}

// Flyttar en gammal gemensam listfil till en fil per kund, en gång.
async function migrateLegacy() {
  if (!token()) return;
  const data = await readBlob(LEGACY);
  if (!Array.isArray(data)) return;
  await Promise.all((data as Subscriber[]).map(writeOne));
  await del(LEGACY, { token: token()! });
}

async function load(): Promise<Subscriber[]> {
  if (token()) {
    await migrateLegacy();
    const paths: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: PREFIX, token: token()!, cursor, limit: 1000 });
      paths.push(...page.blobs.map((b) => b.pathname));
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    const out: Subscriber[] = [];
    for (let i = 0; i < paths.length; i += 25) {
      const chunk = await Promise.all(paths.slice(i, i + 25).map(readBlob));
      for (const x of chunk) if (x && typeof x === "object") out.push(x as Subscriber);
    }
    return out;
  }
  if (process.env.VERCEL === "1") throw new Error("Kundlistan saknar lagring (KUNDLISTA_READ_WRITE_TOKEN).");
  try {
    const names = await fs.readdir(localDir);
    return Promise.all(names.map(async (n) => JSON.parse(await fs.readFile(path.join(localDir, n), "utf8")) as Subscriber));
  } catch {
    return [];
  }
}

// Läser listan, låter fn ändra den och sparar bara de kunder som ändrats, lagts till eller tagits bort.
export async function update<T>(fn: (list: Subscriber[]) => T): Promise<T> {
  const list = await load();
  const before = new Map(list.map((s) => [s.id, JSON.stringify(s)]));
  const byId = new Map(list.map((s) => [s.id, s]));
  const result = fn(list);
  const after = new Set(list.map((s) => s.id));
  for (const s of list) if (before.get(s.id) !== JSON.stringify(s)) await writeOne(s);
  for (const [id, s] of byId) if (!after.has(id)) await deleteOne(s);
  return result;
}

export async function allSubscribers() {
  return load();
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
