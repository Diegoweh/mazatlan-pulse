import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { PartnersSection } from "@/components/home/PartnersSection";
import { PostcardMaker } from "@/components/magnets/PostcardMaker";
import { TourAffiliateWidget } from "@/components/tours/TourAffiliateWidget";
import { MAGNET_DESIGNS, MAX_PHOTOS, normalizeMagnetCode } from "@/lib/magnets";
import { getAffiliateDeals } from "@/services/affiliates/queries";
import { recordMagnetScan } from "@/services/magnets/server";

// Each URL is one person's magnet, not content: keep all of /m out of search.
export const metadata: Metadata = {
  title: "Your Mazatlán postcard",
  description: "Turn your own Mazatlán photos into a postcard to keep and share.",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ code: string }> };

const NEXT_STEPS = [
  { href: "/bus-routes", title: "Ride the buses", blurb: "Routes, stops and fares, checked in person." },
  { href: "/events", title: "What's on", blurb: "Concerts, festivals and nightlife this week." },
  { href: "/baseball", title: "Catch a Venados game", blurb: "Schedule, tickets and how to get there." },
];

async function MagnetExperience({ params }: Props) {
  const { code: rawCode } = await params;
  const code = normalizeMagnetCode(rawCode);
  // Request time only. Without this the shell prerender starts the scan RPC and
  // abandons it mid-flight, which can count a scan nobody made.
  await connection();
  // Counting the scan is also the lookup: null means unknown or disabled.
  const design = code ? await recordMagnetScan(code) : null;

  if (!code || !design) {
    return (
      <div className="max-w-xl space-y-4">
        <p className="eyebrow">Magnet not found</p>
        <h1 className="font-display text-4xl leading-tight text-navy">
          We couldn&apos;t find that magnet
        </h1>
        <p className="leading-relaxed text-ink/75">
          Try scanning the code again, or type the six characters printed under it at{" "}
          <Link href="/m" className="font-semibold text-teal-ink underline">
            mazatlanpulse.com.mx/m
          </Link>
          .
        </p>
      </div>
    );
  }

  const magnet = MAGNET_DESIGNS[design];
  const deals = await getAffiliateDeals({ featuredOnly: true, limit: 3 });

  return (
    <>
      <header className="flex items-center gap-5">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-teal-wash shadow-[var(--shadow-card)]">
          <Image src={magnet.image} alt={magnet.alt} fill sizes="112px" className="object-cover" priority />
        </div>
        <div>
          <p className="eyebrow">Your magnet · {magnet.label}</p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-navy sm:text-4xl">
            Make it your postcard
          </h1>
        </div>
      </header>

      <p className="max-w-2xl text-lg leading-relaxed text-ink/75">
        The magnet is our photo of Mazatlán. Add up to {MAX_PHOTOS} of your own and we&apos;ll
        turn them into a postcard you can save and send home.
      </p>

      <PostcardMaker code={code} />

      <section id="next" aria-labelledby="next-heading" className="scroll-mt-24 space-y-8 border-t border-line pt-12">
        <div>
          <p className="eyebrow">Still in town?</p>
          <h2 id="next-heading" className="mt-1 font-display text-2xl text-navy sm:text-3xl">
            More Mazatlán, from people who live here
          </h2>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {NEXT_STEPS.map((step) => (
            <li key={step.href}>
              <Link href={step.href} className="card card-interactive block h-full p-5">
                <p className="font-semibold text-navy">{step.title} →</p>
                <p className="mt-1 text-sm leading-relaxed text-ink/70">{step.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>

        <TourAffiliateWidget deals={deals} placement="grid" heading="Tours worth booking" />

        <PartnersSection />
      </section>
    </>
  );
}

export default function MagnetPage({ params }: Props) {
  return (
    <div className="page-shell space-y-10">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-[14px] bg-navy/[0.04]" aria-hidden />}>
        <MagnetExperience params={params} />
      </Suspense>
    </div>
  );
}
