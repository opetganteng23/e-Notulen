import { Segmen } from "@/components/ui";
import { dateToWibYmd, semester } from "@/lib/time";

/** Pilihan periode Rekap survei dan Paket audit: semester ini, semester lalu, tahun ini, atau tanggal sendiri. */
export function PeriodeBar({ path, dari, sampai, unit, atur }: { path: string; dari: string; sampai: string; unit?: string; atur: boolean }) {
  const y = dateToWibYmd(new Date()).slice(0, 4);
  const url = (p: { dari: string; sampai: string }, x: Record<string, string> = {}) => `${path}?${new URLSearchParams({ ...p, ...(unit ? { unit } : {}), ...x })}`;
  const opsi = [
    { label: "Semester ini", p: semester(0) },
    { label: "Semester lalu", p: semester(-1) },
    { label: y, p: { dari: `${y}-01-01`, sampai: `${y}-12-31` } },
  ];
  const cocok = atur ? undefined : opsi.find((o) => o.p.dari === dari && o.p.sampai === sampai);
  return <Segmen label="Periode" items={[...opsi.map((o) => ({ href: url(o.p), label: o.label, aktif: o === cocok })), { href: url({ dari, sampai }, { atur: "1" }), label: "Atur", aktif: !cocok }]} />;
}

/** Isian tanggal (saat "Atur") dan pilihan unit untuk auditor. */
export function FormPeriode({ path, dari, sampai, unit, units, tampilTanggal }: { path: string; dari: string; sampai: string; unit?: string; units: { id: string; nama: string }[]; tampilTanggal: boolean }) {
  if (!tampilTanggal && !units.length) return null;
  return (
    <form action={path} className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex sm:flex-wrap sm:items-end">
      {tampilTanggal ? (
        <>
          <input type="hidden" name="atur" value="1" />
          <label className="block sm:w-44"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">Dari</span><input type="date" name="dari" defaultValue={dari} className="field-input" /></label>
          <label className="block sm:w-44"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">Sampai</span><input type="date" name="sampai" defaultValue={sampai} className="field-input" /></label>
        </>
      ) : (
        <><input type="hidden" name="dari" value={dari} /><input type="hidden" name="sampai" value={sampai} /></>
      )}
      {units.length > 0 && (
        <label className="block sm:min-w-56"><span className="mb-1.5 block text-[13px] font-semibold text-slate-900">Unit</span>
          <select name="unit" defaultValue={unit ?? ""} className="field-input"><option value="">Semua unit</option>{units.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</select>
        </label>
      )}
      <button className="min-h-11 rounded-md border border-field bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-100">Terapkan</button>
    </form>
  );
}
