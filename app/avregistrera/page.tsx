import type { Metadata } from "next";
import TokenAction from "@/components/TokenAction";

export const metadata: Metadata = { title: "Avregistrera", robots: { index: false } };

export default async function Avregistrera({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  return (
    <section className="wrap-narrow page-hero">
      <p className="eyebrow">Nyhetsbrev</p>
      <h1 className="h-l">Avregistrera dig</h1>
      <p className="lead">Tryck på knappen så får du inga fler nyhetsbrev eller VIP-erbjudanden från oss.</p>
      <div style={{ marginTop: 28 }}>
        <TokenAction t={t} endpoint="/api/avregistrera" button="Avregistrera mig" done="Du är avregistrerad och får inga fler utskick. Välkommen tillbaka när du vill!" danger />
      </div>
    </section>
  );
}
