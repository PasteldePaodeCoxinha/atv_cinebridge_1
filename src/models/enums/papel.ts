export const Papel = {
    DIRETOR: 0,
    DIRETOR_FOTOGRAFIA: 1,
    SONOPLASTA: 2,
    EDITOR: 3,
    ROTEIRISTA: 4,
    EFEITOS_VISUAIS: 5
}
type Papel = (typeof Papel)[keyof typeof Papel]