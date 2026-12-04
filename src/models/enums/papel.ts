export const Papel = {
  DIRETOR: "DIRETOR",
  DIRETOR_FOTOGRAFIA: "DIRETOR_FOTOGRAFIA",
  SONOPLASTA: "SONOPLASTA",
  EDITOR: "EDITOR",
  ROTEIRISTA: "ROTEIRISTA",
  EFEITOS_VISUAIS: "EFEITOS_VISUAIS",
} as const;

export type Papel = (typeof Papel)[keyof typeof Papel];

export const PAPEIS: readonly Papel[] = Object.values(Papel);

const INDICES: Record<Papel, number> = {
  DIRETOR: 0,
  DIRETOR_FOTOGRAFIA: 1,
  SONOPLASTA: 2,
  EDITOR: 3,
  ROTEIRISTA: 4,
  EFEITOS_VISUAIS: 5,
};

export function indicePapel(papel: Papel): number {
  return INDICES[papel];
}

export function ehPapel(valor: unknown): valor is Papel {
  return typeof valor === "string" && (PAPEIS as readonly string[]).includes(valor);
}
