"use client";

export function TombolCetak() {
  return (
    <button type="button" className="button primary" onClick={() => window.print()}>
      Cetak / simpan PDF
    </button>
  );
}
