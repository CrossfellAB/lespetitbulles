import NewsletterForm from "@/components/NewsletterForm";

// Stor anmälningsruta till nyhetsbrevet som ligger mellan två sektioner.
// När den finns på sidan döljs den mindre rutan i sidfoten (se .nl-band i globals.css).
export default function NewsletterBand({
  title = "Det godaste ur disken. Först i din inkorg.",
  text = "Nya ostar och chark, delikatesser vi hittat, champagne att prova och inbjudningar till Josefins provningar. Ett mejl när det finns något värt att berätta.",
}: { title?: string; text?: string }) {
  return (
    <section className="nl-band-wrap" aria-label="Nyhetsbrev">
      <div className="wrap">
        <div className="nl-band">
          <div className="nl-band-text">
            <p className="eyebrow">Nyhetsbrev</p>
            <h2>{title}</h2>
            <p>{text} Avregistrera dig när du vill.</p>
          </div>
          <NewsletterForm source="band" askName button="Ja, det vill jag ha" />
        </div>
      </div>
    </section>
  );
}
