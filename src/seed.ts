import { db } from "./db/client.ts";
import { ProfissionalRepositorioDrizzle, type NovoProfissional } from "./repositorios/profissionalRepositorio.ts";
import { Papel } from "./models/enums/papel.ts";

type Perfil = Omit<NovoProfissional, "avaliacoes"> & { notas: number[] };

const p = (
  nome: string,
  localizacao: string,
  faixaPreco: number,
  competencias: [keyof typeof Papel, number][],
  notas: number[],
): Perfil => ({
  nome,
  localizacao,
  faixaPreco,
  competencias: competencias.map(([papel, nivel]) => ({ papel: Papel[papel], nivel })),
  notas,
});

const perfis: Perfil[] = [
  p("Ana Duarte", "Sao Paulo", 18000, [["DIRETOR", 9]], [5, 5, 4, 5]),
  p("Bruno Lacerda", "Rio de Janeiro", 12000, [["DIRETOR", 7], ["ROTEIRISTA", 4]], [4, 4, 5]),
  p("Carla Menezes", "Sao Paulo", 7000, [["DIRETOR", 5]], [3, 4]),
  p("Diego Faria", "Belo Horizonte", 15000, [["DIRETOR_FOTOGRAFIA", 9]], [5, 4, 5, 5, 4]),
  p("Elisa Prado", "Sao Paulo", 9000, [["DIRETOR_FOTOGRAFIA", 7], ["EDITOR", 3]], [4, 4, 4]),
  p("Fabio Nunes", "Rio de Janeiro", 5000, [["DIRETOR_FOTOGRAFIA", 5]], [3, 3, 4]),
  p("Gabriela Rocha", "Sao Paulo", 8000, [["SONOPLASTA", 9]], [5, 5, 5]),
  p("Heitor Salles", "Curitiba", 5500, [["SONOPLASTA", 7], ["EDITOR", 5]], [4, 4]),
  p("Iara Campos", "Sao Paulo", 3500, [["SONOPLASTA", 5]], [3, 4, 3]),
  p("Joao Vidal", "Sao Paulo", 11000, [["EDITOR", 9]], [5, 4, 5]),
  p("Karina Matos", "Rio de Janeiro", 7500, [["EDITOR", 7], ["EFEITOS_VISUAIS", 4]], [4, 5, 4, 4]),
  p("Lucas Pires", "Belo Horizonte", 4000, [["EDITOR", 5]], [3, 3]),
  p("Marina Teles", "Sao Paulo", 14000, [["ROTEIRISTA", 9]], [5, 5, 4]),
  p("Nelson Braga", "Rio de Janeiro", 8000, [["ROTEIRISTA", 7], ["DIRETOR", 4]], [4, 4, 4]),
  p("Olivia Freitas", "Porto Alegre", 4500, [["ROTEIRISTA", 5]], [4, 3]),
  p("Paulo Xavier", "Sao Paulo", 20000, [["EFEITOS_VISUAIS", 9]], [5, 5, 5, 4]),
  p("Queila Andrade", "Sao Paulo", 10000, [["EFEITOS_VISUAIS", 7], ["EDITOR", 4]], [4, 4, 5]),
  p("Rafael Moura", "Curitiba", 5000, [["EFEITOS_VISUAIS", 5]], [3, 4]),
  p("Sofia Antunes", "Sao Paulo", 16000, [["DIRETOR", 8], ["ROTEIRISTA", 6]], [5, 4, 4]),
  p("Tiago Ribeiro", "Sao Paulo", 6000, [["DIRETOR_FOTOGRAFIA", 6], ["SONOPLASTA", 3]], [4, 3]),
];

const repositorio = new ProfissionalRepositorioDrizzle(db);
const existentes = await repositorio.listar();

if (existentes.length > 0) {
  console.log(`Seed ignorado: ja existem ${existentes.length} profissionais.`);
} else {
  for (const { notas, ...dados } of perfis) {
    await repositorio.criar({ ...dados, avaliacoes: notas.map((nota) => ({ nota })) });
  }
  console.log(`Seed concluido: ${perfis.length} profissionais cadastrados.`);
}
process.exit(0);
