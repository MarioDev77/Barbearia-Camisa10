import Documento from "@/components/Documento";

export const metadata = { title: "Termos de Uso | Camisa 10" };

const secoes: [string, string][] = [
  ["Agendamentos", "O agendamento é feito sem conta, para os próximos 30 dias, com no máximo 3 horários em aberto por telefone."],
  ["Responsabilidades do cliente", "Informar nome e telefone verdadeiros, comparecer no horário e não usar o site para reservas falsas ou automatizadas."],
  ["Responsabilidades da barbearia", "Prestar o serviço marcado pelo preço informado, proteger seus dados e avisar quando precisar mudar um horário."],
  ["Cancelamento e remarcação", "Pelo site, em Meus agendamentos, até o prazo ali informado (em geral, 2 horas antes). Depois disso, fale com a barbearia."],
  ["Atrasos e não comparecimento", "Avise se for se atrasar; o atendimento pode precisar ser remarcado para não prejudicar o próximo cliente. A falta fica registrada. O site não cobra multa."],
  ["Pagamentos e reembolsos", "O site não faz cobranças nem pede pagamento antecipado. O pagamento é feito na barbearia. Problemas com o serviço ou com valores pagos seguem o Código de Defesa do Consumidor."],
  ["Disponibilidade", "O site pode ficar fora do ar por manutenção ou falha. Nesse caso, fale direto com a barbearia. Nada nestes termos reduz direitos previstos em lei."]
];

export default function Pagina() {
  return <Documento titulo="Termos de Uso" secoes={secoes} />;
}
