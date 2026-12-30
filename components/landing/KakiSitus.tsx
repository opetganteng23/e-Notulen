import { Merek } from "@/components/Merek";

/** Isi mengikuti footer https://ailo.telkomuniversity.ac.id/. Bila situs itu berubah, perbarui di sini. */
const SITUS = "https://ailo.telkomuniversity.ac.id";
const KOLOM: [string, [string, string][]][] = [
  ["Explore", [["Research", "/research"], ["Projects", "/projects"], ["Team", "/team"], ["Labs", "/labs"], ["Services", "/services"], ["Books", "/books"], ["Partners", "/partners"]]],
  ["AILO", [["News", "/news"], ["About", "/#about"], ["Become a member", "/join"], ["Ajukan peminjaman", "/labs"]]],
];
const SOSIAL = [["Instagram", "https://instagram.com/ailo.telkomuniversity"], ["LinkedIn", "https://linkedin.com/company/ailo-telkomuniversity"], ["YouTube", "https://youtube.com/@ailotelkomuniversity"]];

export function KakiSitus({ tahun }: { tahun: number | string }) {
  return (
    <footer>
      <div className="wrap">
        <div className="fg">
          <div>
            <div className="brand"><Merek /></div>
            <p>AI Learning For Optimization, a Center of Excellence under Telkom University, Bandung.</p>
          </div>
          {KOLOM.map(([judul, isi]) => (
            <nav key={judul} aria-label={judul}>
              <h3>{judul}</h3>
              <ul>{isi.map(([label, ke]) => <li key={label}><a href={SITUS + ke}>{label}</a></li>)}</ul>
            </nav>
          ))}
          <div>
            <h3>Contact</h3>
            <ul>
              <li><a href={`${SITUS}/contact`}>Contact form</a></li>
              <li><a href="mailto:ailo@telkomuniversity.ac.id">ailo@telkomuniversity.ac.id</a></li>
              <li><a href="tel:+6285121568080">+62 851 2156 8080</a></li>
            </ul>
          </div>
        </div>
        <div className="alamat">
          <address><h3>Headquarters</h3>Gedung Panambulai Lantai 1, Telkom University Kampus Bandung, Jl. Telekomunikasi No. 1, Bandung, Jawa Barat 40257</address>
          <address><h3>Jakarta Chapter</h3>Jl. Daan Mogot No. KM 11, Cengkareng, Jakarta Barat 11710</address>
        </div>
        <div className="legal">
          <p>© {tahun} AILO · Telkom University Center of Excellence</p>
          <ul className="sosial">{SOSIAL.map(([label, url]) => <li key={label}><a href={url}>{label}</a></li>)}</ul>
        </div>
      </div>
    </footer>
  );
}
