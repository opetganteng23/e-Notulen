"use client";
import type { ComponentProps } from "react";

/** Select yang langsung mengirim form filter saat pilihannya berubah. */
export function PilihKirim(p: ComponentProps<"select">) {
  return <select {...p} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
