export default class EventoRecomendacao {
  public tipo: string;
  public dados: Record<string, unknown>;
  public origem: string;
  public data: Date;

  constructor(tipo: string, dados: Record<string, unknown>, origem: string) {
    this.tipo = tipo;
    this.dados = dados;
    this.origem = origem;
    this.data = new Date();
  }
}
