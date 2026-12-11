import type { Metadata } from "next";
import Link from "next/link";
import NewsletterForm from "@/components/NewsletterForm";

export const metadata: Metadata = {
  title: "Nyhetsbrev",
  description: "Få nyheter från Les Petit Bulles: nya ostar och delikatesser på hyllan, chark, champagne, provningar och erbjudanden.",
};

export default function Nyhetsbrev() {
  return (
    <section className="wrap-narrow page-hero">
      <p className="eyebrow">Nyhetsbrev</p>
      <h1 className="h-l">Först med det goda</h1>
      <p className="lead">
        Nya ostar och chark på hyllan, delikatesser vi hittat, champagne att prova och provningar du inte vill missa. Vi mejlar när
        det finns något värt att berätta, inte oftare.
      </p>
      <ul className="checklist">
        <li>Nyheter från deli-disken: ostar, chark och delikatesser</li>
        <li>Inbjudningar till provningar och event</li>
        <li>Erbjudanden på Deli To-Go, presenter och catering</li>
      </ul>
      <div className="panel" style={{ marginTop: 36 }}>
        <NewsletterForm source="nyhetsbrev" askName />
      </div>
      <p className="small" style={{ marginTop: 24 }}>
        Vi har också en VIP-klubb med särskilda erbjudanden på provningar och rabatter. Den är på inbjudan, så fråga Josefin nästa gång du
        är hos oss i Lindens Galleria. <Link href="/vip">Om VIP-klubben</Link>
      </p>
    </section>
  );
}
