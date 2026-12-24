"use client";

import { useState } from "react";
import "./liquid.css";

export function RatingCair({ awal = 0 }: { awal?: number }) {
  const [nilai, setNilai] = useState(awal);
  return (
    <fieldset className="rating-cair">
      <legend>Beri rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} data-isi={n <= nilai ? "" : undefined}>
          <input type="radio" name="rating" value={n} checked={nilai === n} onChange={() => setNilai(n)} required aria-label={`${n} bintang`} />
          <span aria-hidden="true">★</span>
        </label>
      ))}
    </fieldset>
  );
}
