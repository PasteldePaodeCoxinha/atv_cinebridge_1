import {
  integer,
  pgTable,
  text,
  numeric,
  timestamp,
  pgEnum,
  real,
  jsonb,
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
  genero: text().notNull(),
  duracao: integer().notNull(),
  orcamento: numeric({ precision: 14, scale: 2, mode: "number" }).notNull(),
  captacao: text().notNull(),
  localizacaoFilmagens: text("localizacao_filmagens").notNull(),
  prazo: timestamp().notNull(),
  estrategia: text().notNull().default("cosseno"),
  parametros: jsonb().$type<Record<string, number>>(),
  status: text().notNull().default("EM_RECOMENDACAO"),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});

export const papeisProjetoTable = pgTable("papel_projeto", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  projetoId: integer("projeto_id").notNull().references(() => projetoTable.id),
  papelProjeto: papelEnum("papel_projeto").notNull(),
  peso: integer().notNull(),
});

export const profissionalTable = pgTable("profissional", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  nome: text().notNull(),
  faixaPreco: numeric("faixa_preco", { precision: 12, scale: 2, mode: "number" }).notNull(),
  disponivelAPartirDe: timestamp("disponivel_a_partir_de").notNull().defaultNow(),
  localizacao: text().notNull(),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});

export const avaliacaoTable = pgTable("avaliacao", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  nota: integer().notNull(),
  comentario: text(),
  dataAvaliacao: timestamp("data_avaliacao").notNull().defaultNow(),
});

export const competenciaTable = pgTable("competencia", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  papel: papelEnum().notNull(),
  nivel: integer().notNull(),
});

export const historicoProfissionalProjetoTable = pgTable("historico_profissional_projeto", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  projetoId: integer("projeto_id").notNull().references(() => projetoTable.id),
  papelProfissional: papelEnum("papel_profissional").notNull(),
  dataAceitacao: timestamp("data_aceitacao").notNull().defaultNow(),
});

export const conviteTable = pgTable("convite", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  projetoId: integer("projeto_id").notNull().references(() => projetoTable.id),
  papel: papelEnum().notNull(),
  status: text().notNull().default("PENDENTE"),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
  respondidoEm: timestamp("respondido_em"),
});

export const recomendacaoTable = pgTable("recomendacao", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  projetoId: integer("projeto_id").notNull().references(() => projetoTable.id),
  conviteId: integer("convite_id").references(() => conviteTable.id),
  papelProfissional: papelEnum("papel_profissional").notNull(),
  score: real().notNull(),
  status: text().notNull().default("SUGERIDA"),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});

export const equipeTable = pgTable("equipe", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  projetoId: integer("projeto_id").notNull().unique().references(() => projetoTable.id),
  status: text().notNull(),
  dataFormacao: timestamp("data_formacao").notNull().defaultNow(),
});

export const membroEquipeTable = pgTable("membro_equipe", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  equipeId: integer("equipe_id").notNull().references(() => equipeTable.id),
  profissionalId: integer("profissional_id").notNull().references(() => profissionalTable.id),
  papel: papelEnum().notNull(),
});

export const auditoriaTable = pgTable("auditoria", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  tipo: text().notNull(),
  origem: text().notNull(),
  dados: jsonb().notNull(),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});
