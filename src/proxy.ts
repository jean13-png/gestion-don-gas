import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { autoriseMemoire } from "@/lib/securite";

// Limite de debit globale par adresse IP, sur toutes les routes (pages, actions, API).
const LIMITE_GLOBALE_PAR_MINUTE = 300;

const controleAdmin = auth((request) => {
  // Seul l'espace admin exige une session ; les pages publiques restent accessibles.
  if (!request.nextUrl.pathname.startsWith("/admin")) return NextResponse.next();
  if (!request.auth) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  return NextResponse.next();
});

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  if (!autoriseMemoire(`global:${ip}`, LIMITE_GLOBALE_PAR_MINUTE, 60_000)) {
    return new NextResponse("Trop de requêtes. Réessayez dans une minute.", {
      status: 429,
      headers: { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (controleAdmin as any)(request, event);
}

export const config = {
  // Toutes les routes, sauf les fichiers statiques.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|css|js|woff2?|pdf)$).*)"],
};
