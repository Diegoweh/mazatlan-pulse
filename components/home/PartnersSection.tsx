import { cacheLife } from "next/cache";
import Image from "next/image";

import { partners, type Partner } from "@/content/partners";
import { todayInMazatlan } from "@/lib/time";

import { PartnerCarousel } from "./PartnerCarousel";

/**
 * Paid placements. Cached for hours, not built once, so a partner whose
 * `paidUntil` has passed drops off without a redeploy.
 */
export async function PartnersSection() {
  "use cache";
  cacheLife("hours");

  const today = todayInMazatlan();
  const live = partners.filter((partner) => !partner.paidUntil || partner.paidUntil >= today);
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
          <PartnerCard key={partner.slug} partner={partner} />
        ))}
      </PartnerCarousel>
    </section>
  );
}

function PartnerCard({ partner }: { partner: Partner }) {
  return (
    <article
      id={partner.slug}
      // Phones: 85% so the next card peeks past the edge. sm+: two per view.
      className="card flex w-[85%] shrink-0 snap-start flex-col overflow-hidden sm:w-[calc((100%-1.25rem)/2)]"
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
