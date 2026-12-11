import { NextResponse } from "next/server";
import { sameOrigin } from "@/lib/admin/guard";
import { mailConfigured } from "@/lib/mail";
import { SOURCES, isEmail, listConfigured, newSubscriber, normEmail, sendConfirm, update, type Subscriber } from "@/lib/subscribers";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// Anmälan till nyhetsbrevet. Personen får ett mejl och blir prenumerant först när hen klickar på länken (dubbel opt-in).
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "Ogiltig förfrågan." }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Ogiltig förfrågan." }, { status: 400 });
  if (clean(body.website, 100)) return NextResponse.json({ ok: true }); // skräppostfälla

  const email = normEmail(body.email);
  const name = clean(body.name, 60);
  const source = clean(body.source, 20) in SOURCES && body.source !== "admin" ? clean(body.source, 20) : "nyhetsbrev";
  if (!isEmail(email)) return NextResponse.json({ error: "Skriv en giltig e-postadress." }, { status: 400 });
  if (body.consent !== true) return NextResponse.json({ error: "Kryssa i rutan för att godkänna utskicken och bekräfta att du fyllt 25 år." }, { status: 400 });
  if (!mailConfigured() || !listConfigured()) return NextResponse.json({ error: "Anmälan är inte igång ännu. Fråga oss i butiken!" }, { status: 503 });

  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const toMail = await update<Subscriber | null>((list) => {
    let s = list.find((x) => x.email === email);
    if (s?.status === "active") return null; // redan med, inget mer behövs
    if (s && s.lastMailAt && s.lastMailAt > tenMinAgo) return null; // nyss skickat, skicka inte igen
    if (!s) {
      if (list.length >= 20000) throw new Error("Listan är full.");
      s = newSubscriber(email, source, name);
      list.push(s);
    } else {
      s.status = "pending";
      if (name) s.name = name;
    }
    s.lastMailAt = new Date().toISOString();
    return { ...s };
  });

  if (toMail && !(await sendConfirm(toMail))) {
    return NextResponse.json({ error: "Det gick inte att skicka bekräftelsemejlet just nu. Försök igen om en stund." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
