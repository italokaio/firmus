"use client";

import * as React from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PropertyOption {
  id: string;
  origem: string;
}

/**
 * Seleção múltipla de imóveis com busca por nome. Nada selecionado = carteira toda.
 * Quem controla o estado (e a URL) é a página; aqui só se escolhe e se limpa.
 */
export function PropertyFilter({
  options,
  selected,
  onChange,
}: {
  options: PropertyOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const visible = options.filter((option) => option.origem.toLowerCase().includes(search.trim().toLowerCase()));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  const label =
    selected.length === 0
      ? "Todos os imóveis"
      : selected.length === 1
        ? (options.find((option) => option.id === selected[0])?.origem ?? "1 imóvel")
        : `${selected.length} imóveis`;

  return (
    <div ref={rootRef} className="relative flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-56 justify-between"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0" />
      </Button>
      {selected.length > 0 && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])}>
          <X className="size-4" />
          Limpar filtro
        </Button>
      )}
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 flex w-72 flex-col gap-2 rounded-md border border-border bg-card p-2 shadow-lg">
          <Input
            autoFocus
            placeholder="Buscar imóvel"
            aria-label="Buscar imóvel"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <ul role="listbox" aria-multiselectable className="flex max-h-64 flex-col overflow-y-auto">
            {visible.length === 0 && <li className="px-2 py-2 text-sm text-muted-foreground">Nenhum imóvel encontrado.</li>}
            {visible.map((option) => {
              const checked = selected.includes(option.id);
              return (
                <li key={option.id} role="option" aria-selected={checked}>
                  <button
                    type="button"
                    onClick={() => toggle(option.id)}
                    className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent", checked && "font-medium")}
                  >
                    <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border border-border", checked && "border-primary bg-primary text-primary-foreground")}>
                      {checked && <Check className="size-3" />}
                    </span>
                    <span className="truncate">{option.origem}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
