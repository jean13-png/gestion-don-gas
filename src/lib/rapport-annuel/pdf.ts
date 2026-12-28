import PDFDocument from "pdfkit";
import fs from "node:fs";
import path from "node:path";
import type { StatistiquesAnnee, LigneStat, DonRapport } from "./stats";
import type { ResultatIa } from "./gemini";

/**
 * Rapport annuel des dons (PDF interne, pièce d'archive).
 * Contient les noms des donateurs et l'usage des dons : document réservé à l'ONG.
 */

const BLEU = "#1F4E79";
const GRIS = "#5B6472";
const TRAIT = "#D9DEE7";
const ZEBRA = "#F3F6FA";
const MARGE = 50;
const LARGEUR = 495;
const LIMITE = 780; // au-delà, saut de page (pied de page réservé)

export type ParamsRapport = {
  annee: number;
  version: number;
  cloturePar: string;
  clotureLe: Date;
  stats: StatistiquesAnnee;
  ia: ResultatIa;
  photos: Buffer[];
};

const dateFr = (d: Date | string) =>
  new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Africa/Porto-Novo" });

export function genererRapportAnnuelPdf(p: ParamsRapport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: MARGE,
      bufferPages: true,
      info: {
        Title: `Rapport annuel des dons ${p.annee} (v${p.version})`,
        Author: "ONG Global Actions Solidarité",
        Subject: "Document interne",
      },
    });
    const morceaux: Buffer[] = [];
    doc.on("data", (c: Buffer) => morceaux.push(c));
    doc.on("end", () => resolve(Buffer.concat(morceaux)));
    doc.on("error", reject);

    try {
      const assurer = (hauteur: number) => {
        if (doc.y + hauteur > LIMITE) doc.addPage();
      };

      const titre = (texte: string) => {
        assurer(34);
        doc.moveDown(0.6);
        doc.x = MARGE;
        doc.font("Helvetica-Bold").fontSize(12.5).fillColor(BLEU).text(texte, MARGE, doc.y, { width: LARGEUR });
        doc.moveDown(0.4);
      };

      // ---- En-tête ----
      const logo = path.join(process.cwd(), "public", "images", "logo-ong-gas.png");
      if (fs.existsSync(logo)) {
        doc.image(logo, MARGE, 40, { width: 58 });
      }
      doc.font("Helvetica-Bold").fontSize(18).fillColor(BLEU)
        .text(`Rapport annuel des dons ${p.annee}`, 122, 44, { width: 423 });
      doc.font("Helvetica").fontSize(9.5).fillColor(GRIS)
        .text(`Version ${p.version} · Clôturé le ${dateFr(p.clotureLe)} par ${p.cloturePar}`, 122, doc.y + 4, { width: 423 });
      doc.moveTo(MARGE, 104).lineTo(MARGE + LARGEUR, 104).strokeColor(TRAIT).lineWidth(1).stroke();
      doc.x = MARGE;
      doc.y = 118;

      // ---- 1. Chiffres clés et répartitions ----
      titre("1. Chiffres clés");
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#1F2937")
        .text(`${p.stats.nbDons} don(s) enregistré(s) pour ${p.annee}`, MARGE, doc.y, { width: LARGEUR });
      if (p.stats.nbRejetes > 0) {
        doc.font("Helvetica").fontSize(9.5).fillColor(GRIS)
          .text(`${p.stats.nbRejetes} don(s) rejeté(s) : exclus des répartitions ci-dessous.`, MARGE, doc.y, { width: LARGEUR });
      }

      const tableau = (libelleTitre: string, lignes: LigneStat[]) => {
        assurer(34 + Math.min(lignes.length, 1) * 18);
        doc.moveDown(0.5);
        doc.font("Helvetica-Bold").fontSize(9.5).fillColor(BLEU).text(libelleTitre, MARGE, doc.y, { width: LARGEUR });
        doc.moveDown(0.2);
        if (lignes.length === 0) {
          doc.font("Helvetica").fontSize(9).fillColor(GRIS).text("Aucune donnée.", MARGE + 6, doc.y);
          return;
        }
        lignes.forEach((ligne, i) => {
          assurer(16);
          const y = doc.y;
          if (i % 2 === 0) doc.rect(MARGE, y - 2, LARGEUR, 16).fill(ZEBRA);
          doc.fillColor("#1F2937").font("Helvetica").fontSize(9)
            .text(ligne.libelle, MARGE + 6, y, { width: 370, lineBreak: false });
          doc.font("Helvetica-Bold").text(String(ligne.nombre), MARGE + LARGEUR - 80, y, { width: 74, align: "right", lineBreak: false });
          doc.y = y + 16;
        });
      };
      tableau("Répartition par nature", p.stats.parNature);
      tableau("Répartition par objectif", p.stats.parObjectif);
      tableau("Répartition par ville", p.stats.parLieu);
      tableau("Statuts (tous les dons de l'année, y compris rejetés)", p.stats.parStatut);

      // ---- 2. Synthèse rédigée ----
      titre("2. Synthèse de l'année");
      if (p.ia.ok) {
        const paragraphes = p.ia.texte.split(/\n\s*\n|\n/).map((t) => t.trim()).filter(Boolean);
        for (const para of paragraphes) {
          const hauteur = doc.heightOfString(para, { width: LARGEUR, align: "justify" }) + 6;
          assurer(Math.min(hauteur, 120));
          doc.font("Helvetica").fontSize(10).fillColor("#1F2937").text(para, MARGE, doc.y, { width: LARGEUR, align: "justify" });
          doc.moveDown(0.5);
        }
        doc.font("Helvetica-Oblique").fontSize(8).fillColor(GRIS)
          .text(`Texte rédigé avec l'aide de l'IA (${p.ia.modele}) à partir des données agrégées, sans identité des donateurs. À relire avant toute diffusion.`, MARGE, doc.y, { width: LARGEUR });
      } else {
        doc.font("Helvetica-Oblique").fontSize(9.5).fillColor(GRIS)
          .text(`Synthèse non rédigée : ${p.ia.erreur} Les chiffres et le détail des dons ci-dessous restent complets.`, MARGE, doc.y, { width: LARGEUR });
      }

      // ---- 3. Détail des dons ----
      titre("3. Détail des dons");
      const colonnes: { titre: string; largeur: number }[] = [
        { titre: "Réf.", largeur: 62 },
        { titre: "Date", largeur: 52 },
        { titre: "Donateur", largeur: 96 },
        { titre: "Nature", largeur: 82 },
        { titre: "Contenu du don", largeur: 103 },
        { titre: "Usage (privé)", largeur: 100 },
      ];
      const entete = () => {
        const y = doc.y;
        doc.rect(MARGE, y, LARGEUR, 17).fill(BLEU);
        let x = MARGE;
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#FFFFFF");
        for (const c of colonnes) {
          doc.text(c.titre, x + 4, y + 5, { width: c.largeur - 8, lineBreak: false });
          x += c.largeur;
        }
        doc.y = y + 19;
      };

      const cellules = (d: DonRapport): string[] => [
        d.reference,
        new Date(d.date).toLocaleDateString("fr-FR", { timeZone: "Africa/Porto-Novo" }),
        [d.donateur, d.organisme].filter(Boolean).join("\n"),
        d.nature,
        d.contenu || "—",
        d.usage || "—",
      ];

      if (p.stats.dons.length === 0) {
        doc.font("Helvetica").fontSize(9.5).fillColor(GRIS).text("Aucun don sur cette année.", MARGE, doc.y);
      } else {
        entete();
        p.stats.dons.forEach((don, index) => {
          const textes = cellules(don);
          doc.font("Helvetica").fontSize(8);
          const hauteur = Math.max(
            ...textes.map((t, i) => doc.heightOfString(t, { width: colonnes[i].largeur - 8 })),
          ) + 8;
          if (doc.y + hauteur > LIMITE) {
            doc.addPage();
            entete();
          }
          const y = doc.y;
          if (index % 2 === 0) doc.rect(MARGE, y, LARGEUR, hauteur).fill(ZEBRA);
          let x = MARGE;
          textes.forEach((t, i) => {
            doc.fillColor("#1F2937").font(i === 0 ? "Helvetica-Bold" : "Helvetica").fontSize(8)
              .text(t, x + 4, y + 4, { width: colonnes[i].largeur - 8 });
            x += colonnes[i].largeur;
          });
          doc.y = y + hauteur;
        });
      }

      // ---- 4. Photos ----
      if (p.photos.length > 0) {
        titre(`4. Photos des dons (${p.photos.length})`);
        const largeurCase = 155;
        const hauteurImage = 110;
        p.photos.forEach((image, i) => {
          const colonne = i % 3;
          if (colonne === 0) assurer(hauteurImage + 22);
          const y = doc.y;
          const x = MARGE + colonne * (largeurCase + 15);
          try {
            doc.image(image, x, y, { fit: [largeurCase, hauteurImage], align: "center", valign: "center" });
          } catch {
            doc.rect(x, y, largeurCase, hauteurImage).strokeColor(TRAIT).stroke();
          }
          if (colonne === 2 || i === p.photos.length - 1) {
            doc.y = y + hauteurImage + 14;
          }
        });
      }

      // ---- Pieds de page ----
      const plage = doc.bufferedPageRange();
      for (let i = plage.start; i < plage.start + plage.count; i++) {
        doc.switchToPage(i);
        // Marge basse levée pour cette page uniquement : évite l'ajout automatique de pages blanches.
        doc.page.margins.bottom = 0;
        doc.font("Helvetica").fontSize(7.5).fillColor(GRIS).text(
          `ONG Global Actions Solidarité · Rapport annuel ${p.annee} v${p.version} · Document interne · Page ${i - plage.start + 1} / ${plage.count}`,
          MARGE, 812, { width: LARGEUR, align: "center", lineBreak: false },
        );
      }

      doc.end();
    } catch (erreur) {
      reject(erreur instanceof Error ? erreur : new Error(String(erreur)));
    }
  });
}
