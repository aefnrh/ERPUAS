import type { CSSProperties } from "react";

// Urutan munculnya 24 garis: tersebar merata, bukan berurutan searah jarum jam.
const URUTAN = [0, 12, 6, 18, 3, 15, 9, 21, 1, 13, 7, 19, 4, 16, 10, 22, 2, 14, 8, 20, 5, 17, 11, 23];

export function Cincin() {
  return (
    <svg className="cincin" viewBox="0 0 100 100" aria-hidden="true">
      {URUTAN.map((posisi, giliran) => (
        <line key={posisi} x1="47" y1="10" x2="53" y2="10"
          transform={`rotate(${posisi * 15} 50 50)`}
          style={{ "--giliran": giliran } as CSSProperties} />
      ))}
    </svg>
  );
}

export function LayarMemuat({ teks = "Memuat..." }: { teks?: string }) {
  return (
    <div className="layar-memuat" role="status">
      <Cincin />
      <p>{teks}</p>
    </div>
  );
}
