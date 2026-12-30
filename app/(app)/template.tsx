/** Dipasang ulang setiap pindah halaman, sehingga isi halaman muncul dengan gerak masuk (lihat gerak.css). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="g-halaman">{children}</div>;
}
