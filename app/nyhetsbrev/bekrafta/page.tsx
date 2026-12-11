import type { Metadata } from "next";
import TokenAction from "@/components/TokenAction";

export const metadata: Metadata = { title: "Bekräfta din anmälan", robots: { index: false } };

export default async function Bekrafta({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t = "" } = await searchParams;
  return (
    <section className="wrap-narrow page-hero">
      <p className="eyebrow">Nyhetsbrev</p>
      <h1 className="h-l">Bekräfta din anmälan</h1>
      <p className="lead">Ett klick till, så är du med och får nyheter om ost, chark, delikatesser, champagne och provningar från Les Petit Bulles.</p>
      <div style={{ marginTop: 28 }}>
        <TokenAction
          t={t}
          endpoint="/api/nyhetsbrev/bekrafta"
          button="Ja, jag vill ha nyhetsbrevet"
          done="Nu är du med. Ett välkomstmejl är på väg."
          pixel={{ event: "CompleteRegistration", name: "Nyhetsbrev" }}
        />
      </div>
    </section>
  );
}
