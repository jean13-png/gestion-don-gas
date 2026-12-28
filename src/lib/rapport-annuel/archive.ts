import prisma from "@/lib/prisma";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { calculerStatistiques, donneesPourIa } from "./stats";
import { genererSyntheseIa } from "./gemini";
import { genererRapportAnnuelPdf } from "./pdf";

/**
 * Archives des dons : clôture annuelle (versions), rapport PDF et fichiers joints.
 * Stockage HORS du dossier web : seul le téléchargement authentifiable y donne accès.
 */

export const ARCHIVES_ROOT = process.env.ARCHIVES_DIR
  ? path.resolve(process.env.ARCHIVES_DIR)
  : "/var/lib/gas-dons/archives";

const UPLOAD_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(process.cwd(), "uploads");

const PHOTOS_MAX_RAPPORT = 12;
const TAILLE_MAX_FICHIER = 15 * 1024 * 1024;
const EXTENSIONS_AUTORISEES = new Set([
  ".pdf", ".jpg", ".jpeg", ".png", ".webp", ".docx", ".xlsx", ".pptx", ".csv", ".txt", ".zip",
]);

export class ErreurArchive extends Error {}

/** Vrai seulement si le chemin est strictement dans le dossier d'archives. */
export function cheminArchiveValide(chemin: string): boolean {
  return path.resolve(chemin).startsWith(ARCHIVES_ROOT + path.sep);
}

const sha256 = (contenu: Buffer) => createHash("sha256").update(contenu).digest("hex");

async function chargerPhotos(urls: string[]): Promise<Buffer[]> {
  const images: Buffer[] = [];
  for (const url of urls) {
    if (images.length >= PHOTOS_MAX_RAPPORT) break;
    if (!url.startsWith("/uploads/")) continue;
    const segments = url.slice("/uploads/".length).split("/").filter((s) => s && s !== "." && s !== "..");
    try {
      const brut = await fs.readFile(path.join(UPLOAD_ROOT, ...segments));
      images.push(
        await sharp(brut).rotate().resize(900, 900, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer(),
      );
    } catch {
      // Photo absente sur le disque : ignorée, le rapport reste complet.
    }
  }
  return images;
}

/**
 * Crée une nouvelle version de la clôture de l'année : statistiques, texte IA
 * (si la clé est configurée), PDF et empreinte. Les versions précédentes sont conservées.
 */
export async function creerCloture(annee: number, cloturePar: string) {
  const stats = await calculerStatistiques(annee);
  if (stats.nbDons === 0 && stats.nbRejetes === 0) {
    throw new ErreurArchive("Aucun don enregistré pour cette année.");
  }

  const derniere = await prisma.clotureAnnee.findFirst({
    where: { annee },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const version = (derniere?.version ?? 0) + 1;
  const clotureLe = new Date();

  const ia = await genererSyntheseIa(donneesPourIa(stats));
  const photos = await chargerPhotos(stats.dons.flatMap((d) => d.photos));

  const pdf = await genererRapportAnnuelPdf({ annee, version, cloturePar, clotureLe, stats, ia, photos });
  const empreinte = sha256(pdf);

  const dossier = path.join(ARCHIVES_ROOT, String(annee), `v${version}`);
  await fs.mkdir(dossier, { recursive: true, mode: 0o750 });
  const nom = `rapport-dons-${annee}-v${version}.pdf`;
  const chemin = path.join(dossier, nom);
  await fs.writeFile(chemin, pdf, { mode: 0o640 });

  return prisma.clotureAnnee.create({
    data: {
      annee,
      version,
      cloturePar,
      clotureLe,
      nbDons: stats.nbDons,
      nbRejetes: stats.nbRejetes,
      statistiques: {
        annee,
        nbDons: stats.nbDons,
        nbRejetes: stats.nbRejetes,
        parNature: stats.parNature,
        parObjectif: stats.parObjectif,
        parLieu: stats.parLieu,
        parStatut: stats.parStatut,
      },
      texteIa: ia.ok ? ia.texte : null,
      modeleIa: ia.ok ? ia.modele : null,
      erreurIa: ia.ok ? null : ia.erreur,
      sha256Rapport: empreinte,
      fichiers: {
        create: [{ type: "PDF", nom, chemin, taille: pdf.length, sha256: empreinte }],
      },
    },
  });
}

/** Ajoute un fichier (PDF, photo, document) à une version de clôture. */
export async function ajouterFichierArchive(clotureId: string, fichier: File) {
  const cloture = await prisma.clotureAnnee.findUnique({ where: { id: clotureId } });
  if (!cloture) throw new ErreurArchive("Clôture introuvable.");
  if (fichier.size === 0) throw new ErreurArchive("Le fichier est vide.");
  if (fichier.size > TAILLE_MAX_FICHIER) throw new ErreurArchive("Fichier trop volumineux (15 Mo maximum).");

  const nomSur = fichier.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(0, 120);
  const extension = path.extname(nomSur).toLowerCase();
  if (!EXTENSIONS_AUTORISEES.has(extension)) {
    throw new ErreurArchive("Format non autorisé (PDF, image, Word, Excel, PowerPoint, CSV, TXT ou ZIP).");
  }

  const type = extension === ".pdf" ? "PDF" : [".jpg", ".jpeg", ".png", ".webp"].includes(extension) ? "PHOTO" : "AUTRE";
  const contenu = Buffer.from(await fichier.arrayBuffer());

  const dossier = path.join(ARCHIVES_ROOT, String(cloture.annee), `v${cloture.version}`, "fichiers");
  await fs.mkdir(dossier, { recursive: true, mode: 0o750 });
  const chemin = path.join(dossier, `${randomUUID().slice(0, 8)}-${nomSur}`);
  await fs.writeFile(chemin, contenu, { mode: 0o640 });

  return prisma.archiveFichier.create({
    data: {
      clotureId,
      type,
      nom: fichier.name.slice(0, 200),
      chemin,
      taille: contenu.length,
      sha256: sha256(contenu),
    },
  });
}
