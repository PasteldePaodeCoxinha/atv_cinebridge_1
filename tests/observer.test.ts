import { afterEach, describe, expect, it, vi } from "vitest";
import AuditoriaRecomendacao from "../src/models/classes/concretes/auditoriaRecomendacao.ts";
import BarramentoEventos from "../src/models/classes/concretes/barramentoEventos.ts";
import EventoRecomendacao from "../src/models/classes/concretes/eventoRecomendacao.ts";
import NotificadorEmail from "../src/models/classes/concretes/notificadorEmail.ts";
import NotificadorInterno from "../src/models/classes/concretes/notificadorInterno.ts";
import ReatorConvites, { type AcoesEquipe } from "../src/models/classes/concretes/reatorConvites.ts";
import type { Observador } from "../src/models/interfaces/observador.ts";
import { descarregarSaida } from "../src/saidaBufferizada.ts";
import { AuditoriaRepositorioFake, ObservadorGravador } from "./helpers/fakes.ts";

const evento = (tipo = "Convite Enviado", dados: Record<string, unknown> = { projetoId: 1 }) =>
  new EventoRecomendacao(tipo, dados, "teste");

afterEach(() => vi.restoreAllMocks());

function linhasDoLog(log: { mock: { calls: unknown[][] } }): Record<string, any>[] {
  descarregarSaida();
  return log.mock.calls.flatMap((c) => String(c[0]).split("\n")).map((l) => JSON.parse(l));
}

describe("Observer: barramento de eventos", () => {
  it("entrega o mesmo evento a todos os observadores", () => {
    const barramento = new BarramentoEventos();
    const a = new ObservadorGravador();
    const b = new ObservadorGravador();
    barramento.inscrever(a);
    barramento.inscrever(b);

    barramento.publicar(evento("X"));

    expect(a.tipos()).toEqual(["X"]);
    expect(b.tipos()).toEqual(["X"]);
  });

  it("os observadores reagem de forma independente: falhas nao afetam os demais", async () => {
    const erros = vi.spyOn(console, "error").mockImplementation(() => {});
    const barramento = new BarramentoEventos();
    const antes = new ObservadorGravador();
    const depois = new ObservadorGravador();
    const quebraSincrono: Observador = {
      atualizar() {
        throw new Error("falha sincrona");
      },
    };
    const quebraAssincrono: Observador = {
      async atualizar() {
        throw new Error("falha assincrona");
      },
    };
    [antes, quebraSincrono, quebraAssincrono, depois].forEach((o) => barramento.inscrever(o));

    barramento.publicar(evento("Y"));
    await barramento.aguardar();

    expect(antes.tipos()).toEqual(["Y"]);
    expect(depois.tipos()).toEqual(["Y"]);
    expect(erros).toHaveBeenCalledTimes(2);
  });

  it("aguardar espera observadores assincronos, inclusive os acionados por eles", async () => {
    const barramento = new BarramentoEventos();
    const ordem: string[] = [];
    barramento.inscrever({
      async atualizar(e) {
        if (e.tipo === "primeiro") {
          await new Promise((r) => setTimeout(r, 10));
          ordem.push("primeiro");
          barramento.publicar(evento("segundo"));
        } else {
          await new Promise((r) => setTimeout(r, 10));
          ordem.push("segundo");
        }
      },
    });

    barramento.publicar(evento("primeiro"));
    expect(ordem).toEqual([]);
    await barramento.aguardar();
    expect(ordem).toEqual(["primeiro", "segundo"]);
  });

  it("aguardar retorna imediatamente quando nao ha pendencias", async () => {
    await expect(new BarramentoEventos().aguardar()).resolves.toBeUndefined();
  });
});

describe("Observer: notificadores e auditoria", () => {
  it("auditoria persiste o evento e gera log estruturado", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const repositorio = new AuditoriaRepositorioFake();
    await new AuditoriaRecomendacao(repositorio).atualizar(evento("Projeto Recebido", { projetoId: 7 }));

    expect(repositorio.registros).toHaveLength(1);
    expect(repositorio.registros[0]).toMatchObject({ tipo: "Projeto Recebido", origem: "teste", dados: { projetoId: 7 } });
    const linha = linhasDoLog(log)[0];
    expect(linha).toMatchObject({ canal: "auditoria", tipo: "Projeto Recebido" });
  });

  it("notificador interno registra todos os eventos", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    new NotificadorInterno().atualizar(evento("Qualquer"));
    expect(linhasDoLog(log)[0]).toMatchObject({ canal: "interno", tipo: "Qualquer" });
  });

  it("e-mail avisa o profissional do convite e o produtor das respostas, e ignora eventos internos", () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const email = new NotificadorEmail();
    email.atualizar(evento("Convite Enviado"));
    email.atualizar(evento("Convite Recusado"));
    email.atualizar(evento("Evento Interno Qualquer"));

    const enviados = linhasDoLog(log);
    expect(enviados.map((e) => [e.tipo, e.destinatario])).toEqual([
      ["Convite Enviado", "profissional"],
      ["Convite Recusado", "produtor"],
    ]);
  });

  it("cada observador age sobre o mesmo evento sem conhecer os outros", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const repositorio = new AuditoriaRepositorioFake();
    const barramento = new BarramentoEventos();
    barramento.inscrever(new NotificadorEmail());
    barramento.inscrever(new NotificadorInterno());
    barramento.inscrever(new AuditoriaRecomendacao(repositorio));

    barramento.publicar(evento("Convite Enviado"));
    await barramento.aguardar();

    const canais = linhasDoLog(log).map((l) => l.canal).sort();
    expect(canais).toEqual(["auditoria", "email", "interno"]);
    expect(repositorio.registros).toHaveLength(1);
  });
});

describe("Observer: reator das respostas de convite", () => {
  const acoesFalsas = () => {
    const chamadas: string[] = [];
    const acoes: AcoesEquipe = {
      async reporMembro(projetoId, papel) {
        chamadas.push(`repor:${projetoId}:${papel}`);
      },
      async avaliarConsenso(projetoId) {
        chamadas.push(`consenso:${projetoId}`);
      },
    };
    return { acoes, chamadas };
  };

  it("recusa dispara nova recomendacao para o papel afetado", async () => {
    const { acoes, chamadas } = acoesFalsas();
    await new ReatorConvites(acoes).atualizar(evento("Convite Recusado", { projetoId: 3, papel: "EDITOR" }));
    expect(chamadas).toEqual(["repor:3:EDITOR"]);
  });

  it("aceite reavalia a composicao da equipe", async () => {
    const { acoes, chamadas } = acoesFalsas();
    await new ReatorConvites(acoes).atualizar(evento("Convite Aceito", { projetoId: 3, papel: "EDITOR" }));
    expect(chamadas).toEqual(["consenso:3"]);
  });

  it("ignora outros eventos, eventos sem projeto e recusas sem papel", async () => {
    const { acoes, chamadas } = acoesFalsas();
    const reator = new ReatorConvites(acoes);
    await reator.atualizar(evento("Convite Enviado", { projetoId: 3 }));
    await reator.atualizar(evento("Convite Recusado", {}));
    await reator.atualizar(evento("Convite Recusado", { projetoId: 3 }));
    expect(chamadas).toEqual([]);
  });
});
