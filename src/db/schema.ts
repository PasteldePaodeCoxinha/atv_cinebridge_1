import {
  integer,
  pgTable,
  text,
  numeric,
  timestamp,
  pgEnum,
  boolean,
} from "drizzle-orm/pg-core";

export const papelEnum = pgEnum("papel", [
  "DIRETOR",
  "DIRETOR_FOTOGRAFIA",
  "SONOPLASTA",
  "EDITOR",
  "ROTEIRISTA",
  "EFEITOS_VISUAIS",
]);

export const projetoTable = pgTable("projeto", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  genero: text(),
  duracao: integer(),
  orcamento: numeric({ scale: 10, precision: 2 }),
  captacao: text(),
  localizacaoFilmagens: text("localizacao_filmagens"),
  prazo: timestamp(),
});

export const papeisProjetoTable = pgTable("papel_projeto", {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    projetoId: integer("projeto_id").references(() => projetoTable.id),
    papelProjeto: papelEnum("papel_projeto"),
    peso: integer()
});

export const profissionalTable = pgTable("profissional", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  nome: text(),
  faixaPreco: numeric({ scale: 8, precision: 2 }),
  disponibilidade: text(),
  localizacao: text(),
  vetorCompetencias: integer()
});

export const avaliacaoTable = pgTable("avaliacao", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").references(() => profissionalTable.id),
  nota: integer(),
  comentario: text(),
  dataAvaliacao: timestamp("data_avaliacao")
});

export const competenciaTable = pgTable("competencia", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").references(() => profissionalTable.id),
  nivel: integer()
});

export const historicoProfissionalProjetoTable = pgTable("historico_profissional_projeto", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").references(() => profissionalTable.id),
  projetoId: integer("projeto_id").references(() => projetoTable.id),
  papelProfissional: papelEnum("papel_profissional"),
  dataAceitacao: timestamp("data_aceitacao")
});

export const conviteTable = pgTable("convite", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").references(() => profissionalTable.id),
  projetoId: integer("projeto_id").references(() => projetoTable.id),
  confirmado: boolean()
});

export const recomendacaoTable = pgTable("recomendacao", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").references(() => profissionalTable.id),
  projetoId: integer("projeto_id").references(() => projetoTable.id),
  papelProfissional: papelEnum("papel_profissional"),
  aceitado: boolean()
});
