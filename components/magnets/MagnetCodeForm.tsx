"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { normalizeMagnetCode } from "@/lib/magnets";

export function MagnetCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const code = normalizeMagnetCode(value);
        if (!code) {
          setInvalid(true);
          return;
        }
        router.push(`/m/${code}`);
      }}
    >
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-muted">Magnet code</span>
        <input
          value={value}
          onChange={(event) => {
            setValue(event.target.value.toUpperCase());
            setInvalid(false);
          }}
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={invalid}
          placeholder="K7M2QX"
          className="w-full rounded-lg border border-line bg-surface px-3 py-3 font-mono text-xl tracking-[0.3em] text-navy"
        />
      </label>
      <p role="status" className="min-h-5 text-sm text-coral-ink">
        {invalid ? "That doesn't look like a magnet code. It's six letters and numbers." : null}
      </p>
      <button type="submit" className="btn-primary px-6 py-3 text-base">
        Open my postcard
      </button>
    </form>
  );
}
