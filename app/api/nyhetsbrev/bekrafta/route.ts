import { NextResponse } from "next/server";
import { NEWS_CONSENT, findByToken, sendWelcome, syncToResend, update, type Subscriber } from "@/lib/subscribers";

// Personen klickade på länken i bekräftelsemejlet och tryckte på knappen.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const result = await update<{ s: Subscriber; isNew: boolean } | null>((list) => {
    const s = findByToken(list, body?.t);
    if (!s) return null;
    const isNew = s.status !== "active";
    if (isNew) {
      s.status = "active";
      s.confirmedAt = new Date().toISOString();
      s.unsubscribedAt = undefined;
      s.consent = NEWS_CONSENT;
    }
    return { s: { ...s }, isNew };
  });
  if (!result) return NextResponse.json({ error: "Länken fungerar inte längre. Anmäl dig gärna igen." }, { status: 404 });
  if (result.isNew) {
    await sendWelcome(result.s);
    await syncToResend(result.s);
  }
  return NextResponse.json({ ok: true, name: result.s.name ?? "" });
}
