import { NextResponse } from "next/server";
import { VIP_CONSENT, findByToken, sendVipWelcome, syncToResend, update, type Subscriber } from "@/lib/subscribers";

// Personen tackade ja till Josefins VIP-inbjudan. Det räknas också som ja till nyhetsbrevet.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const result = await update<{ s: Subscriber; isNew: boolean } | "not-invited" | null>((list) => {
    const s = findByToken(list, body?.t);
    if (!s) return null;
    if (s.vip === "none") return "not-invited";
    const isNew = s.vip !== "member" || s.status !== "active";
    if (isNew) {
      const t = new Date().toISOString();
      s.vip = "member";
      s.vipJoinedAt = s.vipJoinedAt ?? t;
      if (s.status !== "active") s.confirmedAt = t;
      s.status = "active";
      s.unsubscribedAt = undefined;
      s.consent = VIP_CONSENT;
    }
    return { s: { ...s }, isNew };
  });
  if (!result) return NextResponse.json({ error: "Länken fungerar inte längre. Hör av dig till Josefin så skickar hon en ny." }, { status: 404 });
  if (result === "not-invited") return NextResponse.json({ error: "VIP-klubben är på inbjudan. Fråga Josefin nästa gång du är i butiken!" }, { status: 403 });
  if (result.isNew) {
    await sendVipWelcome(result.s);
    await syncToResend(result.s);
  }
  return NextResponse.json({ ok: true, name: result.s.name ?? "" });
}
