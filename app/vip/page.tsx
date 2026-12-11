import type { Metadata } from "next";
import Link from "next/link";
import TokenAction from "@/components/TokenAction";

export const metadata: Metadata = {
  title: "VIP-klubben",
  description: "Les Petit Bulles VIP-klubb: särskilda erbjudanden på provningar, delikatesser och rabatter. Medlemskap på inbjudan.",
};

export default async function Vip({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <section className="wrap-narrow page-hero">
      <p className="eyebrow">VIP-klubben</p>
      <h1 className="h-l">{t ? "Välkommen in i VIP-klubben" : "Les Petit Bulles VIP-klubb"}</h1>
      <p className="lead">
        Som VIP får du förtur och särskilda erbjudanden på provningar, smakbitar av nyheter i deli-disken och rabatter som bara går till
        klubben. Medlemskapet är gratis och du kan gå ur när du vill.
      </p>
      {t ? (
        <>
          <p className="small" style={{ marginTop: 20 }}>
            Genom att tacka ja godkänner du att vi mejlar dig VIP-erbjudanden och vårt nyhetsbrev, och bekräftar att du har fyllt 25 år.{" "}
            <Link href="/villkor#nyhetsbrev">Så hanterar vi dina uppgifter</Link>.
          </p>
          <div style={{ marginTop: 20 }}>
            <TokenAction t={t} endpoint="/api/vip" button="Ja, jag vill vara med" done="Du är nu med i VIP-klubben. Ett välkomstmejl är på väg." pixel={{ event: "CompleteRegistration", name: "VIP-klubben" }} />
          </div>
        </>
      ) : (
        <div className="panel" style={{ marginTop: 32 }}>
          <p style={{ margin: 0 }}>
            VIP-klubben är på inbjudan. Fråga Josefin nästa gång du är hos oss i Lindens Galleria. Under tiden kan du{" "}
            <Link href="/nyhetsbrev">anmäla dig till nyhetsbrevet</Link>, så missar du inga nyheter.
          </p>
        </div>
      )}
    </section>
  );
}
