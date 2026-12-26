// máscara (75) 99999-9999; descarta o +55 que o preenchimento automático costuma colocar
export function mascararTelefone(texto: string) {
  const bruto = texto.trim();
  let d = bruto.replace(/\D/g, "");
  if (bruto.startsWith("+")) {
    if (d.length <= 2) return bruto;
    if (d.startsWith("55")) d = d.slice(2);
  } else if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d && "(" + d;
  const resto = d.slice(2), corte = d.length === 11 ? 5 : 4;
  return `(${d.slice(0, 2)}) ${resto.length <= 4 ? resto : resto.slice(0, corte) + "-" + resto.slice(corte)}`;
}
export const telefoneValido = (texto: string) => /^[1-9]{2}\d{8,9}$/.test(texto.replace(/\D/g, ""));
