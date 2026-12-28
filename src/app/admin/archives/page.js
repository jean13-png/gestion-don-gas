import prisma from "@/lib/prisma";
import { getAdminActuel, aPermission } from "@/lib/auth";
import AccesRefuse from "@/components/admin/AccesRefuse";
import ArchivesManager from "./ArchivesManager";

export const dynamic = "force-dynamic";

export default async function AdminArchivesPage() {
  const admin = await getAdminActuel();

  if (!admin || !aPermission(admin, "archives.gerer")) {
    return <AccesRefuse quoi="les archives des dons" />;
  }

  const clotures = await prisma.clotureAnnee.findMany({
    orderBy: [{ annee: "desc" }, { version: "desc" }],
    include: { fichiers: { orderBy: { ajouteLe: "asc" } } },
  });

  const anneeCourante = Number(
    new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: "Africa/Porto-Novo" }).format(new Date()),
  );

  return (
    <ArchivesManager
      clotures={JSON.parse(JSON.stringify(clotures))}
      anneeCourante={anneeCourante}
    />
  );
}
