export class ErroDominio extends Error {
  public readonly statusCode: number;
  public readonly detalhes: string[];

  constructor(mensagem: string, statusCode = 400, detalhes: string[] = []) {
    super(mensagem);
    this.name = "ErroDominio";
    this.statusCode = statusCode;
    this.detalhes = detalhes;
  }
}
