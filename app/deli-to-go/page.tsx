import type { Metadata } from "next";
import DeliOrder from "@/components/DeliOrder";
import { deliSettings, featuredItems, fredagsladan, mellanladan, pickupHoursText, storaladan } from "@/content/deli";
import { site } from "@/content/site";
import { activeSitePause, closedNotes, closedVariantIds, deviatingDaysText, getPickupDays } from "@/lib/pickup";
import NewsletterBand from "@/components/NewsletterBand";
import { getDeli } from "@/lib/store";

export const metadata: Metadata = {
  title: "Deli To-Go",
  description: `Lilla lådan (Fredagslådan) ${fredagsladan.variants[0].priceSek} kr, Mellanlådan ${mellanladan.variants[0].priceSek} kr, Stora lådan ${storaladan.variants[0].priceSek} kr, Ostpåsen, ostar i bit och tillbehör. Beställ och betala här, hämta i Lindens Galleria, Norrköping.`,
};
export const dynamic = "force-dynamic";

export default async function DeliToGo({ searchParams }: { searchParams: Promise<{ avbruten?: string }> }) {
  const { avbruten } = await searchParams;
  const days = getPickupDays();
  const deviating = deviatingDaysText();
  const { cheeses, extras } = await getDeli();
  // Under en paus för hela Deli To-Go stängs alla varor, även ostar och tillbehör från /admin.
  const pause = activeSitePause();
  const allIds = [...featuredItems, ...cheeses, ...extras].flatMap((i) => i.variants.map((v) => v.id));
  const closedIds = pause ? allIds : closedVariantIds();
  const notes = pause ? Object.fromEntries(allIds.map((id) => [id, pause.label])) : closedNotes();
  return (
    <>
      <section className="wrap page-hero center">
        <p className="eyebrow">Beställ, betala, hämta</p>
        <h1 className="h-xl">Deli To-Go</h1>
        <p className="lead">
          Välj det du vill ha, betala här på sidan och hämta i butiken i {site.address.line1}. Vi packar din beställning på en timme. Mellanlådan och Stora lådan beställer du senast kl. 19 dagen innan.
        </p>
        {pause && (
          <div className="alert alert-err" role="status" style={{ maxWidth: 640, margin: "18px auto 0" }}>
            {pause.note}
          </div>
        )}
        <div className="ticket-facts deli-facts">
          <div><b>Hämta</b>{pickupHoursText.map((o) => `${o.days.toLowerCase()} ${o.hours}`).join(", ")}{deviating && <><br />Avvikande: {deviating}</>}</div>
          <div><b>Redo</b>en timme efter beställning, Mellanlådan och Stora lådan tidigast dagen efter</div>
          <div><b>Betala</b>kort, Swish via Klarna, Apple &amp; Google Pay</div>
        </div>
      </section>
      <section className="section-tight">
        <div className="wrap" style={{ maxWidth: 1180 }}>
          <DeliOrder
            featured={featuredItems}
            cheeses={cheeses}
            extras={extras}
            days={days}
            closedIds={closedIds}
            closedNotes={notes}
            maxPerLine={deliSettings.maxPerLine}
            cancelled={avbruten !== undefined}
          />
        </div>
      </section>
      <NewsletterBand />
    </>
  );
}
