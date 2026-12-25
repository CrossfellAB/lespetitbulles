// Grunduppgifter om Les Petit Bulles. Ändra här så uppdateras hela sidan.

export const site = {
  name: "Les Petit Bulles",
  tagline: "Champagnebar & deli i Norrköping",
  description:
    "Champagnebar och delikatessbutik i Lindens Galleria, Norrköping. Franska ostar, chark, champagne, Deli To-Go med Fredagslådan, provningar, catering och företagsevent.",
  address: { line1: "Lindens Galleria", city: "Norrköping" },
  phone: "0708-47 91 00",
  phoneHref: "+46708479100",
  email: "josefin@farmhousesweden.se",
  instagram: {
    handle: "@lespetitbullesnorrkoping",
    url: "https://www.instagram.com/lespetitbullesnorrkoping/",
    // Flödeslänk från behold.so. Tom = avsnittet Senaste nytt på startsidan visas inte.
    feedUrl: "https://feeds.behold.so/jkDhanVNdt9lzfjw08CF",
  },
  facebook: { handle: "Les Petit Bulles Norrköping", url: "https://www.facebook.com/LesPetitBullesNorrkoping/" },
  // Juridisk säljare. Visas i sidfoten och i köpvillkoren. Org.nr visas när det fylls i.
  company: { name: "Swedish Farmhouse AB", orgNr: "556872-8033" },
  // Meta-pixeln "Les Petit Bulles webbplats" (New Gold Dream AB). Laddas bara om besökaren godkänt kakor.
  metaPixelId: "1496517442362435",
};

// Öppettider. Veckodag: 0 = söndag, 1 = måndag … 6 = lördag.
export const openingHours: Record<number, { open: string; close: string }> = {
  3: { open: "10:00", close: "19:00" },
  4: { open: "10:00", close: "19:00" },
  5: { open: "10:00", close: "19:00" },
  6: { open: "10:00", close: "17:00" },
};

export const openingHoursText = [
  { days: "Onsdag–fredag", hours: "10–19" },
  { days: "Lördag", hours: "10–17" },
];

// Dagar då butiken är stängd trots ordinarie öppettider (helgdagar, semester), format "ÅÅÅÅ-MM-DD".
export const closedDates: string[] = ["2026-12-24", "2026-12-25", "2027-01-01"];

// Dagar med andra öppettider än vanligt. De går före både ordinarie öppettider och closedDates.
// Hämtningstiderna i Deli To-Go räknas ut härifrån: från en timme efter öppning till en timme före stängning.
// Från 7 januari gäller ordinarie tider (ons–fre 10–19, lör 10–17). Josefin har bekräftat dem till och med 25 mars 2027.
export const specialOpenings: { date: string; open: string; close: string }[] = [
  { date: "2026-12-31", open: "10:00", close: "15:00" },
  { date: "2027-01-06", open: "12:00", close: "16:00" },
];

// Fredagslådan, Ostpåsen, ostar och hämtningstider finns i content/deli.ts.
