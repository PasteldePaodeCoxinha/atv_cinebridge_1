export const StatusProjeto = {
  EM_RECOMENDACAO: "EM_RECOMENDACAO",
  FINALIZADO: "FINALIZADO",
} as const;

export const StatusRecomendacao = {
  SUGERIDA: "SUGERIDA",
  ACEITA: "ACEITA",
  REJEITADA: "REJEITADA",
} as const;

export const StatusConvite = {
  PENDENTE: "PENDENTE",
  ACEITO: "ACEITO",
  RECUSADO: "RECUSADO",
  CANCELADO: "CANCELADO",
} as const;

export type StatusRecomendacao = (typeof StatusRecomendacao)[keyof typeof StatusRecomendacao];
export type StatusConvite = (typeof StatusConvite)[keyof typeof StatusConvite];
