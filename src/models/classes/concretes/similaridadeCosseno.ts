import Projeto from "./projeto.ts";
import { Papel } from "../../enums/papel.ts";
import type { RecomendacaoStrategy } from "../../interfaces/recomendacaoStrategy.ts";
import type Profissional from "./profissional.ts";

export default class SimilaridadeCosseno implements RecomendacaoStrategy {
    recomendar(projeto: Projeto, profissionais: Profissional[]): Map<typeof Papel, Profissional[]> {
        const projetoVetor = this.gerarProjetoVetor(projeto.papeisImportantes);
        const profissionalVetor: {nome: string, cosseno: number}[] = []

        const recomedacao = profissionais.map(profissional => {
            let produtoEscalar = 0;
            let magnitudeA = 0;
            let magnitudeB = 0;

            projetoVetor.forEach((_, n) => {
                if (projetoVetor[n] && profissional.vetorCompetencias[n]) {
                    produtoEscalar += projetoVetor[n] * profissional.vetorCompetencias[n]
                    magnitudeA += projetoVetor[n] ** 2
                    magnitudeB += profissional.vetorCompetencias[n] ** 2
                }
            })

            magnitudeA = Math.sqrt(magnitudeA)
            magnitudeB = Math.sqrt(magnitudeB)

            profissionalVetor.push({nome: profissional.nome, cosseno: produtoEscalar / (magnitudeA * magnitudeB)})   
        })

        console.log(profissionalVetor.sort((n1, n2) => n2.cosseno-n1.cosseno));
        return new Map()
    }

    private gerarProjetoVetor(papeis: string[]): number[]{
        let vetor = [0, 0, 0, 0, 0, 0]
        papeis.forEach(p => vetor[Papel[p as keyof typeof Papel]] = 1)
        return vetor
    }
}