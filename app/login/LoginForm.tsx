"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { api } from "@/lib/api-client";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      router.replace(next);
      router.refresh();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <Field label="Email">
        <input name="email" type="email" autoComplete="username" required className="field-input" />
      </Field>
      <Field label="Kata sandi">
        <input name="password" type="password" autoComplete="current-password" required className="field-input" />
      </Field>
      <Button type="submit" disabled={busy} className="w-full">{busy ? "Memproses…" : "Masuk"}</Button>
    </form>
  );
}
