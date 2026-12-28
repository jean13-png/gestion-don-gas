import { z } from "zod";

export const natureDonSchema = z.enum([
  "MATERIEL_INFORMATIQUE",
  "EQUIPEMENT_PEDAGOGIQUE",
  "DON_FINANCIER",
  "DES_HABITS",
  "DES_VIVRES",
  "MACHINES_A_COUDRE",
  "VEHICULES",
  "BUS_TRANSPORT",
  "ORDINATEURS",
  "MOBILIER",
  "JOUETS",
  "LIVRES",
  "FAUTEUILS_MEDICAUX",
  "BEQUILLES",
  "APPARTEMENT",
  "MAISON",
  "MATELAS",
  "IMPRIMANTES",
  "AUTRE",
]);

export const objectifDonSchema = z.enum([
  "EDUCATION",
  "AIDE_SOCIALE",
  "FORMATION",
  "AUTRES",
]);

export const donationSchema = z.object({
  nom: z.string().trim().min(1).max(120),
  prenom: z.string().trim().min(1).max(120),
  organisme: z.string().trim().max(180),
  email: z.string().trim().email().max(254),
  telephone: z.string().trim().min(8).max(30),
  nature: natureDonSchema,
  natureAutre: z.string().trim().max(180),
  description: z.string().trim().min(10).max(5000),
  localisation: z.string().trim().min(1).max(240),
  pays: z.string().trim().max(120).optional().or(z.literal("")),
  ville: z.string().trim().max(120).optional().or(z.literal("")),
  quartierVillage: z.string().trim().max(180).optional().or(z.literal("")),
  objectif: objectifDonSchema,
  objectifAutre: z.string().trim().max(180),
});

export const adminDonDetailsSchema = z.object({
  objectif: objectifDonSchema,
  objectifAutre: z.string().trim().max(180),
  responsable: z.string().trim().min(1).max(180),
  faitA: z.string().trim().max(180),
  dateReception: z.coerce.date().refine((date) => !Number.isNaN(date.getTime())),
  // Contenu du don (ce que contient le don) : publié sur la fiche PDF.
  description: z.string().trim().min(10).max(5000),
  // Ce à quoi le don a servi : PRIVÉ, réservé à l'ONG (jamais sur la fiche ni côté public).
  aQuoiServi: z.string().trim().max(2000).optional().or(z.literal("")),
});
