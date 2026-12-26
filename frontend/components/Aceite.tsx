export default function Aceite({ marcado, mudar }: { marcado: boolean; mudar: (v: boolean) => void }) {
  return <label className="aceite">
    <input type="checkbox" required checked={marcado} onChange={e => mudar(e.target.checked)} />
    <span>Li e aceito os <a href="/termos" target="_blank">Termos de Uso</a> e estou ciente da <a href="/privacidade" target="_blank">Política de Privacidade</a> (obrigatório).</span>
  </label>;
}
