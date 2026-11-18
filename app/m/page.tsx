import type { Metadata } from "next";

import { MagnetCodeForm } from "@/components/magnets/MagnetCodeForm";

export const metadata: Metadata = {
  title: "Enter your magnet code",
  robots: { index: false, follow: false },
};

/** Fallback for a magnet whose QR is scratched: the code is printed under it. */
export default function MagnetCodePage() {
  return (
    <div className="page-shell">
      <div className="max-w-md space-y-5">
        <p className="eyebrow">Mazatlán magnets</p>
        <h1 className="font-display text-4xl leading-tight text-navy">Enter your magnet code</h1>
        <p className="leading-relaxed text-ink/75">
          It&apos;s the six characters printed under the QR code on your magnet.
        </p>
        <MagnetCodeForm />
      </div>
    </div>
  );
}
