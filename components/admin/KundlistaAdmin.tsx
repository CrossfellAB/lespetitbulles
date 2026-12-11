"use client";

import { useEffect, useMemo, useState } from "react";
import type { Subscriber } from "@/lib/subscribers";
import { postJson } from "./files";

type Row = Omit<Subscriber, "token">;
type Res = { subscribers: Row[]; message?: string };

const SOURCE_LABEL: Record<string, string> = {
  sidfot: "Hemsidan",
  band: "Hemsidan",
  nyhetsbrev: "Hemsidan",
  butik: "QR i butiken",
  ipad: "iPad i butiken",
  admin: "Josefin",
};

const day = (iso?: string) => (iso ? new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "");

function statusTags(s: Row) {
  const tags: { text: string; cls: string }[] = [];
  if (s.vip === "member") tags.push({ text: "VIP", cls: "adm-tag strong" });
  if (s.vip === "invited") tags.push({ text: "VIP-inbjudan skickad", cls: "adm-tag" });
  if (s.status === "active") tags.push({ text: "Nyhetsbrev", cls: "adm-tag" });
  if (s.status === "pending") tags.push({ text: "Väntar på bekräftelse", cls: "adm-tag muted" });
  if (s.status === "unsubscribed") tags.push({ text: "Avregistrerad", cls: "adm-tag muted" });
  return tags;
}

export default function KundlistaAdmin() {
  const [list, setList] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"alla" | "vip" | "aktiva" | "vantar">("alla");
  const [form, setForm] = useState({ email: "", name: "", note: "", action: "invite" as "invite" | "news" });

  useEffect(() => {
    fetch("/api/admin/kundlista")
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Kundlistan gick inte att läsa.");
        setList(j.subscribers);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    const l = list ?? [];
    return {
      active: l.filter((s) => s.status === "active").length,
      vip: l.filter((s) => s.vip === "member").length,
      invited: l.filter((s) => s.vip === "invited").length,
      pending: l.filter((s) => s.status === "pending").length,
    };
  }, [list]);

  const shown = (list ?? []).filter((s) => {
    if (filter === "vip" && s.vip === "none") return false;
    if (filter === "aktiva" && s.status !== "active") return false;
    if (filter === "vantar" && s.status !== "pending" && s.vip !== "invited") return false;
    const needle = q.trim().toLowerCase();
    return !needle || s.email.includes(needle) || (s.name ?? "").toLowerCase().includes(needle) || (s.note ?? "").toLowerCase().includes(needle);
  });

  async function act(body: Record<string, unknown>, after?: () => void) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await postJson<Res>("/api/admin/kundlista", body);
      setList(res.subscribers);
      setMsg({ ok: true, text: res.message ?? "Klart." });
      after?.();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    act({ ...form }, () => setForm({ email: "", name: "", note: "", action: form.action }));
  }

  function editNote(s: Row) {
    const note = prompt(`Anteckning om ${s.name || s.email} (syns bara här):`, s.note ?? "");
    if (note !== null) act({ action: "note", id: s.id, note });
  }

  if (error) return <div className="alert alert-err">{error}</div>;
  if (!list) return <p>Hämtar kundlistan …</p>;

  return (
    <section>
      <div className="adm-head">
        <div>
          <h2 className="h-m">Kundlistan</h2>
          <p className="small">Alla som anmält sig till nyhetsbrevet på hemsidan eller i butiken, och alla du bjudit in till VIP-klubben. De som anmäler sig själva via hemsidan eller QR-koden är med direkt. De du lägger till här får först ett mejl och är med när de själva klickat ja.</p>
        </div>
        <a className="btn btn-line btn-small" href="/api/admin/kundlista?format=csv">Ladda ner lista (CSV)</a>
      </div>

      <div className="adm-stats">
        <div className="adm-stat"><b>{counts.active}</b><span>får nyhetsbrevet</span></div>
        <div className="adm-stat"><b>{counts.vip}</b><span>VIP-medlemmar</span></div>
        <div className="adm-stat"><b>{counts.invited}</b><span>VIP-inbjudningar som väntar</span></div>
        <div className="adm-stat"><b>{counts.pending}</b><span>har inte bekräftat än</span></div>
      </div>

      <form className="panel form adm-form" onSubmit={submit}>
        <h3>Lägg till en kund</h3>
        <fieldset className="adm-choice">
          <label><input type="radio" name="kind" checked={form.action === "invite"} onChange={() => setForm({ ...form, action: "invite" })} /> Bjud in till VIP-klubben</label>
          <label><input type="radio" name="kind" checked={form.action === "news"} onChange={() => setForm({ ...form, action: "news" })} /> Skicka anmälan till nyhetsbrevet</label>
        </fieldset>
        <div className="form-row">
          <div className="field">
            <label htmlFor="kl-name">Namn</label>
            <input id="kl-name" value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="kl-email">E-post</label>
            <input id="kl-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="kl-note">Anteckning (syns bara här, t.ex. "provningen 12 dec, gillar blåmögelost")</label>
          <input id="kl-note" value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        </div>
        <p className="small" style={{ margin: 0 }}>
          {form.action === "invite"
            ? "Kunden får ett personligt mejl från dig med en knapp: Ja, jag vill vara med. Först när hen tryckt där blir hen VIP. Fråga gärna kunden först, så att mejlet inte kommer som en överraskning."
            : "Kunden får ett mejl med en länk att bekräfta. Först då får hen nyhetsbrevet."}
        </p>
        <div className="adm-buttons">
          <button className="btn btn-wine" type="submit" disabled={busy}>{busy ? "Skickar …" : form.action === "invite" ? "Skicka VIP-inbjudan" : "Skicka mejlet"}</button>
        </div>
      </form>

      {msg && <div className={msg.ok ? "alert alert-ok" : "alert alert-err"} role="status">{msg.text}</div>}

      <div className="adm-filter">
        <input type="search" placeholder="Sök namn, e-post eller anteckning" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
          <option value="alla">Alla ({list.length})</option>
          <option value="aktiva">Får nyhetsbrevet</option>
          <option value="vip">VIP och inbjudna</option>
          <option value="vantar">Väntar på svar</option>
        </select>
      </div>

      {shown.length === 0 ? (
        <p className="small">{list.length === 0 ? "Listan är tom än så länge." : "Ingen matchar sökningen."}</p>
      ) : (
        <ul className="adm-list">
          {shown.map((s) => (
            <li key={s.id} className={s.status === "unsubscribed" ? "adm-row sub is-past" : "adm-row sub"}>
              <div className="adm-main">
                <b>{s.name || s.email}</b>
                {statusTags(s).map((t) => <span key={t.text} className={t.cls}>{t.text}</span>)}
                <p>
                  {s.name ? `${s.email} · ` : ""}{SOURCE_LABEL[s.source] ?? s.source}, {day(s.createdAt)}
                  {s.vipJoinedAt && s.vip === "member" ? ` · VIP sedan ${day(s.vipJoinedAt)}` : ""}
                </p>
                {s.note && <p><i>{s.note}</i></p>}
              </div>
              <div className="adm-actions">
                {s.status !== "unsubscribed" && s.vip === "none" && (
                  <button type="button" className="btn btn-line btn-small" disabled={busy} onClick={() => act({ action: "invite", email: s.email })}>Bjud in till VIP</button>
                )}
                {(s.vip === "invited" || (s.status === "pending" && s.vip === "none")) && (
                  <button type="button" className="btn btn-line btn-small" disabled={busy} onClick={() => act({ action: "resend", id: s.id })}>Skicka igen</button>
                )}
                {s.vip !== "none" && (
                  <button type="button" className="btn btn-line btn-small" disabled={busy} onClick={() => confirm(`Ta bort ${s.name || s.email} från VIP-klubben?`) && act({ action: "vip-remove", id: s.id })}>Ta bort VIP</button>
                )}
                <button type="button" className="btn btn-line btn-small" disabled={busy} onClick={() => editNote(s)}>Anteckning</button>
                <button type="button" className="btn btn-line btn-small danger" disabled={busy} onClick={() => confirm(`Radera ${s.email} helt från listan?`) && act({ action: "delete", id: s.id })}>Radera</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
