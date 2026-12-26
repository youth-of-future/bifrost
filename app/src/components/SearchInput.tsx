import { Search, X } from "lucide-react";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  /** Input id (one search box per page; defaults to the programme search id used since AP-01). */
  id?: string;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search programmes or universities",
  label = "Search",
  id = "programme-search",
}: SearchInputProps) {
  return (
    <div className="ap-search">
      <label className="visually-hidden" htmlFor={id}>
        {label}
      </label>
      <Search className="ap-search__icon" size={16} aria-hidden="true" />
      <input
        id={id}
        className="ap-input ap-search__input"
        type="search"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button type="button" className="ap-search__clear" aria-label="Clear search" onClick={() => onChange("")}>
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
