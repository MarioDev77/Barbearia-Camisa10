import Documento from "@/components/Documento";

export const metadata = { title: "Política de Privacidade | Camisa 10" };

const secoes: [string, string][] = [
  ["Dados coletados", "Nome, telefone, serviço, barbeiro, data e horário. A barbearia também registra presença, valor pago e forma de pagamento. O endereço IP é usado temporariamente para bloquear abusos."],
  ["Para que usamos", "Para marcar e administrar seu horário, avisar e lembrar você, oferecer vaga da lista de espera, controlar o caixa e proteger o sistema. A base é a execução do serviço que você pede (art. 7º, V, da LGPD) e, para segurança, o legítimo interesse."],
  ["Proteção e acesso", "O telefone é guardado criptografado. O painel com seus dados exige senha e é usado pela barbearia. Não vendemos dados."],
  ["Terceiros", "O site é hospedado na Vercel e o servidor e o banco na Railway, que podem processar dados fora do Brasil. Avisos ao barbeiro, com seu nome e horário, passam pelo serviço de notificação do navegador dele. WhatsApp, Instagram e Google Maps só recebem dados quando alguém abre o respectivo link."],
  ["Por quanto tempo", "Nome e telefone são apagados 12 meses após o último horário; valores e datas ficam no financeiro sem identificação. Na lista de espera, o contato é apagado depois do dia escolhido."],
  ["Seus direitos", "Você pode pedir acesso, correção, exclusão e informações sobre o uso dos seus dados. Fale com a barbearia pelo telefone ou WhatsApp informado na página inicial, ou no endereço acima. Também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD)."]
];

export default function Pagina() {
  return <Documento titulo="Política de Privacidade" secoes={secoes} />;
}
