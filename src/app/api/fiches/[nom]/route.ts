import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "@/lib/prisma";
import { getAdminActuel } from "@/lib/auth";
import { limiteRoute } from "@/lib/securite";
import { FICHES_ROOT } from "@/lib/storage";

/**
 * Fiche de don (PDF). Les fiches ne sont JAMAIS servies en statique.
 * Accès autorisé seulement si :
 *  - la personne est connectée à l'espace admin, OU
 *  - le paramètre ?ref= correspond à la référence du don (lien du suivi donateur).
 * Sans l'un de ces deux éléments : 403. Fiche inconnue : 404.
 */

const NOM_FICHE_VALIDE = /^fiche-[A-Za-z0-9-]+\.pdf$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ nom: string }> },
) {
  if (!limiteRoute(request, "fiches-pdf", 120)) {
    return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  }

  const { nom } = await params;
  if (!NOM_FICHE_VALIDE.test(nom)) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  // La fiche doit appartenir à un don (évite de servir un fichier arbitraire).
  const don = await prisma.don.findFirst({
    where: { ficheUrl: `/api/fiches/${nom}` },
    select: { reference: true },
  });
  if (!don) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  const admin = await getAdminActuel();
  const ref = new URL(request.url).searchParams.get("ref");
  if (!admin && ref !== don.reference) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  let contenu: Buffer;
  try {
    contenu = await fs.readFile(path.join(FICHES_ROOT, nom));
  } catch {
    return NextResponse.json({ error: "Fichier introuvable" }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nom}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
