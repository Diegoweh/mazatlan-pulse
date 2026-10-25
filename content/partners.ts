/**
 * Local partners: businesses that pay a monthly fee for a spot on the home page.
 *
 * Copy is ours, written from what each partner sent — not pasted from their
 * social posts. Paid placement is disclosed next to the cards and every outbound
 * link is rel="sponsored".
 *
 * `paidUntil` (YYYY-MM-DD, Mazatlán date) hides a card the day after its month
 * runs out, so a lapsed partner never stays up by accident. Leave it unset only
 * for a partner you've agreed to show indefinitely.
 */
export interface Partner {
  slug: string;
  name: string;
  category: string;
  description: string;
  image: { src: string; alt: string };
  logo?: { src: string; alt: string };
  /** Short label/value rows: hours, prices, location. */
  details: { label: string; value: string }[];
  links: { label: string; href: string; kind: "phone" | "whatsapp" | "instagram" | "facebook" | "web" }[];
  paidUntil?: string;
}

export const partners: Partner[] = [
  {
    slug: "el-naufragio",
    name: "El Naufragio Food & Drinks",
    category: "Restaurant · Marina Mazatlán",
    description:
      "Home-style cooking, reinvented. Breakfast, brunch, lunch and dinner, plus coffee, mocktails and cocktails, across from Dock 3 at the marina.",
    image: {
      src: "/images/partners/el-naufragio/naufragio-banner.jpg",
      alt: "Cinnamon-sugar French toast topped with strawberries, blueberries and whipped cream, an orange cocktail behind it.",
    },
    logo: {
      src: "/images/partners/el-naufragio/naufragio-logo.png",
      alt: "El Naufragio logo",
    },
    details: [
      { label: "Wed–Sat", value: "12:00 pm – 8:00 pm" },
      { label: "Sunday", value: "8:30 am – 4:00 pm" },
      { label: "Where", value: "Blvd. Marina Mazatlán 2205, Local 12" },
    ],
    links: [
      { label: "Reserve: 669 270 8827", href: "tel:+526692708827", kind: "phone" },
      { label: "Instagram", href: "https://www.instagram.com/elnaufragio.mzt", kind: "instagram" },
      { label: "Facebook", href: "https://www.facebook.com/elnaufragiomzt", kind: "facebook" },
    ],
  },
  {
    slug: "rafael-serrano-auriga",
    name: "Rafael Serrano · Auriga & Pulmonía Tours",
    category: "Guided city tours",
    description:
      "One fixed price and no clock running: a guided city tour by pulmonía or auriga, the little red truck, with a food stop and a tequila tasting. Golden Zone, the Malecón, Centro, the cathedral, Olas Altas and the viewpoints, at your own pace.",
    image: {
      src: "/images/partners/rafael-serrano/rafael-serrano-banner.webp",
      alt: "White pulmonías driving along the cobbled seafront at Olas Altas, palm trees and the deer statue behind them.",
    },
    details: [
      { label: "Pulmonía · 1–4 people", value: "$130 USD per vehicle" },
      { label: "Auriga · 5–8 people", value: "$180 USD per vehicle" },
      { label: "Both include", value: "City tour, food stop, tequila tasting" },
      { label: "On board", value: "Cooler with beer, soda and water, no extra cost" },
    ],
    links: [{ label: "Book: 669 267 5754", href: "tel:+526692675754", kind: "phone" }],
  },
];
