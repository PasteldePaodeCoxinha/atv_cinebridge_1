export default class EventoRecomendacao {
    public tipo: string
    public dados: Map<any, any>
    public origem: string

    constructor(tipo: string, dados: Map<any, any>, origem: string){
        this.tipo = tipo
        this.dados = dados
        this.origem = origem
    }
}