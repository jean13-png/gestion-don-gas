// GET /api/assistant/v1/derniers-dons : derniers dons reçus (lecture seule).
// Aucune donnée d'identité du donateur : référence, nature, statut et date seulement.
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cleLectureValide } from "@/lib/lecture-assistant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!cleLectureValide(req.headers.get("x-assistant-key"))) {
    return NextResponse.json({ ok: false, erreur: "Non autorisé." }, { status: 401 });
  }
  const [total, dons] = await Promise.all([
    prisma.don.count(),
    prisma.don.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { reference: true, nature: true, natureAutre: true, statut: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({
    ok: true,
    total,
    dons: dons.map((d) => ({
      reference: d.reference,
      nature: d.nature === "AUTRE" && d.natureAutre ? d.natureAutre : String(d.nature),
      statut: d.statut,
      recuLe: d.createdAt.toISOString().slice(0, 10),
    })),
    genereLe: new Date().toISOString(),
  });
}
