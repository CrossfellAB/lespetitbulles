"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/pixel";

// Bekräfta nyhetsbrev, tacka ja till VIP eller avregistrera. Kräver ett knapptryck,
// så att e-postprogram som förhandsgranskar länkar inte råkar bekräfta åt personen.
type Props = {
  t: string;
  endpoint: string;
  button: string;
  done: string;
  pixel?: { event: string; name: string };
  danger?: boolean;
};

export default function TokenAction({ t, endpoint, button, done, pixel, danger }: Props) {
  const [state, setState] = useState<{ status: "idle" | "busy" | "done" | "error"; message?: string; name?: string }>({ status: "idle" });

  if (!/^[a-f0-9]{32}$/.test(t)) {
    return <div className="alert alert-err">Länken är ofullständig. Öppna den direkt från mejlet, eller hör av dig till oss.</div>;
  }

  async function go() {
    setState({ status: "busy" });
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setState({ status: "error", message: json.error });
      setState({ status: "done", name: json.name });
      if (pixel) track(pixel.event, { content_name: pixel.name });
    } catch {
      setState({ status: "error" });
    }
  }

  if (state.status === "done") {
    return (
      <div className="alert alert-ok" role="status">
        {state.name ? `Tack ${state.name.split(" ")[0]}! ` : "Tack! "}{done} <Link href="/">Till startsidan</Link>
      </div>
    );
  }

  return (
    <div className="token-action">
      <button type="button" className={danger ? "btn btn-line" : "btn btn-wine"} disabled={state.status === "busy"} onClick={go}>
        {state.status === "busy" ? "Ett ögonblick …" : button}
      </button>
      {state.status === "error" && <div className="alert alert-err" role="alert" style={{ marginTop: 16 }}>{state.message || "Något gick fel. Försök igen om en stund."}</div>}
    </div>
  );
}
