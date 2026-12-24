import hijau from "@/assets/hijau.png";
import hitam from "@/assets/hitam.png";
import krem from "@/assets/krem.png";
import pink from "@/assets/pink.png";
import biru from "@/assets/biru.png";

// Cocokkan nama warna di database dengan foto dan tema latar.
const daftar = [
  { cocok: /hijau|sage|mint|matcha/i, bg: "#35602f", isi: "#a9c77a", foto: hijau },
  { cocok: /hitam|abu|black|midnight/i, bg: "#35383d", isi: "#8b9199", foto: hitam },
  { cocok: /pink|coral|merah|rose|peach/i, bg: "#c65f7b", isi: "#f7b3c0", foto: pink },
  { cocok: /biru|navy|blue|ocean/i, bg: "#263b8f", isi: "#8da6f0", foto: biru },
  { cocok: /putih|krem|cream|beige|ivory/i, bg: "#8a6f52", isi: "#efe6d3", foto: krem },
];

export function temaWarna(warna: string) {
  return daftar.find((t) => t.cocok.test(warna)) ?? daftar[4];
}

export function Tumbler({ warna }: { warna: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="tumbler" src={temaWarna(warna).foto.src} alt={`Tumbler warna ${warna}`} draggable={false} />;
}
