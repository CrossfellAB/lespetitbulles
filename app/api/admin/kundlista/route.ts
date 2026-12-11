import { NextResponse } from "next/server";
import { guard } from "@/lib/admin/guard";
import { mailConfigured } from "@/lib/mail";
import {
  SOURCES, allSubscribers, isEmail, listConfigured, newSubscriber, normEmail, sendConfirm, sendVipInvite, syncToResend, update, type Subscriber,
} from "@/lib/subscribers";

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

// Det Josefin ser: allt utom den hemliga länknyckeln.
const view = (list: Subscriber[]) =>
  list.map(({ token: _t, ...s }) => s).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

const csvCell = (v: string) => (/[";\n,]/.test(v) || /^[=+\-@]/.test(v) ? `"${v.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : v);

export async function GET(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  if (!listConfigured()) return NextResponse.json({ error: "Kundlistan har ingen lagring ännu (KUNDLISTA_READ_WRITE_TOKEN saknas i Vercel)." }, { status: 503 });
  const list = await allSubscribers();
  if (new URL(req.url).searchParams.get("format") === "csv") {
    // Bara de som får mejl: aktiva prenumeranter och VIP-medlemmar.
    const rows = list.filter((s) => s.status === "active");
    const lines = [
      "email,first_name,vip,kalla,bekraftad",
      ...rows.map((s) => [s.email, s.name ?? "", s.vip === "member" ? "ja" : "nej", SOURCES[s.source] ?? s.source, (s.confirmedAt ?? "").slice(0, 10)].map(csvCell).join(",")),
    ];
    return new NextResponse("﻿" + lines.join("\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="lpb-kundlista-${new Date().toISOString().slice(0, 10)}.csv"` },
    });
  }
  return NextResponse.json({ subscribers: view(list), mail: mailConfigured() });
}

// Åtgärder från admin: bjud in till VIP, skicka anmälan till nyhetsbrevet, skicka igen, ta bort VIP, anteckning, radera.
export async function POST(req: Request) {
  const denied = await guard(req);
  if (denied) return denied;
  if (!listConfigured()) return NextResponse.json({ error: "Kundlistan har ingen lagring ännu." }, { status: 503 });
  const body = await req.json().catch(() => null);
  const action = clean(body?.action, 20);
  const id = clean(body?.id, 40);

  if (action === "invite" || action === "news") {
    const email = normEmail(body?.email);
    const name = clean(body?.name, 60);
    const note = clean(body?.note, 200);
    if (!isEmail(email)) return NextResponse.json({ error: "Skriv en giltig e-postadress." }, { status: 400 });
    if (!mailConfigured()) return NextResponse.json({ error: "Mejl är inte inkopplat (RESEND_API_KEY saknas)." }, { status: 503 });
    const res = await update<{ s: Subscriber; skip?: string }>((list) => {
      let s = list.find((x) => x.email === email);
      if (!s) {
        s = newSubscriber(email, "admin", name);
        list.push(s);
      }
      if (name) s.name = name;
      if (note) s.note = note;
      if (action === "invite") {
        if (s.vip === "member") return { s: { ...s }, skip: `${email} är redan VIP.` };
        s.vip = "invited";
        s.vipInvitedAt = new Date().toISOString();
      } else {
        if (s.status === "active") return { s: { ...s }, skip: `${email} får redan nyhetsbrevet.` };
        s.status = "pending";
      }
      s.lastMailAt = new Date().toISOString();
      return { s: { ...s } };
    });
    if (!res.skip) {
      const ok = action === "invite" ? await sendVipInvite(res.s) : await sendConfirm(res.s);
      if (!ok) return NextResponse.json({ error: "Personen är sparad men mejlet gick inte iväg. Prova Skicka igen om en stund." }, { status: 502 });
    }
    return NextResponse.json({
      ok: true,
      message: res.skip ?? (action === "invite" ? `VIP-inbjudan är skickad till ${email}.` : `Ett mejl att bekräfta anmälan är skickat till ${email}.`),
      subscribers: view(await allSubscribers()),
    });
  }

  if (action === "resend") {
    const s = (await allSubscribers()).find((x) => x.id === id);
    if (!s) return NextResponse.json({ error: "Hittar inte personen." }, { status: 404 });
    const ok = s.vip === "invited" ? await sendVipInvite(s) : s.status === "pending" ? await sendConfirm(s) : null;
    if (ok === null) return NextResponse.json({ error: "Det finns inget att skicka igen för den här personen." }, { status: 400 });
    if (!ok) return NextResponse.json({ error: "Mejlet gick inte iväg. Försök igen om en stund." }, { status: 502 });
    await update((list) => { const x = list.find((y) => y.id === id); if (x) x.lastMailAt = new Date().toISOString(); });
    return NextResponse.json({ ok: true, message: `Mejlet är skickat igen till ${s.email}.`, subscribers: view(await allSubscribers()) });
  }

  if (action === "vip-remove" || action === "note" || action === "delete") {
    const s = await update<Subscriber | null>((list) => {
      const i = list.findIndex((x) => x.id === id);
      if (i < 0) return null;
      const x = list[i];
      if (action === "delete") list.splice(i, 1);
      else if (action === "note") x.note = clean(body?.note, 200) || undefined;
      else x.vip = "none";
      return { ...x };
    });
    if (!s) return NextResponse.json({ error: "Hittar inte personen." }, { status: 404 });
    if (action === "delete") await syncToResend({ ...s, status: "unsubscribed", vip: "none" });
    if (action === "vip-remove") await syncToResend(s);
    const message = action === "delete" ? `${s.email} är borttagen från listan.` : action === "note" ? "Anteckningen är sparad." : `${s.email} är inte längre VIP (men får fortfarande nyhetsbrevet om hen är med där).`;
    return NextResponse.json({ ok: true, message, subscribers: view(await allSubscribers()) });
  }

  return NextResponse.json({ error: "Okänd åtgärd." }, { status: 400 });
}
