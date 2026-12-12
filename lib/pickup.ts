import { closedDates } from "@/content/site";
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

export type PickupDay = { date: string; label: string; weekday: number; times: string[]; itemOnly?: boolean };

const weekdayNames = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];
const monthNames = ["jan", "feb", "mars", "april", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec"];

export function dayLabel(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const name = weekdayNames[wd];
  return `${name[0].toUpperCase()}${name.slice(1)} ${d} ${monthNames[m - 1]}`;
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
    const regular = closed
      ? undefined
      : deliSettings.pickupHours[wd] ??
      deliSettings.seasonalPickupHours.find((s) => s.weekday === wd && key >= s.from && key <= s.to);
    // Dagar då butiken annars har stängt men en låda har en extra hämtningsdag (t.ex. Adventslådan 21–22 dec,
    // Fredagslådan 26 dec). Det gäller även dagar i closedDates.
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
    if (times.length) days.push({ date: key, label: dayLabel(key), weekday: wd, times, ...(extra ? { itemOnly: true } : {}) });
  }
  return days;
}

// Varor vars beställningstid (orderUntil) har gått ut. De visas som stängda och går inte att betala.
export function closedVariantIds(now: Date = new Date()): string[] {
  const p = stockholmParts(now);
  const nowKey = `${toKey(p.y, p.m, p.d)}T${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
  return featuredItems
    .filter((item) => item.orderUntil && nowKey >= item.orderUntil)
    .flatMap((item) => item.variants.map((v) => v.id));
}

// items = lådorna i korgen som begränsar hämtningen (restrictingItems i content/deli.ts).
export function isValidPickup(date: string, time: string, items: DeliItem[] = [], now: Date = new Date()) {
  const day = getPickupDays(now).find((d) => d.date === date);
  return !!day && day.times.includes(time) && pickupDayAllowed(day, items);
}
