import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handlers } from "@/lib/auth";
import { limiteRoute } from "@/lib/securite";

const TROP_DE_REQUETES = () =>
  NextResponse.json({ error: "Trop de requêtes. Réessayez dans une minute." }, { status: 429 });

// Verrou après échecs de connexion : voir src/lib/auth.ts. Ici, limite par route.
export async function GET(request: NextRequest) {
  if (!limiteRoute(request, "auth-get", 120)) return TROP_DE_REQUETES();
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (!limiteRoute(request, "auth-post", 60)) return TROP_DE_REQUETES();
  return handlers.POST(request);
}
