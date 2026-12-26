import Documento from "@/components/Documento";

export const metadata = { title: "Política de Cookies | Camisa 10" };

const secoes: [string, string][] = [
  ["O que são cookies", "Pequenos registros que o site guarda no seu navegador."],
  ["Necessários: camisa10_consent", "Guarda sua escolha, as categorias autorizadas, a data, a hora e a versão desta política. Dura 180 dias. Não identifica você."],
  ["Necessários: admin_session", "Criado só quando a barbearia entra no painel, para manter o acesso. Dura até 90 dias e não pode ser lido por scripts."],
  ["Analíticos e de marketing", "Hoje nenhum cookie ou ferramenta dessas categorias está instalado. Se algum for adicionado, esta política mudará e perguntaremos de novo antes de ativá-lo."],
  ["Armazenamento no aparelho", "Os códigos dos seus agendamentos ficam no navegador (não em cookie) para aparecerem em Meus agendamentos, até você limpar os dados do site."],
  ["Serviços de terceiros", "O site é hospedado na Vercel e o servidor na Railway. WhatsApp, Instagram e Google Maps abrem só quando você toca no link e seguem as políticas deles."],
  ["Como mudar ou revogar", "Use o botão Configurações de Cookies nesta página ou no rodapé inicial. Você também pode apagar os cookies nas configurações do navegador."]
];

export default function Pagina() {
  return <Documento titulo="Política de Cookies" secoes={secoes} />;
}
