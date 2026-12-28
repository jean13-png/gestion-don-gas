import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { saveFile } from "@/lib/storage";
import {
  envoyerAttestationDonateur,
  markDonFicheGenerated,
  mettreAJourDonDetails,
  repondreMessageAdmin,
  updateDonStatus,
} from "@/app/actions/admin";
import { genererFicheReceptionDon } from "@/lib/pdf";
import { envoyerMail, journaliserAction, templateEmail } from "@/lib/mail";
import { deletePhoto, uploadPhoto } from "@/app/actions/upload";
import { requireAdmin, requirePermission, aPermission } from "@/lib/auth";
import Icon from "@/components/ui/Icon";
import fs from "fs/promises";
import os from "os";
import path from "path";
import sharp from "sharp";
import Supprimer from "./supprimer/Supprimer";
import GenererFicheButton from "./generer-fiche/GenererFicheButton";
import PhotoUploadForm from "./PhotoUploadForm";
import PhotoProofs from "./PhotoProofs";
import EnvoyerAttestationButton from "./EnvoyerAttestationButton";
import { DON_STATUS_LABELS, DON_STATUS_STYLES } from "@/lib/don-status";
import ProgrammerDonateurPage from "./PorgrammerDonnateur";
import RefuserDon from "./RefuserDon";
import { BoutonEnvoi } from "@/components/BoutonEnvoi";

const NATURE_MAP = {
  MATERIEL_INFORMATIQUE: "MATERIEL",
  EQUIPEMENT_PEDAGOGIQUE: "MATERIEL",
  DON_FINANCIER: "ESPECES",
  DES_HABITS: "MATERIEL",
  DES_VIVRES: "MATERIEL",
  MACHINES_A_COUDRE: "MATERIEL",
  VEHICULES: "MATERIEL",
  BUS_TRANSPORT: "MATERIEL",
  ORDINATEURS: "MATERIEL",
  MOBILIER: "MATERIEL",
  JOUETS: "MATERIEL",
  LIVRES: "MATERIEL",
  FAUTEUILS_MEDICAUX: "MATERIEL",
  BEQUILLES: "MATERIEL",
  APPARTEMENT: "MATERIEL",
  MAISON: "MATERIEL",
  MATELAS: "MATERIEL",
  IMPRIMANTES: "MATERIEL",
  AUTRE: "AUTRES",
};

export const dynamic = "force-dynamic";

export default async function AdminDonDetailPage({ params }) {
  const { id } = await params;
  const admin = await requireAdmin();
  const peutModifier = aPermission(admin, "dons.modifier");
  const peutChangerStatut = aPermission(admin, "dons.statuts");
  const peutSupprimer = aPermission(admin, "dons.supprimer");
  const peutGererAttestations = aPermission(admin, "dons.attestations");
  const don = await prisma.don.findUnique({
    where: { id },
    include: {
      donateur: true,
      photos: true,
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!don) {
    redirect("/admin/dons");
  }

  async function handleValidate(formData) {
    "use server";
    await requirePermission("dons.statuts");
    const observations = formData.get("observations");
    await updateDonStatus(don.id, "VALIDE", observations);
    const NATURE_LABELS = {
      MATERIEL_INFORMATIQUE: "Matériel informatique",
      EQUIPEMENT_PEDAGOGIQUE: "Équipement pédagogique",
      DON_FINANCIER: "Don financier",
      DES_HABITS: "Des habits",
      DES_VIVRES: "Des vivres",
      MACHINES_A_COUDRE: "Des machines à coudre",
      VEHICULES: "Des véhicules",
      BUS_TRANSPORT: "Un bus de transport en commun",
      ORDINATEURS: "Des ordinateurs",
      MOBILIER: "Du mobilier (tables, chaises, tableaux, bancs…)",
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

    // Prefer the donor-submitted nature when present; fall back to the current
    // recorded nature (may have been edited by admin).
    const donorNature = don.originalNature ?? don.nature;
    const naturePdf = NATURE_MAP[donorNature] || "AUTRES";

    // If the stored enum represents a specific material subtype (e.g. JOUETS),
    // pass it to the fiche as natureAutresDetail so the document records the
    // exact donated item while keeping the checked general case (Matériel).
    let natureDetail;
    if (donorNature === "AUTRE") {
      natureDetail = don.natureAutre;
    } else if (naturePdf === "MATERIEL" && !["MATERIEL_INFORMATIQUE", "EQUIPEMENT_PEDAGOGIQUE"].includes(donorNature)) {
      natureDetail = NATURE_LABELS[donorNature] || undefined;
    }

    // La fiche PDF est un document important mais son echec ne doit jamais
    // faire echouer la validation elle-meme : le don reste valide et le
    // donateur est prevenu par mail (avec ou sans piece jointe).
    let validationPdf = null;
    try {
      validationPdf = await genererFicheReceptionDon({
        reference: don.reference,
        donateur: {
          nomRaisonSociale:
            [don.donateur.prenom, don.donateur.nom].filter(Boolean).join(" ") ||
            undefined,
          representant: don.donateur.organisme || undefined,
          adresse: don.localisation || undefined,
          telephone: don.donateur.telephone,
          email: don.donateur.email,
        },
        nature: naturePdf,
        natureAutresDetail: natureDetail,
        description: don.description,
        objectif: don.objectif,
        objectifAutresDetail:
          don.objectif === "AUTRES" ? don.objectifAutre : undefined,
        faitA: don.faitA || "Abomey-Calavi",
        dateReception: don.dateReception
          ? new Date(don.dateReception).toLocaleDateString("fr-FR")
          : new Date().toLocaleDateString("fr-FR"),
        responsable: don.responsable || "HEDJE ZINSOU RAOUL",
      });
    } catch (pdfError) {
      console.error("[admin] Génération de la fiche lors de la validation échouée:", pdfError);
      await journaliserAction(
        don.id,
        `Échec de génération de la fiche lors de la validation : ${String(pdfError).slice(0, 200)}`,
      );
    }

    await envoyerMail({
      to: don.donateur.email,
      sujet: `Votre don ${don.reference} a été validé`,
      html: templateEmail(
        `<p>Bonjour ${don.donateur.prenom} ${don.donateur.nom},</p><p>Bonne nouvelle : votre don (réf. ${don.reference}) vient d'être validé par notre équipe.</p>${
          validationPdf
            ? "<p>Vous trouverez en pièce jointe la fiche officielle de réception de votre don.</p>"
            : "<p>La fiche officielle de réception de votre don vous sera transmise très prochainement.</p>"
        }<p>Au nom des enfants, des écoles et des familles que nous accompagnons : merci.</p><p>L'équipe ONG-GAS</p>`,
      ),
      pieceJointe: validationPdf
        ? {
            nom: `fiche-${don.reference}.pdf`,
            contenu: validationPdf,
          }
        : undefined,
      donId: don.id,
    });
  }

  async function handleStatusChange(formData) {
    "use server";
    if (formData.get("nextStatus") === "VALIDE") {
      await handleValidate(formData);
      return;
    }
    await updateDonStatus(
      don.id,
      formData.get("nextStatus"),
      formData.get("observations"),
    );
  }

  async function handleUploadPhoto(formData) {
    "use server";
    formData.set("donId", don.id);
    return uploadPhoto(formData);
  }

  async function handleDeletePhoto(formData) {
    "use server";
    formData.set("donId", don.id);
    return deletePhoto(formData);
  }

  async function handleGeneratePDF(formData) {
    "use server";
    await requirePermission("dons.attestations");
    const currentDon = await prisma.don.findUnique({
      where: { id: don.id },
      select: {
        statut: true,
        nature: true,
        originalNature: true,
        natureAutre: true,
        faitA: true,
        dateReception: true,
        validatedAt: true,
        responsable: true,
        objectif: true,
        objectifAutre: true,
        description: true,
        localisation: true,
        donateur: true,
      },
    });
    if (!currentDon || !["VALIDE", "PROGRAMMEE"].includes(currentDon.statut)) {
      throw new Error("DON_MUST_BE_VALIDATED");
    }

    const donorNature = currentDon.originalNature ?? currentDon.nature;
    const naturePdf = NATURE_MAP[donorNature] || "AUTRES";
    const generationDate = currentDon.dateReception
      ? new Date(currentDon.dateReception)
      : currentDon.validatedAt
        ? new Date(currentDon.validatedAt)
        : new Date();
    const temporaryPhotos = (
      await Promise.all(
        don.photos.slice(0, 10).map(async (photo, index) => {
          try {
            // Lecture directe depuis le stockage local : les URLs relatives
            // (/uploads/...) ne sont pas interpretables par fetch cote serveur.
            let source;
            if (photo.url && photo.url.startsWith("/uploads/")) {
              source = await fs.readFile(path.join(process.cwd(), photo.url));
            } else if (/^https?:\/\//.test(photo.url || "")) {
              const response = await fetch(photo.url);
              if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
              }
              source = Buffer.from(await response.arrayBuffer());
              const preview = source.subarray(0, 100).toString("utf8");
              if (preview.startsWith("{") || preview.startsWith("<")) {
                throw new Error("Réponse non-image");
              }
            } else {
              throw new Error(`Chemin de photo non supporté (${photo.url})`);
            }
            const temporaryPath = path.join(
              os.tmpdir(),
              `don-${don.id}-photo-${index}.jpg`,
            );
            const normalized = await sharp(source)
              .rotate()
              .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
              .jpeg({ quality: 85 })
              .toBuffer();
            await fs.writeFile(temporaryPath, normalized);
            return temporaryPath;
          } catch (error) {
            console.error(
              `[admin] Photo de preuve ignorée (${photo.url}):`,
              error,
            );
            return null;
          }
        }),
      )
    ).filter(Boolean);
    const NATURE_LABELS = {
     MATERIEL_INFORMATIQUE: "Matériel informatique",
     EQUIPEMENT_PEDAGOGIQUE: "Équipement pédagogique",
     DON_FINANCIER: "Don financier",
     DES_HABITS: "Des habits",
     DES_VIVRES: "Des vivres",
     MACHINES_A_COUDRE: "Des machines à coudre",
     VEHICULES: "Des véhicules",
     BUS_TRANSPORT: "Un bus de transport en commun",
     ORDINATEURS: "Des ordinateurs",
     MOBILIER: "Du mobilier (tables, chaises, tableaux, bancs…)",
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

    let natureDetail;
    if (donorNature === "AUTRE") {
     natureDetail = currentDon.natureAutre || don.natureAutre;
    } else if (naturePdf === "MATERIEL" && !["MATERIEL_INFORMATIQUE", "EQUIPEMENT_PEDAGOGIQUE"].includes(donorNature)) {
     natureDetail = NATURE_LABELS[donorNature] || undefined;
    }

    const buffer = await genererFicheReceptionDon({
     reference: don.reference,
     donateur: {
       nomRaisonSociale:
         [currentDon.donateur.prenom, currentDon.donateur.nom].filter(Boolean).join(" ") ||
         undefined,
       representant: currentDon.donateur.organisme || undefined,
       adresse: currentDon.localisation || undefined,
       telephone: currentDon.donateur.telephone,
       email: currentDon.donateur.email,
     },
     nature: naturePdf,
     natureAutresDetail: natureDetail,
     description: currentDon.description || don.description,
     objectif: currentDon.objectif || don.objectif,
     objectifAutresDetail:
       (currentDon.objectif || don.objectif) === "AUTRES"
         ? (currentDon.objectifAutre || don.objectifAutre)
         : undefined,
     faitA: currentDon.faitA || don.faitA || "Abomey-Calavi",
     dateReception: currentDon.dateReception
       ? new Date(currentDon.dateReception).toLocaleDateString("fr-FR")
       : generationDate.toLocaleDateString("fr-FR"),
     responsable: currentDon.responsable || don.responsable || "HEDJE ZINSOU RAOUL",
     photosPreuves: temporaryPhotos,
    });

    const ficheUrl = await saveFile(
      "fiches",
      `fiche-${don.reference}.pdf`,
      buffer,
    );

    await markDonFicheGenerated(don.id, ficheUrl);

    try {
      await envoyerMail({
        to: don.donateur.email,
        sujet: `Attestation PDF — Don ${don.reference}`,
        html: templateEmail(
          `<p>Bonjour ${don.donateur.prenom},</p><p>Votre attestation officielle est disponible.</p><p>Référence : ${don.reference}</p><p>Cordialement,<br/>ONG Global Actions Solidarité</p>`,
        ),
        pieceJointe: { nom: `fiche-${don.reference}.pdf`, contenu: buffer },
        donId: don.id,
      });
    } catch (emailError) {
      console.error("[admin] Email notification failed:", emailError);
    }

    redirect(`/admin/dons/${don.id}?generated=1`);
  }

  async function handleUpdateDetails(formData) {
    "use server";
    await mettreAJourDonDetails(don.id, formData);
  }

  async function handleEnvoyerAttestation(formData) {
    "use server";
    formData.set("donId", don.id);
    return envoyerAttestationDonateur(formData);
  }

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display font-semibold text-ong-bleu text-[28px]">
              Don {don.reference}
            </h1>
            {don.messages.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800" title="Messages en attente">
                💬 {don.messages.length}
              </span>
            )}
          </div>
          <p className="mt-1 text-[13px] text-ong-muted">
            {don.donateur.prenom} {don.donateur.nom} — {don.nature}
          </p>
        </div>
        <span
          className={`inline-flex items-center border px-2.5 py-1 rounded-full text-[12px] font-medium ${DON_STATUS_STYLES[don.statut] || "bg-gray-50 text-gray-700 border-gray-200"}`}
        >
          {DON_STATUS_LABELS[don.statut] || "Statut inconnu"}
        </span>
      </div>

      {don.ficheUrl && (
        <div className="mt-6 bg-white border border-ong-bordure rounded-lg p-6">
          <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4 flex items-center gap-2">
            <span>📄</span>
            <span>Attestation de don</span>
          </h2>
          <div className="flex flex-wrap gap-3">
            <a
              href={don.ficheUrl}
              download={`attestation-${don.reference}.pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-md uppercase bg-ong-bleu text-white text-[14px] font-medium cursor-pointer hover:bg-ong-bleu-fonce transition-colors"
            >
              <Icon className="text-white" name="file-pdf" fixedWidth />
              Télécharger l&apos;attestation (PDF)
            </a>
            {peutGererAttestations && (
              <EnvoyerAttestationButton
                formAction={handleEnvoyerAttestation}
                email={don.donateur.email}
              />
            )}
          </div>
          <div className="mt-5 rounded-md border border-ong-bordure overflow-hidden bg-ong-fond">
            <iframe
              src={don.ficheUrl}
              title={`Attestation ${don.reference}`}
              className="w-full h-[560px]"
            />
          </div>
          <p className="mt-2 text-[12px] text-ong-muted">
            Aperçu de l&apos;attestation telle qu&apos;elle sera imprimée. Si le
            visualiseur ne s&apos;affiche pas, utilisez le bouton de
            téléchargement.
          </p>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-ong-bordure rounded-lg p-6">
          <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4">
            Informations du donateur
          </h2>
          <dl className="space-y-2 text-[13px]">
            <div>
              <dt className="text-ong-muted">Nom complet</dt>
              <dd className="text-ong-texte font-medium">
                {don.donateur.prenom} {don.donateur.nom}
              </dd>
            </div>
            {don.donateur.organisme && (
              <div>
                <dt className="text-ong-muted">Organisme</dt>
                <dd className="text-ong-texte font-medium">
                  {don.donateur.organisme}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-ong-muted">Email</dt>
              <dd className="text-ong-texte font-medium">
                {don.donateur.email}
              </dd>
            </div>
            <div>
              <dt className="text-ong-muted">Téléphone</dt>
              <dd className="text-ong-texte font-medium">
                {don.donateur.telephone}
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white border border-ong-bordure rounded-lg p-6">
          <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4">
            Détails du don
          </h2>
          <dl className="space-y-2 text-[13px]">
            <div>
              <dt className="text-ong-muted">Nature</dt>
              <dd className="text-ong-texte font-medium">{don.nature}</dd>
            </div>
            <div>
              <dt className="text-ong-muted">Contenu du don</dt>
              <dd className="text-ong-texte font-medium whitespace-pre-line">{don.description}</dd>
            </div>
            <div>
              <dt className="text-ong-muted">Ce à quoi le don a servi <span className="text-[11px]">(privé, ONG uniquement)</span></dt>
              <dd className="text-ong-texte font-medium whitespace-pre-line">{don.aQuoiServi || "—"}</dd>
            </div>
            <div>
              <dt className="text-ong-muted">Localisation</dt>
              <dd className="text-ong-texte font-medium">{don.localisation}</dd>
            </div>
            <div>
              <dt className="text-ong-muted">Date de soumission</dt>
              <dd className="text-ong-texte font-medium">
                {don.createdAt.toLocaleDateString("fr-FR")}
              </dd>
            </div>
            {don.ficheUrl && (
              <div>
                <dt className="text-ong-muted">Attestation PDF</dt>
                <dd>
                  <a
                    href={don.ficheUrl}
                    target="_blank"
                    style={{ color: "white" }}
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-ong-bleu text-white text-[13px] font-medium hover:bg-ong-bleu-fonce transition-colors"
                  >
                    <Icon className="text-white" name="file-pdf" fixedWidth />
                    Voir / Télécharger la fiche
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
      {don.statut === "PROGRAMMEE" ? (
        <ProgrammerDonateurPage
          donId={don.id}
          initialDate={don.dateProgrammation ? new Date(don.dateProgrammation).toISOString().split("T")[0] : ""}
          mode="edit"
        />
      ) : (
        <ProgrammerDonateurPage donId={don.id} />
      )}

      <div className="mt-6 bg-white border border-ong-bordure rounded-lg p-6">
        <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4 flex items-center gap-2">
          <span>💬</span>
          <span>Messagerie sécurisée</span>
          {don.messages.length > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">{don.messages.length}</span>
          )}
        </h2>

        {don.messages.length > 0 ? (
          <div className="space-y-3">
            {don.messages.map((message) => (
              <div key={message.id} className={`rounded-lg border p-3 ${message.expediteur === "ADMIN" ? "border-ong-bleu bg-ong-bleu-tres-clair" : "border-ong-bordure bg-slate-50"}`}>
                <div className="mb-1 flex items-center justify-between gap-2 text-[12px] text-ong-muted">
                  <span>{message.expediteur === "ADMIN" ? "Équipe ONG-GAS" : "Donateur"}</span>
                  <span>{new Date(message.createdAt).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                </div>
                <p className="whitespace-pre-wrap text-[14px] text-ong-texte">{message.contenu}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[14px] text-ong-texte-secondaire">Aucune conversation pour ce dossier.</p>
        )}

        {peutModifier ? (
        <form action={repondreMessageAdmin} className="mt-5 space-y-3">
          <input type="hidden" name="donId" value={don.id} />
          <label htmlFor="message-admin" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
            Répondre au donateur
          </label>
          <textarea
            id="message-admin"
            name="contenu"
            required
            rows={4}
            placeholder="Écrivez la réponse à envoyer au donateur..."
            className="w-full rounded-md border border-ong-bordure bg-white px-3 py-2.5 text-[14px] text-ong-texte focus:outline-none focus:ring-2 focus:ring-ong-bleu focus:border-ong-bleu"
          />
          <BoutonEnvoi type="submit" className="inline-flex h-11 items-center justify-center rounded-md bg-ong-bleu px-5 text-[14px] font-medium text-white hover:bg-ong-bleu-fonce transition-colors">
            Envoyer la réponse
          </BoutonEnvoi>
        </form>
        ) : (
          <p className="mt-5 rounded-md border border-ong-bordure bg-ong-fond px-4 py-3 text-[13px] text-ong-muted">
            Votre compte ne permet pas de répondre aux messages des donateurs.
          </p>
        )}
      </div>

      <div className="mt-6 bg-white border border-ong-bordure rounded-lg p-6">
        <h2 className="font-display font-semibold text-blue-700 text-[16px] mb-4">
          Soumission des preuves
        </h2>

        {don.photos.length >= 10 ? (
          <p className="text-[13px] text-ong-muted">
            Limite de 10 photos atteinte.
          </p>
        ) : peutModifier ? (
          <PhotoUploadForm
            action={handleUploadPhoto}
            existingCount={don.photos.length}
          />
        ) : (
          <p className="text-[13px] text-ong-muted">
            Votre compte ne permet pas d&apos;ajouter des photos.
          </p>
        )}

        {don.photos.length > 0 && (
          <PhotoProofs
            photos={don.photos}
            deleteAction={handleDeletePhoto}
            peutSupprimer={peutModifier}
          />
        )}
      </div>

      <div className="mt-6 bg-white border border-ong-bordure rounded-lg p-6">
        <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4">
          Détails de la fiche PDF
        </h2>
        {peutModifier ? (
        <form action={handleUpdateDetails} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="objectif"
                className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
              >
                Objectif du don
              </label>
              <select
                id="objectif"
                name="objectif"
                defaultValue={don.objectif}
                className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
              >
                <option value="EDUCATION">Soutien à l&apos;éducation</option>
                <option value="AIDE_SOCIALE">Aide sociale / Humanitaire</option>
                <option value="FORMATION">Formation</option>
                <option value="AUTRES">Autres</option>
              </select>
            </div>
            {don.objectif === "AUTRES" && (
              <div>
                <label
                  htmlFor="objectifAutre"
                  className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
                >
                  Préciser l&apos;objectif
                </label>
                <input
                  id="objectifAutre"
                  name="objectifAutre"
                  type="text"
                  defaultValue={don.objectifAutre || ""}
                  className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
                />
              </div>
            )}
            <div>
              <label
                htmlFor="responsable"
                className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
              >
                Responsable
              </label>
              <input
                id="responsable"
                name="responsable"
                type="text"
                defaultValue={don.responsable || "HEDJE ZINSOU RAOUL"}
                className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
              />
            </div>
            <div>
              <label
                htmlFor="faitA"
                className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
              >
                Fait à (lieu)
              </label>
              <input
                id="faitA"
                name="faitA"
                type="text"
                defaultValue={don.faitA || "Abomey-Calavi"}
                placeholder="Ex : Abomey-Calavi"
                className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
              />
            </div>
            <div>
              <label
                htmlFor="dateReception"
                className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
              >
                Date de réception
              </label>
              <input
                id="dateReception"
                name="dateReception"
                type="date"
                defaultValue={
                  don.dateReception
                    ? don.dateReception.toISOString().split("T")[0]
                    : new Date().toISOString().split("T")[0]
                }
                className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="description"
              className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
            >
              Contenu du don (figure sur la fiche de don)
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              minLength={10}
              maxLength={5000}
              required
              defaultValue={don.description || ""}
              placeholder="Ex : 1 sac, des chaussures, 2 cartons de livres..."
              className="w-full rounded-md border border-ong-bordure bg-white px-3 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
            />
          </div>
          <div>
            <label
              htmlFor="aQuoiServi"
              className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
            >
              Ce à quoi le don a servi (privé, ONG uniquement)
            </label>
            <textarea
              id="aQuoiServi"
              name="aQuoiServi"
              rows={3}
              defaultValue={don.aQuoiServi || ""}
              placeholder="Ex : les biens ont servi à soutenir l'éducation des enfants..."
              className="w-full rounded-md border border-ong-bordure bg-white px-3 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
            />
          </div>
          <div className="flex justify-end">
            <BoutonEnvoi
              type="submit"
              className="h-10 px-5 rounded-md border border-ong-bleu text-ong-bleu text-[14px] font-medium cursor-pointer hover:bg-ong-fond"
            >
              Enregistrer les détails
            </BoutonEnvoi>
          </div>
        </form>
        ) : (
          <p className="rounded-md border border-ong-bordure bg-ong-fond px-4 py-3 text-[13px] text-ong-muted">
            Votre compte ne permet pas de modifier les détails du don.
          </p>
        )}
      </div>

      <div className="mt-6 bg-white border border-ong-bordure rounded-lg p-6">
        <h2 className="font-display font-semibold text-ong-bleu text-[16px] mb-4">
          Validation & Actions
        </h2>
        {peutChangerStatut ? (
        <form action={handleStatusChange} className="space-y-4">
          <div>
            <label
              htmlFor="observations"
              className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5"
            >
              Observations
            </label>
            <textarea
              id="observations"
              name="observations"
              rows={3}
              className="w-full px-3 py-2.5 rounded-md border border-ong-bordure bg-white text-[15px]"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              type="hidden"
              name="nextStatus"
              value={
                don.statut === "REJETE"
                  ? "EN_VERIFICATION"
                  : don.statut === "SOUMIS"
                    ? "EN_VERIFICATION"
                    : don.statut === "EN_VERIFICATION"
                      ? "INSPECTE"
                      : don.statut === "PROGRAMMEE"
                        ? "VALIDE"
                        : "VALIDE"
              }
            />
            <BoutonEnvoi
              disabled={["VALIDE", "FICHE_GENEREE", "PROGRAMMEE"].includes(don.statut)}
              type="submit"
              className="disabled:cursor-not-allowed h-11 uppercase px-5 rounded-md bg-ong-vert text-white cursor-pointer text-[14px] font-medium hover:brightness-95"
            >
              {don.statut === "VALIDE" || don.statut === "FICHE_GENEREE"
                ? "Don validé"
                : don.statut === "PROGRAMMEE"
                  ? "Don programmé"
                  : don.statut === "REJETE"
                    ? "Reprendre le traitement"
                    : don.statut === "SOUMIS"
                      ? "Passer en vérification"
                      : don.statut === "EN_VERIFICATION"
                        ? "Marquer inspecté"
                        : "Valider le don"}
            </BoutonEnvoi>
            {peutGererAttestations && (
              <GenererFicheButton don={don} formAction={handleGeneratePDF} />
            )}
          </div>
        </form>
        ) : (
          <p className="rounded-md border border-ong-bordure bg-ong-fond px-4 py-3 text-[13px] text-ong-muted">
            Votre compte ne permet pas de changer le statut des dons.
          </p>
        )}
        <div className="flex flex-wrap items-end gap-3">
          {peutChangerStatut &&
            ["SOUMIS", "EN_VERIFICATION", "INSPECTE"].includes(don.statut) && (
              <RefuserDon formAction={handleStatusChange} />
            )}
          {peutSupprimer && (
            <div className="mb-4">
              <Supprimer id={don.id} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
