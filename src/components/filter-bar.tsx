import { MemuatForm } from "@/components/memuat-aksi";

type Pilihan = { nilai: string; label: string };
type Filter = { name: string; label: string; options: Pilihan[] };

export function FilterBar({
  action,
  query,
  filters = [],
  placeholder = "Cari...",
}: {
  action: string;
  query: Record<string, string | undefined>;
  filters?: Filter[];
  placeholder?: string;
}) {
  return (
    <search aria-label="Pencarian dan penyaringan">
      <form className="filter-form" action={action} method="get">
        <label className="field">
          <span>Kata kunci</span>
          <input
            type="search"
            name="q"
            defaultValue={query.q}
            placeholder={placeholder}
            autoComplete="off"
            maxLength={100}
          />
        </label>
        {filters.map((filter) => (
          <label className="field" key={filter.name}>
            <span>{filter.label}</span>
            <select name={filter.name} defaultValue={query[filter.name] ?? ""}>
              <option value="">Semua</option>
              {filter.options.map((option) => (
                <option key={option.nilai} value={option.nilai}>{option.label}</option>
              ))}
            </select>
          </label>
        ))}
        <button className="button secondary" type="submit">Terapkan</button>
        <a className="button button-quiet" href={action}>Reset</a>
        <MemuatForm teks="Memuat data..." />
      </form>
    </search>
  );
}
