// Aumente a versão se as categorias ou ferramentas mudarem: o site volta a perguntar.
export const VERSAO = "2026-12";
export const COOKIE = "camisa10_consent";
export const DIAS = 180;
export type Consentimento = { v: string; data: string; analiticos: boolean; marketing: boolean };

// Qualquer ferramenta opcional futura deve ser carregada só se a categoria estiver true aqui.
export function lerConsentimento(): Consentimento | null {
  const achado = document.cookie.split("; ").find(c => c.startsWith(COOKIE + "="));
  if (!achado) return null;
  try {
    const c = JSON.parse(decodeURIComponent(achado.slice(COOKIE.length + 1)));
    return c.v === VERSAO ? c : null;
  } catch { return null; }
}
