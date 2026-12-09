"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Card } from "@/components/ui";
import { ROLES } from "@/lib/klasifikasi";
import { api } from "@/lib/api-client";

type U = { id: string; nama: string; email: string; nip: string; jabatan: string; roles: string[]; aktif: boolean; menunggu?: boolean };
const kosong: U = { id: "", nama: "", email: "", nip: "", jabatan: "", roles: [], aktif: true };

export function PenggunaClient({ list }: { list: U[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<U | null>(null);
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setErr("");
    try {
      const body = { ...edit, password: pw || undefined };
      if (edit.id) await api(`/api/users/${edit.id}`, { method: "PATCH", json: body });
      else await api("/api/users", { method: "POST", json: body });
      setEdit(null);
      setPw("");
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="space-y-4">
      {!edit && <Button onClick={() => setEdit({ ...kosong })}>+ Tambah pengguna</Button>}
      {edit && (
        <Card title={edit.menunggu ? `Setujui pendaftar: ${edit.nama} (pilih peran, lalu Simpan)` : edit.id ? `Ubah ${edit.nama}` : "Pengguna baru"}>
          <form onSubmit={simpan} className="grid gap-3 sm:grid-cols-2">
            {err && <div className="sm:col-span-2"><Alert tone="error">{err}</Alert></div>}
            <input className="field-input" placeholder="Nama" value={edit.nama} onChange={(e) => setEdit({ ...edit, nama: e.target.value })} required />
            <input className="field-input" type="email" placeholder="Email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} required />
            <input className="field-input" placeholder="NIP" value={edit.nip} onChange={(e) => setEdit({ ...edit, nip: e.target.value })} />
            <input className="field-input" placeholder="Jabatan" value={edit.jabatan} onChange={(e) => setEdit({ ...edit, jabatan: e.target.value })} />
            <input className="field-input" type="password" placeholder={edit.id ? "Kata sandi baru (kosongkan bila tetap)" : "Kata sandi awal (min. 8)"} value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required={!edit.id} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.aktif} onChange={(e) => setEdit({ ...edit, aktif: e.target.checked })} /> Aktif</label>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              {ROLES.map((r) => (
                <label key={r} className="flex items-center gap-1.5 text-sm capitalize">
                  <input type="checkbox" checked={edit.roles.includes(r)} onChange={(e) => setEdit({ ...edit, roles: e.target.checked ? [...edit.roles, r] : edit.roles.filter((x) => x !== r) })} /> {r}
                </label>
              ))}
            </div>
            <div className="flex gap-2 sm:col-span-2"><Button type="submit">Simpan</Button><Button type="button" variant="ghost" onClick={() => setEdit(null)}>Batal</Button></div>
          </form>
        </Card>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((x) => (
          <li key={x.id} className="rounded-md border border-slate-200 bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-medium">{x.nama}</div><div className="truncate text-xs text-slate-500">{x.email}{x.jabatan && ` · ${x.jabatan}`}</div></div>
              <button className="inline-flex min-h-11 items-center px-3 text-sm font-medium text-brand" onClick={() => { setEdit({ ...x, aktif: x.menunggu ? true : x.aktif }); setPw(""); }}>{x.menunggu ? "Tinjau" : "Ubah"}</button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">{x.roles.map((r) => <Badge key={r}>{r}</Badge>)}{x.menunggu ? <Badge tone="amber">menunggu persetujuan</Badge> : !x.aktif && <Badge tone="red">nonaktif</Badge>}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
