import type MembroEquipe from "./membroEquipe.ts"

export default class Equipe{
    private id: string
    public dataFormacao: Date
    public status: string
    public membros: MembroEquipe[]

    constructor(id: string, dataFormacao: Date, status: string, membros: MembroEquipe[]){
        this.id = id
        this.dataFormacao = dataFormacao
        this.status = status
        this.membros = membros
    }
}