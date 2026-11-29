// Protections communes (Dons) : idempotence des envois, limite de debit globale par IP.
// Stockage en memoire : suffisant pour une instance unique.
import { createHash } from "crypto";
import { headers } from "next/headers";

export async function ipClient(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

const fenetres = new Map<string, number[]>();

// Limite en memoire (max requetes par fenetre). Renvoie false si depassee.
export function autoriseMemoire(cle: string, max: number, fenetreMs: number): boolean {
  const maintenant = Date.now();
  const passes = (fenetres.get(cle) ?? []).filter(t => maintenant - t < fenetreMs);
  if (passes.length >= max) {
    fenetres.set(cle, passes);
    return false;
  }
  passes.push(maintenant);
  fenetres.set(cle, passes);
  return true;
}

if (typeof setInterval === "function") {
  const minuteur = setInterval(() => {
    const maintenant = Date.now();
    for (const [cle, passes] of fenetres) {
      const actives = passes.filter(t => maintenant - t < 10 * 60_000);
      if (actives.length === 0) fenetres.delete(cle);
      else fenetres.set(cle, actives);
    }
  }, 5 * 60_000);
  minuteur.unref?.();
}

// Idempotence : une soumission identique recue pendant son execution, ou dans les 10 s
// suivant son succes, renvoie le meme resultat sans relancer l'action.
// Une erreur n'est jamais memorisee : la personne peut corriger et renvoyer.
const DUREE_MEMO_MS = 10_000;
const memoire = new Map<string, { promesse: Promise<unknown>; fin: number }>();

function empreinte(nom: string, formData: FormData): string {
  const h = createHash("sha256");
  h.update(nom);
  const cles = [...new Set(formData.keys())].sort();
  for (const k of cles) {
    for (const v of formData.getAll(k)) {
      h.update(`\u0000${k}\u0000`);
      if (typeof v === "string") h.update(v);
      else h.update(`fichier:${v.name}:${v.size}:${v.lastModified}`);
    }
  }
  return h.digest("hex");
}

function estRedirection(e: unknown): boolean {
  const digest = (e as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

export async function unefoisSeulement<T>(
  nom: string,
  formData: FormData,
  fn: () => Promise<T>,
  estEchec?: (resultat: T) => boolean,
): Promise<T> {
  const maintenant = Date.now();
  for (const [cle, entree] of memoire) {
    if (entree.fin < maintenant) memoire.delete(cle);
  }
  const cle = empreinte(nom, formData);
  const existant = memoire.get(cle);
  if (existant) return existant.promesse as Promise<T>;

  const promesse = fn();
  const entree = { promesse, fin: Number.POSITIVE_INFINITY };
  memoire.set(cle, entree);
  promesse.then(
    resultat => {
      if (estEchec?.(resultat)) memoire.delete(cle);
      else entree.fin = Date.now() + DUREE_MEMO_MS;
    },
    erreur => {
      if (estRedirection(erreur)) entree.fin = Date.now() + DUREE_MEMO_MS;
      else memoire.delete(cle);
    },
  );
  return promesse;
}

// Echec metier : objet { error } (convention de Dons) ou { ok: false } / { success: false }.
export function echecMetier(r: unknown): boolean {
  const x = r as { error?: unknown; ok?: unknown; success?: unknown } | null | undefined;
  return !!x?.error || x?.ok === false || x?.success === false;
}

// ─── Limite de débit par route (route handlers) ───────────────────────────
// IP fiable : X-Real-IP écrit par nginx, puis dernier élément de X-Forwarded-For.
export function limiteRoute(request: Request, nom: string, max: number, fenetreMs = 60_000): boolean {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    "local";
  return autoriseMemoire(`route:${nom}:${ip}`, max, fenetreMs);
}
