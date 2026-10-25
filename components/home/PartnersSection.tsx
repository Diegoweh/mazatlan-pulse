import { cacheLife } from "next/cache";
import Image from "next/image";

import { partners, type Partner } from "@/content/partners";
import { todayInMazatlan } from "@/lib/time";
import { cn } from "@/lib/utils";

import { PartnerCarousel } from "./PartnerCarousel";

/**
 * Paid placements. Cached for hours, not built once, so a partner whose
 * `paidUntil` has passed drops off without a redeploy.
 */
export async function PartnersSection() {
  "use cache";
  cacheLife("hours");

  const live = livePartners(todayInMazatlan());
  if (live.length === 0) return null;

  return (
    <section aria-labelledby="partners-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-line pb-3">
        <div>
          <p className="eyebrow">Local businesses</p>
          <h2 id="partners-heading" className="mt-1 font-display text-2xl text-navy sm:text-3xl">
            Partners
          </h2>
        </div>
        {/* Disclosure sits with the cards, not in a footer: these spots are paid. */}
        <p className="text-xs text-muted">Partners pay to be featured here.</p>
      </div>

      <PartnerCarousel label="Local partners">
        {live.map((partner) => (
          <PartnerCard
            key={partner.slug}
            partner={partner}
            // Phones: 85% so the next card peeks past the edge. sm+: two per view.
            className="w-[85%] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)]"
          />
        ))}
      </PartnerCarousel>
    </section>
  );
}

/**
 * One partner, outside the home carousel: placed where the partner's service
 * answers a question the page raises (e.g. "how do I get to the stadium?").
 * Same paidUntil rule, same disclosure.
 */
export async function PartnerSpotlight({ slug, intro }: { slug: string; intro: string }) {
  "use cache";
  cacheLife("hours");

  const partner = livePartners(todayInMazatlan()).find((item) => item.slug === slug);
  if (!partner) return null;

  return (
    <aside aria-label={`Partner: ${partner.name}`} className="max-w-xl space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm leading-relaxed text-ink/80">{intro}</p>
        <p className="text-xs text-muted">Paid partner</p>
      </div>
      <PartnerCard partner={partner} />
    </aside>
  );
}

function livePartners(today: string): Partner[] {
  return partners.filter((partner) => !partner.paidUntil || partner.paidUntil >= today);
}

function PartnerCard({ partner, className }: { partner: Partner; className?: string }) {
  return (
    <article
      id={partner.slug}
      className={cn("card flex min-w-0 flex-col overflow-hidden", className)}
    >
      <div className="relative aspect-[16/10] bg-teal-wash">
        <Image
          src={partner.image.src}
          alt={partner.image.alt}
          fill
          sizes="(min-width: 640px) 480px, 85vw"
          className="object-cover"
        />
        {partner.logo ? (
          <div className="absolute bottom-3 left-3 h-16 w-16 overflow-hidden rounded-full border-2 border-white bg-white shadow-md">
            <Image src={partner.logo.src} alt={partner.logo.alt} fill sizes="64px" className="object-cover" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-ink">{partner.category}</p>
          <h3 className="mt-1 font-display text-xl text-navy">{partner.name}</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink/75">{partner.description}</p>
        </div>

        <dl className="divide-y divide-line rounded-lg border border-line text-sm">
          {partner.details.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 px-3 py-2">
              <dt className="shrink-0 text-muted">{row.label}</dt>
              <dd className="text-right font-semibold text-navy">{row.value}</dd>
            </div>
          ))}
        </dl>

        {partner.links.length > 0 ? (
          <div className="mt-auto flex flex-wrap gap-2">
            {partner.links.map((link, index) => (
              <a
                key={link.href}
                href={link.href}
                {...(link.kind === "phone"
                  ? {}
                  : { target: "_blank", rel: "sponsored noopener noreferrer" })}
                className={
                  index === 0
                    ? "btn-primary px-4 py-2 text-sm"
                    : "rounded-full border border-line px-4 py-2 text-sm font-semibold text-navy transition-colors hover:border-teal hover:text-teal-ink"
                }
              >
                {link.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
