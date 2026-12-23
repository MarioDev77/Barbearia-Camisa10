export default function FotoBarbeiro({ barbeiro }: { barbeiro: { name: string; photo: string | null } }) {
  return barbeiro.photo
    ? <img className="foto" src={barbeiro.photo} alt={"Foto de " + barbeiro.name} />
    : <span className="foto vazia" aria-hidden="true">{barbeiro.name.slice(0, 1) || "+"}</span>;
}
