import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import prisma from "@/lib/prisma";
import { getAdminActuel, aPermission } from "@/lib/auth";
import { limiteRoute } from "@/lib/securite";
import { cheminArchiveValide } from "@/lib/rapport-annuel/archive";

/**
 * Téléchargement d'un fichier d'archive (rapport PDF, photo, document).
 * Réservé aux comptes disposant de l'autorisation « archives.gerer ».
 */

const TYPES_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip",
};

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!limiteRoute(request, "archives-fichier", 120)) {
    return NextResponse.json({ error: "Trop de requêtes." }, { status: 429 });
  }

  const admin = await getAdminActuel();
  if (!admin || !aPermission(admin, "archives.gerer")) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }

  const { id } = await params;
  const fichier = await prisma.archiveFichier.findUnique({ where: { id } });
  if (!fichier || !cheminArchiveValide(fichier.chemin)) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  let contenu: Buffer;
  try {
    contenu = await fs.readFile(fichier.chemin);
  } catch {
    return NextResponse.json({ error: "Fichier introuvable sur le serveur" }, { status: 404 });
  }

  const extension = path.extname(fichier.nom).toLowerCase();
  const nomTelechargement = fichier.nom.replace(/[\r\n"]/g, "_");

  return new NextResponse(new Uint8Array(contenu), {
    headers: {
      "Content-Type": TYPES_MIME[extension] ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${nomTelechargement}"`,
      "Content-Length": String(contenu.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
