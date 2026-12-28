/**
 * Synthèse rédigée par Gemini pour le rapport annuel.
 *
 * Configuration (fichier .env du serveur, jamais dans le dépôt) :
 *   GEMINI_API_KEY   clé Google AI Studio (obligatoire pour le texte IA)
 *   GEMINI_MODEL     modèle (défaut : gemini-2.5-flash)
 *   GEMINI_BASE_URL  point d'accès (défaut : https://generativelanguage.googleapis.com)
 *
 * Sans clé, ou en cas d'échec, le rapport est tout de même généré : la
 * section IA indique simplement qu'elle n'a pas pu être rédigée.
 * La clé n'est jamais écrite dans les messages renvoyés ni dans les journaux.
 */

const MODELE_PAR_DEFAUT = "gemini-2.5-flash";
const POINT_ACCES_PAR_DEFAUT = "https://generativelanguage.googleapis.com";

export type ResultatIa =
  | { ok: true; texte: string; modele: string; erreur?: undefined }
  | { ok: false; erreur: string; texte?: undefined; modele?: undefined };

const CONSIGNE = `Tu rédiges le rapport annuel des dons de l'ONG Global Actions Solidarité (Bénin).
À partir des données JSON fournies (agrégats uniquement : effectifs par nature, objectif et ville), écris en français, en 4 à 6 paragraphes sobres :
1. une vue d'ensemble de l'année (nombre de dons, diversité des natures) ;
2. les grands domaines d'intervention, d'après les effectifs par nature et par objectif ;
3. la répartition géographique (villes) ;
4. une conclusion tournée vers la transparence et les suites à donner.
Règles : ne jamais inventer de chiffre absent des données ; ne mentionner aucune personne
(aucune donnée individuelle n'est fournie) ; pas de titres, pas de listes à puces, texte continu.`;

export async function genererSyntheseIa(donnees: unknown): Promise<ResultatIa> {
  const cle = process.env.GEMINI_API_KEY?.trim();
  if (!cle) {
    return { ok: false, erreur: "Clé IA non configurée sur le serveur (GEMINI_API_KEY)." };
  }

  const modele = process.env.GEMINI_MODEL?.trim() || MODELE_PAR_DEFAUT;
  const base = (process.env.GEMINI_BASE_URL?.trim() || POINT_ACCES_PAR_DEFAUT).replace(/\/+$/, "");

  try {
    const reponse = await fetch(
      `${base}/v1beta/models/${encodeURIComponent(modele)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": cle,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${CONSIGNE}\n\nDONNÉES (JSON) :\n${JSON.stringify(donnees)}` }],
            },
          ],
          generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
        }),
        signal: AbortSignal.timeout(120_000),
      },
    );

    if (!reponse.ok) {
      return { ok: false, erreur: `L'IA a refusé la demande (HTTP ${reponse.status}).` };
    }

    const json = (await reponse.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    } | null;
    const texte = json?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!texte) {
      return { ok: false, erreur: "L'IA n'a renvoyé aucun texte." };
    }
    return { ok: true, texte, modele };
  } catch {
    return { ok: false, erreur: "Appel à l'IA impossible (délai dépassé ou réseau indisponible)." };
  }
}
