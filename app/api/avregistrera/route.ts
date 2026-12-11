import { NextResponse } from "next/server";
import { findByToken, syncToResend, update, type Subscriber } from "@/lib/subscribers";

// Avregistrering från nyhetsbrevet och VIP-klubben. Adressen sparas som avregistrerad
// så att den inte får fler utskick. Vill personen bli helt borttagen gör Josefin det i admin.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const s = await update<Subscriber | null>((list) => {
    const s = findByToken(list, body?.t);
    if (!s) return null;
    s.status = "unsubscribed";
    s.vip = "none";
    s.unsubscribedAt = new Date().toISOString();
    return { ...s };
  });
  if (!s) return NextResponse.json({ error: "Länken fungerar inte längre. Mejla oss så tar vi bort dig." }, { status: 404 });
  await syncToResend(s);
  return NextResponse.json({ ok: true });
}
