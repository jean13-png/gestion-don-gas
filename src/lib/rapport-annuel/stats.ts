import prisma from "@/lib/prisma";

/**
 * Statistiques annuelles des dons.
 * Les dons REJETES sont comptés à part et exclus des répartitions.
 * La période retient la date de réception (à défaut, la date de saisie).
 */

export const NATURE_LABELS: Record<string, string> = {
  MATERIEL_INFORMATIQUE: "Matériel informatique",
  EQUIPEMENT_PEDAGOGIQUE: "Équipement pédagogique",
  DON_FINANCIER: "Don financier",
  DES_HABITS: "Des habits",
  DES_VIVRES: "Des vivres",
  MACHINES_A_COUDRE: "Des machines à coudre",
  VEHICULES: "Des véhicules",
  BUS_TRANSPORT: "Un bus de transport en commun",
  ORDINATEURS: "Des ordinateurs",
  MOBILIER: "Du mobilier",
  JOUETS: "Des jouets",
  LIVRES: "Des livres",
  FAUTEUILS_MEDICAUX: "Des fauteuils médicaux",
  BEQUILLES: "Des béquilles",
  APPARTEMENT: "Un appartement",
  MAISON: "Une maison",
  MATELAS: "Des matelas",
  IMPRIMANTES: "Des imprimantes",
  AUTRE: "Autre",
};

export const OBJECTIF_LABELS: Record<string, string> = {
  EDUCATION: "Éducation",
  AIDE_SOCIALE: "Aide sociale / humanitaire",
  FORMATION: "Formation",
  AUTRES: "Autres",
};

export const STATUT_LABELS: Record<string, string> = {
  SOUMIS: "Soumis",
  EN_VERIFICATION: "En vérification",
  INSPECTE: "Inspecté",
  VALIDE: "Validé",
  FICHE_GENEREE: "Fiche générée",
  PROGRAMMEE: "Programmé",
  REJETE: "Rejeté",
};

export type LigneStat = { libelle: string; nombre: number };

export type DonRapport = {
  reference: string;
  date: string; // ISO
  donateur: string; // nom complet (rapport interne uniquement)
  organisme: string;
  nature: string;
  objectif: string;
  lieu: string; // pays, ville, quartier
  ville: string;
  contenu: string; // contenu du don
  usage: string; // ce à quoi le don a servi (privé ONG)
  photos: string[]; // chemins d'URL /uploads/...
};

export type StatistiquesAnnee = {
  annee: number;
  nbDons: number;
  nbRejetes: number;
  parNature: LigneStat[];
  parObjectif: LigneStat[];
  parLieu: LigneStat[];
  parStatut: LigneStat[];
  dons: DonRapport[];
};

/** Garde les `max` premières lignes ; le reste est regroupé en « Autres ». */
function regrouperTop(lignes: LigneStat[], max: number): LigneStat[] {
  if (lignes.length <= max) return lignes;
  const tete = lignes.slice(0, max - 1);
  const reste = lignes.slice(max - 1);
  const nombre = reste.reduce((somme, l) => somme + l.nombre, 0);
  return [...tete, { libelle: `Autres localités (${reste.length})`, nombre }];
}

function repartition(valeurs: string[]): LigneStat[] {
  const compte = new Map<string, number>();
  for (const v of valeurs) compte.set(v, (compte.get(v) ?? 0) + 1);
  return [...compte.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"))
    .map(([libelle, nombre]) => ({ libelle, nombre }));
}

export async function calculerStatistiques(annee: number): Promise<StatistiquesAnnee> {
  const debut = new Date(Date.UTC(annee, 0, 1));
  const fin = new Date(Date.UTC(annee + 1, 0, 1));

  const tous = await prisma.don.findMany({
    where: {
      OR: [
        { dateReception: { gte: debut, lt: fin } },
        { AND: [{ dateReception: null }, { createdAt: { gte: debut, lt: fin } }] },
      ],
    },
    include: { donateur: true, photos: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ dateReception: "asc" }, { createdAt: "asc" }],
  });

  const valides = tous.filter((d) => d.statut !== "REJETE");
  const rejetes = tous.length - valides.length;

  const natureDe = (d: (typeof valides)[number]) =>
    d.nature === "AUTRE" && d.natureAutre
      ? d.natureAutre
      : NATURE_LABELS[d.nature] ?? d.nature;

  return {
    annee,
    nbDons: valides.length,
    nbRejetes: rejetes,
    parNature: repartition(valides.map((d) => NATURE_LABELS[d.nature] ?? d.nature)),
    parObjectif: repartition(valides.map((d) => OBJECTIF_LABELS[d.objectif] ?? d.objectif)),
    parLieu: regrouperTop(repartition(valides.map((d) => d.ville?.trim() || d.pays || "Non renseigné")), 10),
    parStatut: repartition(tous.map((d) => STATUT_LABELS[d.statut] ?? d.statut)),
    dons: valides.map((d) => ({
      reference: d.reference,
      date: (d.dateReception ?? d.createdAt).toISOString(),
      donateur: [d.donateur?.prenom, d.donateur?.nom].filter(Boolean).join(" "),
      organisme: d.donateur?.organisme ?? "",
      nature: natureDe(d),
      objectif: OBJECTIF_LABELS[d.objectif] ?? d.objectif,
      lieu: [d.pays, d.ville, d.quartierVillage].filter(Boolean).join(", "),
      ville: d.ville ?? "",
      contenu: d.description,
      usage: d.aQuoiServi ?? "",
      photos: d.photos.map((p) => p.url),
    })),
  };
}

/**
 * Données envoyées à l'IA : UNIQUEMENT des agrégats (effectifs par catégorie).
 * Aucun don individuel, aucun texte libre (contenu, usage), aucune identité.
 */
export function donneesPourIa(stats: StatistiquesAnnee) {
  return {
    annee: stats.annee,
    nombreDons: stats.nbDons,
    repartitionParNature: stats.parNature,
    repartitionParObjectif: stats.parObjectif,
    repartitionParVille: stats.parLieu,
  };
}
