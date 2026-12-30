"use client";
import { useEffect } from "react";

const BAGIAN = "section:not(.hero) h2, .steps > li, .bento > li, .carry, .pts > li, .two > *, .facts > div, .end .wrap > p, .end .cta";

/** Bagian landing muncul saat digulir. Isi yang sudah terlihat, tanpa JS, atau dengan "kurangi gerakan" langsung tampil biasa. */
export function Gerak() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const amati = new IntersectionObserver(
      (list) => {
        for (const e of list) {
          if (!e.isIntersecting) continue;
          amati.unobserve(e.target);
          e.target.classList.replace("pre", "tampil");
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    const semua = [...document.querySelectorAll<HTMLElement>(BAGIAN.split(", ").map((x) => `.lp-root ${x}`).join(", "))].filter((el) => el.getBoundingClientRect().top > innerHeight);
    for (const el of semua) {
      const urutan = el.matches("li, .two > *, .facts > div") ? [...el.parentElement!.children].indexOf(el) : 0;
      el.style.setProperty("--urut", String(urutan));
      el.classList.add("pre");
      amati.observe(el);
    }
    return () => {
      amati.disconnect();
      semua.forEach((el) => el.classList.remove("pre", "tampil"));
    };
  }, []);
  return null;
}
