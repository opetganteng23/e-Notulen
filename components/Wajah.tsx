/** Lima wajah skala survei: 1 sangat kurang sampai 5 sangat baik. */
export const LABEL_WAJAH = ["Sangat kurang", "Kurang", "Cukup", "Baik", "Sangat baik"];
const WARNA = ["#f5b5ae", "#fccfa8", "#ffe39a", "#cbe8c4", "#9bdcb6"];
const MULUT = ["M17 35q8-9 16 0", "M18 34q7-5 14 0", "M18 33h14", "M17 31q8 7 16 0", "M16 30h18q-2 10-9 10t-9-10z"];

export function Wajah({ nilai, ukuran = 48, redup }: { nilai: number; ukuran?: number; redup?: boolean }) {
  const i = Math.max(1, Math.min(5, Math.round(nilai))) - 1;
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 50 50" aria-hidden className={`shrink-0 ${redup ? "opacity-50" : ""}`}>
      <circle cx="25" cy="25" r="24" fill={redup ? "#dfdad1" : WARNA[i]} />
      <circle cx="17" cy="20" r="2.8" fill="#063d48" /><circle cx="33" cy="20" r="2.8" fill="#063d48" />
      <path d={MULUT[i]} fill={i === 4 ? "#063d48" : "none"} stroke="#063d48" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
