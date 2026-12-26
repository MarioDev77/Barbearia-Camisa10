import Documento from "@/components/Documento";

export const metadata = { title: "Política de Cookies | Camisa 10" };

const secoes: [string, string][] = [
  ["Cookies deste site", "O site não usa cookies de análise nem de publicidade. O único cookie é o admin_session, essencial para manter a barbearia conectada ao painel, por até 90 dias."],
  ["Armazenamento no aparelho", "Os códigos dos seus agendamentos ficam salvos no navegador para aparecerem em Meus agendamentos. Eles não servem para rastrear você."],
  ["Como apagar", "Limpe os dados do site nas configurações do navegador. Seus horários continuam marcados, mas deixam de aparecer no aparelho até você abrir o link recebido."],
  ["Consentimento", "Como só há armazenamento necessário ao funcionamento, não há o que aceitar ou recusar. Se ferramentas de análise ou anúncios forem adicionadas, pediremos sua permissão antes."]
];

export default function Pagina() {
  return <Documento titulo="Política de Cookies" secoes={secoes} />;
}
