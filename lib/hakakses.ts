import { HttpError } from "@/lib/http";

/**
 * Peran auditor membuka data LINTAS unit, jadi admin satu unit tidak boleh memberikannya
 * (atau mencabut dari akun lain). Peran ini hanya dibuat lewat skrip server: npm run admin / seed.
 * Akun yang sudah auditor tetap boleh diubah selama peran auditornya tidak berubah.
 */
export function tolakAuditorBaru(rolesBaru: readonly string[], rolesLama: readonly string[]) {
  if (rolesBaru.includes("auditor") !== rolesLama.includes("auditor")) {
    throw new HttpError(403, "Peran auditor (lintas unit) tidak bisa diubah dari halaman ini. Hubungi pengelola sistem.");
  }
}

/** Admin unit otomatis memenuhi syarat menjadi notulis di rapat unitnya (boleh memilih dirinya sendiri). */
export const bisaJadiNotulis = (roles: readonly string[]) => roles.includes("notulis") || roles.includes("admin");
