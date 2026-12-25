// Deli To-Go: allt som går att beställa, betala och hämta i butiken.
// Priser i hela kronor inklusive moms. Varje variant har ett eget id som används i varukorgen och i
// betalningen, så byt inte id på en vara som någon kan ha i en öppen beställning.
// Ostar i bit och extra tillbehör ändrar Josefin i /admin (fliken Deli To-Go). Listorna här nedan är bara
// startvärden som används tills något har sparats där. Lilla lådan (Fredagslådan), Mellanlådan, Stora lådan, Ostpåsen och hämtningstiderna ändras här.

export type DeliVariant = { id: string; label?: string; priceSek: number };

export type DeliItem = {
  slug: string;
  name: string;
  lead?: string; // kort rad under namnet
  badge?: string;
  image?: string;
  imageAlt?: string;
  imageContain?: boolean; // visa hela bilden (för produktbilder på vit bakgrund)
  imagePosition?: string; // vilken del av bilden som syns när den beskärs, t.ex. "62% center"
  imageWide?: boolean; // bilden över hela kortets bredd i stället för till vänster (för liggande bilder)
  imageNote?: string; // liten text under beskrivningen, t.ex. att bilden är en illustration
  notice?: string; // viktig upplysning som alltid syns, t.ex. när lådan senast måste beställas
  text?: string[]; // stycken; alla utom det första fälls ihop under "Läs mer"
  contents?: string[]; // punktlista, t.ex. vad som ingår
  variants: DeliVariant[];
  // Går bara att hämta dessa veckodagar (0 = söndag … 6 = lördag). Finns varan i korgen gäller det hela beställningen.
  pickupWeekdays?: number[];
  // Extra hämtningsdagar för just den här varan (ÅÅÅÅ-MM-DD), utöver veckodagarna ovan. Gäller även dagar då butiken
  // annars har stängt: då används tiderna här, och dagen går bara att välja när varan ligger i korgen.
  extraPickupDates?: { date: string; first: string; last: string }[];
  // Sista dag varan kan hämtas (ÅÅÅÅ-MM-DD). Senare dagar går inte att välja när varan ligger i korgen.
  lastPickupDate?: string;
  // Under en period (t.ex. julen) går varan bara att hämta just de här datumen (ÅÅÅÅ-MM-DD), båda gränserna inräknade.
  // Dagar då butiken annars har stängt läggs in i extraPickupDates också. note visas i varukorgen.
  pickupPeriod?: { from: string; to: string; dates: string[]; note: string };
  // Måste beställas senast den här tiden dagen innan hämtning, svensk tid (HH:MM). Därefter går dagen inte att välja.
  orderDayBefore?: string;
  // Varan går att beställa till och med denna tid, svensk tid (ÅÅÅÅ-MM-DDTHH:MM). Därefter visas den som stängd.
  orderUntil?: string;
  // Tillfälliga pauser: varan går inte att beställa från from till until, svensk tid (ÅÅÅÅ-MM-DDTHH:MM).
  // Den öppnar igen av sig själv när until har passerat. note visas i stället för knappen.
  orderPauses?: { from: string; until: string; note: string }[];
};

// Lilla lådan är samma vara som Fredagslådan, så slug och varu-id är kvar som "fredagsladan".
export const fredagsladan: DeliItem = {
  slug: "fredagsladan",
  name: "Lilla lådan (Fredagslådan)",
  lead: "Middag för en, förrätt för två, snacks för tre.",
  image: "/img/lilla-ladan.jpg",
  imageAlt: "Lilla lådan med ost, chark, oliver, marconamandlar, kex och vindruvor",
  text: [
    "Lådan innehåller tre olika lagrade ostar (120 g totalt), tre sorters chark (120 g totalt), kex, marmelad, oliver, marconamandlar och frukt. Vilka ostar som ingår varierar, men vi visar alltid veckans låda på Instagram och Facebook.",
  ],
  imageNote: "Bilden är ett exempel på hur lådan kan se ut, inte den exakta lådan.",
  variants: [{ id: "fredagsladan", priceSek: 169 }],
  // Julen 2026 enligt Josefin: 13/12, 16–23/12 och 26/12. Inte 14–15/12, 24–25/12 eller 27/12. Därefter vanliga dagar.
  pickupPeriod: {
    from: "2026-12-13",
    to: "2026-12-27",
    dates: ["2026-12-13", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-26"],
    note: "den 26 december och sedan igen från den 30 december",
  },
  // Måndag–tisdag 21–22 dec har butiken annars stängt för hämtning. Lördag 26 dec är öppet som en vanlig lördag.
  extraPickupDates: [
    { date: "2026-12-21", first: "11:00", last: "18:00" },
    { date: "2026-12-22", first: "11:00", last: "18:00" },
  ],
};

export const mellanladan: DeliItem = {
  slug: "mellanladan",
  name: "Mellanlådan",
  lead: "En generös låda att dela med vänner och familj (för ca 4 personer).",
  image: "/img/mellanladan.jpg",
  imageAlt: "Mellanlådan med ostar, chark, oliver, vindruvor, kringlor och marmelad på ett fat",
  text: [
    "Vår mellanlåda innehåller fyra olika lagrade ostar (500 g totalt), två olika chark (100 g vardera), kex, marmelad, oliver, marconamandlar och frukt. Allt upplagt på ett fat, färdigt att serveras.",
  ],
  notice: "Denna låda måste beställas senast kl. 19.00 dagen innan upphämtning.",
  imageNote: "Exakt innehåll kan ändras beroende på tillgång. Bilden är ett exempel på hur lådan kan se ut, inte den exakta lådan.",
  variants: [{ id: "mellanladan", priceSek: 548 }],
  orderDayBefore: "19:00",
};

export const storaladan: DeliItem = {
  slug: "storaladan",
  name: "Stora lådan",
  lead: "En generös låda att dela med familj och vänner (för ca 6 personer).",
  image: "/img/stora-ladan.jpg",
  imageWide: true,
  imagePosition: "center 74%",
  imageAlt: "Stora lådan med ostar, chark, två dippsåser, grönsaksstavar, oliver, vindruvor och godis på ett fat",
  text: [
    "Vår stora låda innehåller fyra olika lagrade ostar (650 g totalt), två olika chark (250 g totalt), kex, marconamandlar, snacks, marmelad, oliver och frukt. Två olika dippsåser med grönsaksstavar samt lite snacks och godis. Allt upplagt på ett fat, färdigt att serveras.",
  ],
  notice: "Denna låda måste beställas senast kl. 19.00 dagen innan upphämtning.",
  imageNote: "Exakt innehåll kan ändras beroende på tillgång. Bilden är ett exempel på hur lådan kan se ut, inte den exakta lådan.",
  variants: [{ id: "storaladan", priceSek: 698 }],
  orderDayBefore: "19:00",
};

export const ostpasen: DeliItem = {
  slug: "ostpasen",
  name: "Ostpåsen",
  lead: "En noga utvald blandning för ostälskaren.",
  image: "/img/ostpasen.jpg",
  imageAlt: "Cheddar, kex, oliver och fikonmarmelad",
  text: ["Just nu har vi valt ut de här ostarna och tillbehören till påsen:"],
  contents: ["150 g Kaltbach Creamy", "150 g skotsk cheddar", "200 g Brie mon Père", "Kex", "Fikonmarmelad", "Gordal-oliver"],
  variants: [{ id: "ostpasen", priceSek: 349 }],
};

export const cheeses: DeliItem[] = [
  {
    slug: "comte-arnaud",
    name: "Comté AOP Arnaud, 24 månader",
    lead: "Fort des Rousses",
    badge: "Världens bästa ost 2026–2027",
    image: "/img/ost-comte.png",
    imageContain: true,
    imageAlt: "En bit Comté Fort des Rousses",
    text: [
      "Korad till världens bästa ost 2026–2027 på världens största osttävling, The World Cheese Awards.",
      "Sedan mejeriet startades av Charles Arnaud år 1907 har värderingar, tradition och hantverk levt vidare genom tre generationer dedikerade ostmakare. Arnauds Comté görs på opastöriserad komjölk utan konserveringsmedel eller färgämnen.",
      "Den exceptionellt fina smaken kommer från de speciella lagringsförhållandena och Jurabergens gräs och växter. Osten doftar hasselnötter, mandel och smält smör, och smaken blir lätt fruktig och lite pepprig med en aning söt avslutning. Fast med en härlig krämighet och ett ljust, crèmefärgat inre.",
    ],
    variants: [
      { id: "comte-150", label: "150 g", priceSek: 118 },
      { id: "comte-250", label: "250 g", priceSek: 195 },
    ],
  },
  {
    slug: "gammel-knas",
    name: "Gammel Knas",
    lead: "Unika",
    image: "/img/ost-gammel-knas.png",
    imageAlt: "Gammel Knas, hel bit och avbrutna bitar",
    text: [
      "Unikas ostmästare drömde om att nytolka den klassiska havartin, och här är det strålande resultatet.",
      "Med andra kulturer, som gör att osten kan lagras längre, har de skapat en fin balans mellan det lite söta, syrliga och mjuka och de överraskande, krispiga kristallerna. Trots namnet är Gammel Knas inte stark, men unik i både smak och struktur.",
    ],
    variants: [
      { id: "gammel-knas-150", label: "150 g", priceSek: 89 },
      { id: "gammel-knas-250", label: "250 g", priceSek: 145 },
    ],
  },
  {
    slug: "fuldmaneost",
    name: "Fuldmåneost, ekologisk",
    lead: "Thise mejeri",
    image: "/img/ost-fuldmane.png",
    imageAlt: "Två bitar Fuldmåneost med naturskorpa",
    text: [
      "Fuldmåneosten görs bara när det är fullmåne, tolv gånger om året.",
      "Thise mejeri lagrar den prisvinnande hårdosten i Hjerms grottor i tio månader, minst 40 veckor. Den hade världspremiär 2019 på International Food Contest och vann Gourmetpriset. Juryn beskrev den som ”ostkonst i världsklass” med doft av fuktig källare och färsk svamp från skorpan och smak av nötter och smör. Härligt krämig med lite kristaller.",
    ],
    variants: [
      { id: "fuldmane-150", label: "150 g", priceSek: 95 },
      { id: "fuldmane-250", label: "250 g", priceSek: 155 },
    ],
  },
  {
    slug: "beemster-royaal",
    name: "Beemster Royaal Grand Cru, 12 månader",
    lead: "Beemster, Nederländerna",
    image: "/img/ost-beemster.jpg",
    imageContain: true,
    imageAlt: "Hel Beemster Royaal Grand Cru med en bit och tärningar",
    text: [
      "En lagrad holländsk gouda från Beemsterpoldern norr om Amsterdam, där korna betar på lerjord som en gång var havsbotten.",
      "Under tolv månaders lagring utvecklar osten en fyllig, rund smak med toner av karamell och rostade nötter och en lätt sötma i avslutningen. Fast och smidig i konsistensen, med små krispiga kristaller som visar att den fått ta sin tid. Lika god på ostbrickan som till ett glas champagne.",
    ],
    variants: [{ id: "beemster-royaal-200", label: "200 g", priceSek: 98 }],
  },
];

export const extras: DeliItem[] = [
  { slug: "fikon-antona", name: "Fikonmarmelad", lead: "Charles Antona, 110 g", variants: [{ id: "fikon-antona", priceSek: 49 }] },
  { slug: "belberry-apple", name: "Äpple- och calvadosmarmelad", lead: "Belberry", variants: [{ id: "belberry-apple", priceSek: 65 }] },
  { slug: "hafi-tomat", name: "Tomat- och chilimarmelad", lead: "Hafi", variants: [{ id: "hafi-tomat", priceSek: 59 }] },
  { slug: "gordal-chili", name: "Gordal-oliver, urkärnade med chili", variants: [{ id: "gordal-chili", priceSek: 69 }] },
  { slug: "tunnbrodschips", name: "Tunnbrödschips", lead: "Sigtuna Deli", variants: [{ id: "tunnbrodschips", priceSek: 79 }] },
  { slug: "minitoast", name: "Minitoast", variants: [{ id: "minitoast", priceSek: 39 }] },
  { slug: "toast-gf", name: "Toast for Cheese, glutenfri", variants: [{ id: "toast-gf", priceSek: 125 }] },
];

export const deliSettings = {
  maxPerLine: 10,
  // Paus för hela Deli To-Go: inget går att beställa från from till until, svensk tid (ÅÅÅÅ-MM-DDTHH:MM).
  // Öppnar igen av sig själv när until har passerat. note visas överst på sidan, label vid varje vara.
  orderPauses: [
    // Josefin 22/12: inga fler webbeställningar före jul. Öppnar igen på annandag jul 26/12 kl. 00.
    {
      from: "2026-12-22T00:00",
      until: "2026-12-26T00:00",
      label: "Pausad till annandag jul",
      note: "Just nu tar vi inte emot beställningar här på hemsidan. Vi öppnar igen på annandag jul, 26 december. Välkommen in i butiken!",
    },
  ] as { from: string; until: string; label: string; note: string }[],
  // Hämtning: veckodag (0 = söndag … 6 = lördag) → första och sista hämtningstid.
  pickupHours: {
    3: { first: "11:00", last: "18:00" },
    4: { first: "11:00", last: "18:00" },
    5: { first: "11:00", last: "18:00" },
    6: { first: "11:00", last: "16:00" },
  } as Record<number, { first: string; last: string }>,
  // Extra hämtningsdagar under en period, t.ex. söndagar i december. Datum ÅÅÅÅ-MM-DD, båda inräknade.
  seasonalPickupHours: [
    { from: "2026-12-01", to: "2026-12-31", weekday: 0, first: "13:00", last: "16:00" },
  ] as { from: string; to: string; weekday: number; first: string; last: string }[],
  leadTimeHours: 1,
  slotMinutes: 30,
  daysAhead: 14,
};

export const pickupHoursText = [
  { days: "Onsdag–fredag", hours: "11–18" },
  { days: "Lördag", hours: "11–16" },
  { days: "Söndagar i december", hours: "13–16" },
];

// Lådorna överst på Deli To-Go, i den ordning de visas.
export const featuredItems: DeliItem[] = [fredagsladan, mellanladan, storaladan, ostpasen];

// Lådor i korgen som begränsar när hela beställningen kan hämtas.
export function restrictingItems(variantIds: string[], items: DeliItem[] = featuredItems): DeliItem[] {
  return items.filter(
    (item) => (item.orderDayBefore || item.pickupWeekdays || item.extraPickupDates || item.lastPickupDate || item.pickupPeriod) && item.variants.some((v) => variantIds.includes(v.id)),
  );
}

// Går dagen att välja med de här lådorna i korgen? itemOnly = dagen finns bara tack vare en lådas extra hämtningsdagar.
// tooLateFor = lådor (slug) som inte längre hinner beställas till den dagen.
export function pickupDayAllowed(day: { date: string; weekday: number; itemOnly?: boolean; tooLateFor?: string[] }, items: DeliItem[]) {
  const hasExtra = (item: DeliItem) => !!item.extraPickupDates?.some((d) => d.date === day.date);
  if (day.itemOnly && !items.some(hasExtra)) return false;
  return items.every(
    (item) =>
      !day.tooLateFor?.includes(item.slug) &&
      (!item.lastPickupDate || day.date <= item.lastPickupDate) &&
      (!item.pickupPeriod ||
        day.date < item.pickupPeriod.from ||
        day.date > item.pickupPeriod.to ||
        item.pickupPeriod.dates.includes(day.date)) &&
      (!item.pickupWeekdays || item.pickupWeekdays.includes(day.weekday) || hasExtra(item)),
  );
}

// id → namn som det står på kvittot, och pris. Ostarna och tillbehören kommer från det som är sparat i admin.
export function buildCatalog(items: DeliItem[]): Record<string, { name: string; priceSek: number }> {
  return Object.fromEntries(
    [...featuredItems, ...items].flatMap((item) =>
      item.variants.map((v) => [v.id, { name: v.label ? `${item.name}, ${v.label}` : item.name, priceSek: v.priceSek }]),
    ),
  );
}

// Varu-id som aldrig får användas av ostar eller tillbehör.
export const fixedVariantIds = featuredItems.flatMap((i) => i.variants.map((v) => v.id));
