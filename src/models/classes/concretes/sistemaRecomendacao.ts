import type { Observador } from "../../interfaces/observador.js";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.js";
import Equipe from "./equipe.js";
import EventoRecomendacao from "./eventoRecomendacao.js";
import OrquestradorPradao from "./orquestradorPadrao.js";
import type Projeto from "./projeto.js";

export default class SistemaRecomendacao {
    private observadores!: Observador[]
    private estrategiaAtual!: RecomendacaoStrategy

    public definirEstrategia(estrategia: RecomendacaoStrategy){
        this.estrategiaAtual = estrategia
    }

    public executarRecomendacao(projeto: Projeto): Equipe{
        const dadosObs = new Map()
        dadosObs.set("projeto", projeto)
        this.notificarObservadores(new EventoRecomendacao("Projeto Recebido", dadosObs, "cliente"))

        const orquestrador = new OrquestradorPradao();
        const equipe = orquestrador.orquestrar(projeto, this.estrategiaAtual);

        dadosObs.set("equipe", equipe)
        this.notificarObservadores(new EventoRecomendacao("Equipe escolhida", dadosObs, "Orquestrador Padrão"))

        return equipe
    }

    public adicionarObservador(observador: Observador){
        if (this.observadores === undefined) {
            this.observadores = []
        }
        this.observadores.push(observador)
    }

    private notificarObservadores(evento: EventoRecomendacao){
        this.observadores.forEach(o => {
            o.atualizar(evento)
        })
    }
}