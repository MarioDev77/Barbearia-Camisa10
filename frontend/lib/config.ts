// DADOS DE EXEMPLO: troque pelos reais.
export const DEMO = true;

export const loja = {
  nome: "Camisa 10",
  endereco: "R. Trinta e Um de Março, 120 - Crisópolis, BA, 48480-000",
  mapa: "https://maps.app.goo.gl/TptG6XfGpExBTmEH9",
  telefone: "Telefone a definir",
};

export const servicos = [
  { id: "corte", nome: "Corte", descricao: "Máquina e tesoura, com acabamento.", preco: 35, duracao: 40 },
  { id: "barba", nome: "Barba", descricao: "Desenho e alinhamento.", preco: 25, duracao: 30 },
  { id: "combo", nome: "Corte e barba", descricao: "O atendimento completo.", preco: 55, duracao: 70 },
];
export type Servico = (typeof servicos)[number];

// 0 = domingo. null = fechado.
export const funcionamento: ({ abre: string; fecha: string; pausa?: [string, string] } | null)[] = [
  null,
  null,
  { abre: "09:00", fecha: "19:00", pausa: ["12:00", "13:00"] },
  { abre: "09:00", fecha: "19:00", pausa: ["12:00", "13:00"] },
  { abre: "09:00", fecha: "19:00", pausa: ["12:00", "13:00"] },
  { abre: "09:00", fecha: "20:00", pausa: ["12:00", "13:00"] },
  { abre: "08:00", fecha: "18:00" },
];
export const diasSemana = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
