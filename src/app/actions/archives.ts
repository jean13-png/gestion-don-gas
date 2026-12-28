"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { unefoisSeulement, echecMetier } from "@/lib/securite";
import { creerCloture, ajouterFichierArchive, ErreurArchive } from "@/lib/rapport-annuel/archive";

const ANNEE_MINIMALE = 2000;

function anneeCourante(): number {
  return Number(
    new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: "Africa/Porto-Novo" }).format(new Date()),
  );
}

export async function clotureAnnee(prevState: unknown, formData: FormData) {
  return unefoisSeulement("clotureAnnee", formData, () => clotureAnneeCorps(formData), echecMetier);
}

async function clotureAnneeCorps(formData: FormData) {
  const admin = await requirePermission("archives.gerer");

  const annee = Number(formData.get("annee"));
  if (!Number.isInteger(annee) || annee < ANNEE_MINIMALE || annee > anneeCourante()) {
    return { error: "Année invalide." };
  }

  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== `CLOTURER ${annee}`) {
    return { error: `Pour confirmer, tapez exactement « CLOTURER ${annee} ».` };
  }

  try {
    const cloture = await creerCloture(annee, admin.nom);
    revalidatePath("/admin/archives");
    return {
      success: `Année ${annee} clôturée : version ${cloture.version}, ${cloture.nbDons} don(s).`,
      cloture: { id: cloture.id, version: cloture.version },
    };
  } catch (erreur) {
    if (erreur instanceof ErreurArchive) return { error: erreur.message };
    console.error("[clotureAnnee] échec :", erreur);
    return { error: "La clôture a échoué. Réessayez ; si le problème persiste, consultez les journaux du serveur." };
  }
}

export async function ajouterFichierCloture(prevState: unknown, formData: FormData) {
  return unefoisSeulement("ajouterFichierCloture", formData, () => ajouterFichierCorps(formData), echecMetier);
}

async function ajouterFichierCorps(formData: FormData) {
  await requirePermission("archives.gerer");

  const clotureId = String(formData.get("clotureId") ?? "").trim();
  const fichier = formData.get("fichier");
  if (!clotureId) return { error: "Clôture manquante." };
  if (!(fichier instanceof File) || fichier.size === 0) return { error: "Choisissez un fichier." };

  try {
    await ajouterFichierArchive(clotureId, fichier);
    revalidatePath("/admin/archives");
    return { success: `« ${fichier.name} » ajouté aux archives.` };
  } catch (erreur) {
    if (erreur instanceof ErreurArchive) return { error: erreur.message };
    console.error("[ajouterFichierCloture] échec :", erreur);
    return { error: "L'ajout du fichier a échoué." };
  }
}
