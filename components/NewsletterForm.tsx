"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/pixel";

type Props = {
  source: "sidfot" | "band" | "nyhetsbrev" | "butik" | "ipad";
  askName?: boolean;
  dark?: boolean; // i sidfoten
  kiosk?: boolean; // iPad i butiken: formuläret blir tomt igen efter en stund
  button?: string;
};

type State = { status: "idle" | "sending" | "sent" | "error"; message?: string; confirmed?: boolean };

export default function NewsletterForm({ source, askName, dark, kiosk, button = "Anmäl mig" }: Props) {
  const [state, setState] = useState<State>({ status: "idle" });
  const id = `nb-${source}`;

  useEffect(() => {
    if (!kiosk || state.status !== "sent") return;
    const t = setTimeout(() => setState({ status: "idle" }), 8000);
    return () => clearTimeout(t);
  }, [kiosk, state.status]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/nyhetsbrev", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          name: fd.get("name") ?? "",
          consent: fd.get("consent") === "on",
          website: fd.get("website") ?? "",
          source,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        form.reset();
        setState({ status: "sent", confirmed: json.confirmed === true });
        track("Lead", { content_name: "Nyhetsbrev", content_category: source });
        if (json.confirmed) track("CompleteRegistration", { content_name: "Nyhetsbrev" });
      } else {
        setState({ status: "error", message: json.error });
      }
    } catch {
      setState({ status: "error" });
    }
  }

  if (state.status === "sent" && state.confirmed) {
    return (
      <div className="alert alert-ok" role="status">
        <b>Tack, nu är du med!</b> Ett välkomstmejl är på väg till din inkorg.{kiosk ? "" : " Hittar du det inte? Titta i skräpposten."}
      </div>
    );
  }

  if (state.status === "sent") {
    return (
      <div className="alert alert-ok" role="status">
        <b>Nästan klart!</b> {kiosk ? "Titta i din mejl på mobilen och klicka på länken för att bekräfta." : "Vi har skickat ett mejl. Klicka på länken i det för att bekräfta din anmälan."} Hittar du det inte? Titta i skräpposten.
      </div>
    );
  }

  return (
    <form className={`form nb-form${dark ? " nb-dark" : ""}`} onSubmit={onSubmit}>
      <div className={askName ? "form-row" : "nb-row"}>
        {askName && (
          <div className="field">
            <label htmlFor={`${id}-name`}>Förnamn</label>
            <input id={`${id}-name`} name="name" autoComplete="given-name" maxLength={60} />
          </div>
        )}
        <div className="field">
          <label htmlFor={`${id}-email`}>E-post</label>
          <input id={`${id}-email`} name="email" type="email" required autoComplete={kiosk ? "off" : "email"} inputMode="email" />
        </div>
        {!askName && (
          <button className="btn btn-wine" type="submit" disabled={state.status === "sending"}>
            {state.status === "sending" ? "Skickar …" : button}
          </button>
        )}
      </div>
      <label className="nb-consent">
        <input type="checkbox" name="consent" required />
        <span>Ja, jag vill få nyhetsbrev från Les Petit Bulles om ost, chark, delikatesser, champagne, provningar och erbjudanden. Jag har fyllt 25 år. Du kan avregistrera dig när du vill. <a href="/villkor#nyhetsbrev" target={kiosk ? undefined : "_blank"}>Så hanterar vi dina uppgifter</a>.</span>
      </label>
      <div className="hp" aria-hidden="true">
        <label>Lämna tomt<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.status === "error" && (
        <div className="alert alert-err" role="alert">{state.message || "Det gick inte att anmäla dig just nu. Försök igen om en stund."}</div>
      )}
      {askName && (
        <div>
          <button className="btn btn-wine" type="submit" disabled={state.status === "sending"}>
            {state.status === "sending" ? "Skickar …" : button}
          </button>
        </div>
      )}
    </form>
  );
}
