import { modelTumbler } from "@/components/tumbler";

export function ModelTumbler() {
  return (
    <section className="m-model" aria-labelledby="judul-model">
      <h2 id="judul-model">Model tumbler</h2>
      <div className="m-grid">
        {modelTumbler.map((m) => (
          <article className="m-kartu" key={m.nama} style={{ background: m.bg }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.foto.src} alt={m.nama} />
            <div className="m-kaca">
              <h3>{m.nama}</h3>
              <p>{m.ket}</p>
              <a href="#produk">Lihat katalog</a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
