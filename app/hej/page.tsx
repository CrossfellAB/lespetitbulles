import type { Metadata } from "next";
import NewsletterForm from "@/components/NewsletterForm";

// Sidan bakom QR-koderna i butiken och baren. Med ?ipad=1 används den på iPaden vid kassan.
export const metadata: Metadata = { title: "Välkommen!", robots: { index: false } };

export default async function Hej({ searchParams }: { searchParams: Promise<{ ipad?: string }> }) {
  const ipad = (await searchParams).ipad === "1";
  return (
    <section className="wrap-narrow page-hero hej">
      <p className="eyebrow">Tack för besöket!</p>
      <h1 className="h-l">Vill du veta när det kommer nytt i disken?</h1>
      <p className="lead">
        Nya ostar, chark och delikatesser, champagne att prova och inbjudningar till våra provningar. Skriv in din e-post så hör vi av
        oss när det finns något gott att berätta.
      </p>
      <div className="panel" style={{ marginTop: 28 }}>
        <NewsletterForm source={ipad ? "ipad" : "butik"} askName kiosk={ipad} button="Ja, håll mig uppdaterad" />
      </div>
    </section>
  );
}
