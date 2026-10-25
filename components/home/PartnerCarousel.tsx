"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * Scroll-snap row with prev/next buttons. The scrolling itself is CSS, so
 * swipe works before hydration and without JS; the buttons are an extra for
 * mouse users and only show once there's actually something to scroll to.
 */
export function PartnerCarousel({ label, children }: { label: string; children: ReactNode }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const update = () =>
      setEdges({
        start: track.scrollLeft <= 1,
        end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 1,
      });

    update();
    track.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(track);
    return () => {
      track.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const step = (direction: 1 | -1) => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // One card plus the gap, so each press lands on the next snap point.
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: reduceMotion ? "auto" : "smooth" });
  };

  const scrollable = !(edges.start && edges.end);

  return (
    <div className="space-y-3">
      {/* -mx-5/px-5 lets cards run to the screen edge on phones while the first
          stays aligned with the heading; see CityAreas. */}
      <div
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label={label}
        className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-5 px-5 pt-1 pb-3 sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {children}
      </div>

      {scrollable ? (
        <div className="hidden justify-end gap-2 sm:flex">
          <ArrowButton label="Previous partners" disabled={edges.start} onClick={() => step(-1)}>
            ←
          </ArrowButton>
          <ArrowButton label="More partners" disabled={edges.end} onClick={() => step(1)}>
            →
          </ArrowButton>
        </div>
      ) : null}
    </div>
  );
}

function ArrowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-navy transition-colors hover:border-teal hover:text-teal-ink disabled:opacity-35 disabled:hover:border-line disabled:hover:text-navy"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}
