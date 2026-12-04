const JANELA_MS = 25;

let linhas: string[] = [];
let temporizador: ReturnType<typeof setTimeout> | undefined;

export function escreverLinha(linha: string): void {
  linhas.push(linha);
  if (!temporizador) {
    temporizador = setTimeout(descarregarSaida, JANELA_MS);
    temporizador.unref();
  }
}

export function descarregarSaida(): void {
  if (temporizador) clearTimeout(temporizador);
  temporizador = undefined;
  if (linhas.length === 0) return;
  const lote = linhas.join("\n");
  linhas = [];
  console.log(lote);
}

process.on("exit", descarregarSaida);
