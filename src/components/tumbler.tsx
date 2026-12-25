import hijau from "@/assets/hijau.png";
import hitam from "@/assets/hitam.png";
import krem from "@/assets/krem.png";
import pink from "@/assets/pink.png";
import biru from "@/assets/biru.png";

import gagang from "@/assets/model-gagang.png";
import botol from "@/assets/model-botol.png";
import travel from "@/assets/model-travel.png";
import anak from "@/assets/model-anak.png";

import azul from "@/assets/model-azul.png";
import slim from "@/assets/model-slim.png";
import jinjing from "@/assets/model-jinjing.png";

// Model dikenali dari kata pada nama produk.
export const modelTumbler = [
  { cocok: /azul/i, foto: azul, nama: "Azul", warna: "Blue Azul", ket: "Botol bermotif biru dan putih.", bg: "#1f3a93", unggulan: true },
  { cocok: /jinjing/i, foto: jinjing, nama: "Botol Jinjing", warna: "Hitam Jinjing", ket: "Tumbler hitam dengan pegangan jinjing.", bg: "#35383d" },
  { cocok: /slim|termos/i, foto: slim, nama: "Termos Slim", warna: "Abu Slim", ket: "Termos ramping, abu-abu dan hitam.", bg: "#5c646b" },
  { cocok: /gagang|jumbo|handle/i, foto: gagang, nama: "Jumbo Gagang", warna: "Pink Jumbo", ket: "Ukuran besar dengan gagang dan sedotan.", bg: "#c2307a" },
  { cocok: /flip|owala/i, foto: botol, nama: "Botol Flip", warna: "Sage Flip", ket: "Botol ramping dengan tutup flip.", bg: "#5f7040" },
  { cocok: /travel|mug/i, foto: travel, nama: "Travel Mug", warna: "Blue Mug", ket: "Mug perjalanan bergagang.", bg: "#2c6f9e" },
  { cocok: /anak|kids|selempang/i, foto: anak, nama: "Botol Anak", warna: "Blue Kids", ket: "Botol anak dengan tali selempang.", bg: "#3f8fa8" },
];

// Cocokkan nama warna di database dengan foto dan tema latar.
const daftar = [
  { cocok: /hijau|sage|mint|matcha/i, bg: "#35602f", isi: "#a9c77a", foto: hijau },
  { cocok: /hitam|abu|black|midnight/i, bg: "#35383d", isi: "#8b9199", foto: hitam },
  { cocok: /pink|coral|merah|rose|peach/i, bg: "#c65f7b", isi: "#f7b3c0", foto: pink },
  { cocok: /biru|navy|blue|ocean/i, bg: "#263b8f", isi: "#8da6f0", foto: biru },
  { cocok: /putih|krem|cream|beige|ivory/i, bg: "#8a6f52", isi: "#efe6d3", foto: krem },
];

// Produk tanpa kata kunci model di atas memakai model klasik (ditampilkan satu saja).
export const modelKlasik = (nama: string) => !modelTumbler.some((m) => m.cocok.test(nama));

export function temaWarna(warna: string) {
  return daftar.find((t) => t.cocok.test(warna)) ?? daftar[4];
}

export function Tumbler({ warna, nama = "" }: { warna: string; nama?: string }) {
  const model = modelTumbler.find((m) => m.cocok.test(nama));
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="tumbler" src={(model ?? temaWarna(warna)).foto.src} alt={`${nama || "Tumbler"} warna ${warna}`} draggable={false} />;
}
