"use client";

import { useState } from "react";
import { useActionState } from "react";
import { soumettreDon } from "@/app/actions/donations";
import Icon from "@/components/ui/Icon";
import { BoutonEnvoi } from "@/components/BoutonEnvoi";

export default function DonPage() {
  const [nature, setNature] = useState("");
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [organisme, setOrganisme] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [natureAutre, setNatureAutre] = useState("");
  const [description, setDescription] = useState("");
  const [pays, setPays] = useState("");
  const [ville, setVille] = useState("");
  const [quartierVillage, setQuartierVillage] = useState("");
  const [localisation, setLocalisation] = useState("");
  const [objectif, setObjectif] = useState("");
  const [objectifAutre, setObjectifAutre] = useState("");
  const [state, formaAction, isPending] = useActionState(soumettreDon, null);

  return (
    <section className="bg-ong-fond py-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="font-display font-semibold text-ong-bleu text-[28px]">
          Soumettre un don
        </h1>
        <p className="mt-3 text-[16px] text-ong-texte">
          Remplissez le formulaire ci-dessous. Une référence unique vous sera
          transmise par e-mail.
        </p>

        <form action={formaAction} className="mt-10 space-y-8">
          <fieldset className="border border-ong-bordure rounded-lg bg-white p-6">
            <legend className="px-2 font-display font-semibold text-ong-bleu text-[15px]">
              Vos coordonnées
            </legend>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prenom" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Prénom
                </label>
                <input id="prenom" name="prenom" type="text" required value={prenom} onChange={(e) => setPrenom(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
              <div>
                <label htmlFor="nom" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Nom
                </label>
                <input id="nom" name="nom" type="text" required value={nom} onChange={(e) => setNom(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="organisme" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Organisme / Entreprise <span className="text-ong-muted">(optionnel)</span>
                </label>
                <input id="organisme" name="organisme" type="text" value={organisme} onChange={(e) => setOrganisme(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
              <div>
                <label htmlFor="email" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Email
                </label>
                <input id="email" name="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
              <div>
                <label htmlFor="telephone" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Téléphone
                </label>
                <input id="telephone" name="telephone" type="tel" required value={telephone} onChange={(e) => setTelephone(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
            </div>
          </fieldset>

          <fieldset className="border border-ong-bordure rounded-lg bg-white p-6">
            <legend className="px-2 font-display font-semibold text-ong-bleu text-[15px]">
              Votre don
            </legend>
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="nature" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Nature du don
                </label>
                <select
                  id="nature"
                  name="nature"
                  required
                  value={nature}
                  onChange={(e) => setNature(e.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
                >
                  <option value="">Sélectionner...</option>
                 <optgroup label="Matériel informatique & pédagogique">
                   <option value="MATERIEL_INFORMATIQUE">Matériel informatique</option>
                   <option value="EQUIPEMENT_PEDAGOGIQUE">Équipement pédagogique</option>
                   <option value="ORDINATEURS">Des ordinateurs</option>
                   <option value="IMPRIMANTES">Des imprimantes</option>
                 </optgroup>

                 <optgroup label="Vêtements & vivres">
                   <option value="DES_HABITS">Des habits</option>
                   <option value="DES_VIVRES">Des vivres</option>
                 </optgroup>

                 <optgroup label="Mobilier & équipements">
                   <option value="MOBILIER">Du mobilier (tables, chaises, tableaux, bancs…)</option>
                   <option value="MATELAS">Des matelas</option>
                   <option value="FAUTEUILS_MEDICAUX">Des fauteuils médicaux</option>
                   <option value="BEQUILLES">Des béquilles</option>
                   <option value="JOUETS">Des jouets</option>
                   <option value="LIVRES">Des livres</option>
                   <option value="MACHINES_A_COUDRE">Des machines à coudre</option>
                 </optgroup>

                 <optgroup label="Véhicules & transport">
                   <option value="VEHICULES">Des véhicules</option>
                   <option value="BUS_TRANSPORT">Un bus de transport en commun</option>
                 </optgroup>

                 <optgroup label="Biens immobiliers">
                   <option value="APPARTEMENT">Un appartement</option>
                   <option value="MAISON">Une maison</option>
                 </optgroup>

                 <optgroup label="Autres">
                   <option value="DON_FINANCIER">Don financier</option>
                   <option value="AUTRE">Autre</option>
                 </optgroup>
                </select>
              </div>

              {nature === "AUTRE" && (
                <div>
                  <label htmlFor="natureAutre" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Préciser la nature du don
                  </label>
                     <input
                     id="natureAutre"
                     name="natureAutre"
                     type="text"
                     required
                     value={natureAutre}
                     onChange={(e) => setNatureAutre(e.target.value)}
                     className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
                     placeholder="Ex : mobilier, accompagnement logistique..."
                   />
                </div>
              )}

              <div>
                <label htmlFor="objectif" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Objectif du don
                </label>
                <select
                  id="objectif"
                  name="objectif"
                  required
                  value={objectif}
                  onChange={(e) => setObjectif(e.target.value)}
                  className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
                >
                  <option value="">Sélectionner...</option>
                  <option value="EDUCATION">Soutien à l'éducation</option>
                  <option value="AIDE_SOCIALE">Aide sociale / Humanitaire</option>
                  <option value="FORMATION">Formation</option>
                  <option value="AUTRES">Autres</option>
                </select>
              </div>

              {objectif === "AUTRES" && (
                <div>
                  <label htmlFor="objectifAutre" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Préciser l'objectif du don
                  </label>
                  <input
                    id="objectifAutre"
                    name="objectifAutre"
                    type="text"
                    required
                    value={objectifAutre}
                    onChange={(e) => setObjectifAutre(e.target.value)}
                    className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert"
                    placeholder="Ex : construction d'un puits..."
                  />
                </div>
              )}

              <div>
                <label htmlFor="description" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                  Contenu du don
                </label>
                <textarea id="description" name="description" rows={4} required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2.5 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pays" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Pays
                  </label>
                  <input id="pays" name="pays" type="text" required value={pays} onChange={(e) => setPays(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" placeholder="Ex : Bénin" />
                </div>
                <div>
                  <label htmlFor="ville" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Ville
                  </label>
                  <input id="ville" name="ville" type="text" required value={ville} onChange={(e) => setVille(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" placeholder="Ex : Cotonou" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="quartierVillage" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Quartier / village
                  </label>
                  <input id="quartierVillage" name="quartierVillage" type="text" required value={quartierVillage} onChange={(e) => setQuartierVillage(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" placeholder="Ex : Akpakpa, Ouando" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="localisation" className="block text-[12px] font-medium text-ong-muted uppercase tracking-wider mb-1.5">
                    Détail / lieu de dépôt ou d&apos;enlèvement
                  </label>
                  <input id="localisation" name="localisation" type="text" value={localisation} onChange={(e) => setLocalisation(e.target.value)} className="w-full h-11 px-3 rounded-md border border-ong-bordure bg-white text-[15px] focus:outline-none focus:ring-2 focus:ring-ong-vert focus:border-ong-vert" placeholder="Ex : près de l'école, rue principale..." />
                </div>
              </div>
            </div>
          </fieldset>

          {state?.error && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-[13px] px-4 py-3 rounded-md">
              {state.error}
            </div>
          )}

          <BoutonEnvoi
          disabled={isPending}
            type="submit"
            className="cursor-pointer disabled:bg-gray-500 disabled:cursor-not-allowed w-full inline-flex items-center justify-center gap-2 h-12 px-5 rounded-md bg-ong-bleu text-white text-[15px] font-medium hover:bg-ong-bleu-fonce transition-colors"
          >
            <Icon name="paper-plane" />
            {isPending ? "Envoi en cours..." : "Soumettre ma demande"}
          </BoutonEnvoi>
        </form>
      </div>
    </section>
  );
}
