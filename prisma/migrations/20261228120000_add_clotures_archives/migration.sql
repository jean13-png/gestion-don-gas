-- Clôture annuelle des dons et archives (rapports PDF, photos, autres fichiers).
-- Additif : aucune table ni colonne existante n'est modifiée.

-- CreateTable
CREATE TABLE "ClotureAnnee" (
    "id" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "cloturePar" TEXT NOT NULL,
    "clotureLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nbDons" INTEGER NOT NULL,
    "nbRejetes" INTEGER NOT NULL,
    "statistiques" JSONB NOT NULL,
    "texteIa" TEXT,
    "modeleIa" TEXT,
    "erreurIa" TEXT,
    "sha256Rapport" TEXT NOT NULL,

    CONSTRAINT "ClotureAnnee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArchiveFichier" (
    "id" TEXT NOT NULL,
    "clotureId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "chemin" TEXT NOT NULL,
    "taille" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArchiveFichier_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClotureAnnee_annee_version_key" ON "ClotureAnnee"("annee", "version");

-- AddForeignKey
ALTER TABLE "ArchiveFichier" ADD CONSTRAINT "ArchiveFichier_clotureId_fkey" FOREIGN KEY ("clotureId") REFERENCES "ClotureAnnee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Autorisation « archives.gerer » : accordée aux comptes qui gèrent déjà les comptes.
UPDATE "Admin"
SET "permissions" = array_append("permissions", 'archives.gerer')
WHERE 'comptes.gerer' = ANY("permissions")
  AND NOT ('archives.gerer' = ANY("permissions"));
