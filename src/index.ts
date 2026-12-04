import "dotenv/config";
import { construirApp } from "./app.ts";
import { db } from "./db/client.ts";
import AuditoriaRecomendacao from "./models/classes/concretes/auditoriaRecomendacao.ts";
import BarramentoEventos from "./models/classes/concretes/barramentoEventos.ts";
import NotificadorEmail from "./models/classes/concretes/notificadorEmail.ts";
import NotificadorInterno from "./models/classes/concretes/notificadorInterno.ts";
import ReatorConvites from "./models/classes/concretes/reatorConvites.ts";
import OrquestradorPadrao from "./models/classes/concretes/orquestradorPadrao.ts";
import { AuditoriaRepositorioDrizzle } from "./repositorios/auditoriaRepositorio.ts";
import { ProfissionalRepositorioDrizzle } from "./repositorios/profissionalRepositorio.ts";
import { ProjetoRepositorioDrizzle } from "./repositorios/projetoRepositorio.ts";
import SistemaRecomendacao from "./servicos/sistemaRecomendacao.ts";

const auditoria = new AuditoriaRepositorioDrizzle(db);

const barramento = new BarramentoEventos();
barramento.inscrever(new NotificadorEmail());
barramento.inscrever(new NotificadorInterno());
barramento.inscrever(new AuditoriaRecomendacao(auditoria));

const sistema = new SistemaRecomendacao(
  new ProfissionalRepositorioDrizzle(db),
  new ProjetoRepositorioDrizzle(db),
  barramento,
  new OrquestradorPadrao(),
);

barramento.inscrever(new ReatorConvites(sistema));

const app = construirApp({ sistema, auditoria }, process.env.LOG_REQUESTS !== "false");

const porta = Number(process.env.PORT ?? 3000);

try {
  await app.listen({ port: porta, host: "0.0.0.0" });
} catch (erro) {
  app.log.error(erro);
  process.exit(1);
}
