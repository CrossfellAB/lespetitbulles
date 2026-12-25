import { closedDates, specialOpenings } from "@/content/site";
import { deliSettings, featuredItems, pickupDayAllowed, type DeliItem } from "@/content/deli";

// Allt räknas i svensk tid oavsett var servern eller besökaren befinner sig.
// Tider jämförs som "lokal tid tolkad som UTC", vilket gör jämförelserna oberoende av sommartid.

const TZ = "Europe/Stockholm";

type LocalParts = { y: number; m: number; d: number; hh: number; mm: number };

function stockholmParts(date: Date): LocalParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), hh: get("hour"), mm: get("minute") };
}

const toKey = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

const fmtTime = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

export type PickupDay = { date: string; label: string; weekday: number; times: string[]; itemOnly?: boolean; tooLateFor?: string[] };

const weekdayNames = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];
const monthNames = ["jan", "feb", "mars", "april", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec"];

export function dayLabel(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const name = weekdayNames[wd];
  return `${name[0].toUpperCase()}${name.slice(1)} ${d} ${monthNames[m - 1]}`;
}

function specialPickupHours(key: string) {
  const day = specialOpenings.find((d) => d.date === key);
  return day && { first: fmtTime(minutes(day.open) + 60), last: fmtTime(minutes(day.close) - 60) };
}

// Kommande dagar som avviker från de vanliga hämtningstiderna, t.ex. "31 dec 11–14, 1 jan stängt". Tom när inga finns.
export function deviatingDaysText(now: Date = new Date()) {
  const today = nowKeyOf(now).slice(0, 10);
  const p = stockholmParts(now);
  const end = new Date(Date.UTC(p.y, p.m - 1, p.d + deliSettings.daysAhead)).toISOString().slice(0, 10);
  const short = (t: string) => t.replace(/:00$/, "").replace(":", ".");
  return [
    ...specialOpenings.map((d) => {
      const h = specialPickupHours(d.date)!;
      return { date: d.date, text: `${short(h.first)}–${short(h.last)}` };
    }),
    ...closedDates.filter((c) => !specialOpenings.some((d) => d.date === c)).map((date) => ({ date, text: "stängt" })),
  ]
    .filter((d) => d.date >= today && d.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => `${Number(d.date.slice(8))} ${monthNames[Number(d.date.slice(5, 7)) - 1]} ${d.text}`)
    .join(", ");
}

export function getPickupDays(now: Date = new Date()): PickupDay[] {
  const p = stockholmParts(now);
  const nowLocal = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm);
  const earliest = nowLocal + deliSettings.leadTimeHours * 60 * 60 * 1000;
  const days: PickupDay[] = [];

  for (let i = 0; i <= deliSettings.daysAhead; i++) {
    const day = new Date(Date.UTC(p.y, p.m - 1, p.d + i));
    const wd = day.getUTCDay();
    const key = toKey(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
    const closed = closedDates.includes(key);
    // Avvikande öppettider: hämtning från en timme efter öppning till en timme före stängning.
    const special = specialPickupHours(key);
    const regular = special ?? (closed
      ? undefined
      : deliSettings.pickupHours[wd] ??
      deliSettings.seasonalPickupHours.find((s) => s.weekday === wd && key >= s.from && key <= s.to));
    // Dagar då butiken annars har stängt men en låda har en extra hämtningsdag (t.ex. Fredagslådan 21–22 dec).
    // Det gäller även dagar i closedDates.
    const extra = regular
      ? undefined
      : featuredItems.flatMap((item) => item.extraPickupDates ?? []).find((d) => d.date === key);
    const hours = regular ?? extra;
    if (!hours) continue;

    const first = minutes(hours.first);
    const last = minutes(hours.last);
    const times: string[] = [];
    for (let t = first; t <= last; t += deliSettings.slotMinutes) {
      const slot = day.getTime() + t * 60 * 1000;
      if (slot >= earliest) times.push(fmtTime(t));
    }
    // Lådor som måste beställas dagen innan och där tiden har gått ut för den här dagen.
    const tooLateFor = featuredItems
      .filter((item) => item.orderDayBefore && nowLocal > day.getTime() - 24 * 60 * 60 * 1000 + minutes(item.orderDayBefore) * 60 * 1000)
      .map((item) => item.slug);
    if (times.length) {
      days.push({
        date: key,
        label: dayLabel(key),
        weekday: wd,
        times,
        ...(extra ? { itemOnly: true } : {}),
        ...(tooLateFor.length ? { tooLateFor } : {}),
      });
    }
  }
  return days;
}

function nowKeyOf(now: Date) {
  const p = stockholmParts(now);
  return `${toKey(p.y, p.m, p.d)}T${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
}

function activePause(item: DeliItem, nowKey: string) {
  return item.orderPauses?.find((pause) => nowKey >= pause.from && nowKey < pause.until);
}

// Varor vars beställningstid (orderUntil) har gått ut eller som är pausade just nu (orderPauses).
// De visas som stängda och går inte att betala.
export function closedVariantIds(now: Date = new Date()): string[] {
  const nowKey = nowKeyOf(now);
  return featuredItems
    .filter((item) => (item.orderUntil && nowKey >= item.orderUntil) || activePause(item, nowKey))
    .flatMap((item) => item.variants.map((v) => v.id));
}

// Paus för hela Deli To-Go (deliSettings.orderPauses), om en gäller just nu.
export function activeSitePause(now: Date = new Date()) {
  const nowKey = nowKeyOf(now);
  return deliSettings.orderPauses.find((pause) => nowKey >= pause.from && nowKey < pause.until) ?? null;
}

// Text att visa för varor som är pausade just nu, per varu-id.
export function closedNotes(now: Date = new Date()): Record<string, string> {
  const nowKey = nowKeyOf(now);
  return Object.fromEntries(
    featuredItems.flatMap((item) => {
      const pause = activePause(item, nowKey);
      return pause ? item.variants.map((v) => [v.id, pause.note]) : [];
    }),
  );
}

// items = lådorna i korgen som begränsar hämtningen (restrictingItems i content/deli.ts).
export function isValidPickup(date: string, time: string, items: DeliItem[] = [], now: Date = new Date()) {
  const day = getPickupDays(now).find((d) => d.date === date);
  return !!day && day.times.includes(time) && pickupDayAllowed(day, items);
}
