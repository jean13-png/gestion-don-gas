"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import { clotureAnnee, ajouterFichierCloture } from "@/app/actions/archives";
import { BoutonEnvoi } from "@/components/BoutonEnvoi";

const etatInitial = { error: "", success: "" };
const champ = "mt-1 w-full h-11 rounded-md border border-ong-bordure bg-white px-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-ong-bleu";

const formatDate = (valeur) =>
  new Date(valeur).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Porto-Novo",
  });

const TYPE_LIBELLE = { PDF: "PDF", PHOTO: "Photo", AUTRE: "Document" };

export default function ArchivesManager({ clotures, anneeCourante }) {
  const [etat, formAction, enCours] = useActionState(clotureAnnee, etatInitial);
  const [annee, setAnnee] = useState(anneeCourante);
  const formRef = useRef(null);

  useEffect(() => {
    if (etat?.success) {
      formRef.current?.reset();
      setAnnee(anneeCourante);
    }
  }, [etat, anneeCourante]);

  // Regroupement par année (les clôtures arrivent déjà triées : année puis version décroissantes)
  const parAnnee = clotures.reduce((acc, c) => {
    (acc[c.annee] ||= []).push(c);
    return acc;
  }, {});
  const annees = Object.keys(parAnnee).map(Number).sort((a, b) => b - a);

  return (
    <div className="space-y-8 max-w-5xl">
      <header>
        <h1 className="font-display text-[22px] font-semibold text-ong-bleu">Archives des dons</h1>
        <p className="mt-1 text-[13px] text-ong-muted">
          Clôturez une année pour figer un rapport PDF (chiffres, répartitions, détail des dons, photos).
          Chaque clôture crée une version ; les versions précédentes restent consultables.
          Le rapport est une photographie des dons à la date de clôture : il ne verrouille pas les dons.
        </p>
      </header>

      <section className="bg-white border border-ong-bordure rounded-lg p-6">
        <h2 className="text-[16px] font-semibold text-ong-bleu">Clôturer une année</h2>
        {etat?.error && (
          <p role="alert" className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">{etat.error}</p>
        )}
        {etat?.success && (
          <p role="status" className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">{etat.success}</p>
        )}
        <form
          ref={formRef}
          action={formAction}
          className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
          onSubmit={(event) => {
            const confirmation = event.currentTarget.confirmation.value.trim();
            if (confirmation !== `CLOTURER ${annee}`) return;
            if (!window.confirm(`Clôturer ${annee} ? Un nouveau rapport PDF sera généré et archivé.`)) {
              event.preventDefault();
            }
          }}
        >
          <label className="text-[13px]">Année
            <input
              name="annee"
              type="number"
              min={2000}
              max={anneeCourante}
              value={annee}
              onChange={(e) => setAnnee(Number(e.target.value))}
              required
              className={champ}
            />
          </label>
          <label className="text-[13px] sm:col-span-2">Confirmation
            <input
              name="confirmation"
              type="text"
              autoComplete="off"
              placeholder={`Tapez CLOTURER ${annee}`}
              required
              className={champ}
            />
          </label>
          <div className="sm:col-span-3 flex justify-end">
            <BoutonEnvoi
              type="submit"
              disabled={enCours}
              className="h-11 rounded-md bg-ong-bleu px-5 text-[14px] font-medium text-white hover:bg-ong-bleu-fonce disabled:opacity-60"
            >
              {enCours ? "Génération du rapport..." : "Clôturer et archiver"}
            </BoutonEnvoi>
          </div>
        </form>
      </section>

      {annees.length === 0 && (
        <p className="text-[14px] text-ong-muted">Aucune année n&apos;a encore été clôturée.</p>
      )}

      {annees.map((an) => (
        <section key={an} className="space-y-4">
          <h2 className="font-display text-[18px] font-semibold text-ong-bleu">{an}</h2>
          {parAnnee[an].map((c) => (
            <ClotureCarte key={c.id} cloture={c} />
          ))}
        </section>
      ))}
    </div>
  );
}

function ClotureCarte({ cloture }) {
  const rapport = cloture.fichiers.find((f) => f.type === "PDF" && f.nom.startsWith("rapport-"));
  const autres = cloture.fichiers.filter((f) => f !== rapport);

  return (
    <article className="bg-white border border-ong-bordure rounded-lg p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ong-texte">Version {cloture.version}</h3>
          <p className="mt-1 text-[12px] text-ong-muted">
            Clôturée le {formatDate(cloture.clotureLe)} par {cloture.cloturePar}
          </p>
          <p className="mt-1 text-[13px] text-ong-texte">
            {cloture.nbDons} don(s){cloture.nbRejetes ? `, ${cloture.nbRejetes} rejeté(s) exclus` : ""}
          </p>
          <p className="mt-1 text-[12px] text-ong-muted">
            {cloture.texteIa
              ? `Synthèse rédigée par l'IA (${cloture.modeleIa}).`
              : `Synthèse IA absente : ${cloture.erreurIa ?? "non générée"}`}
          </p>
        </div>
        {rapport && (
          <a
            href={`/api/archives/${rapport.id}`}
            className="inline-flex h-10 items-center rounded-md bg-ong-bleu px-4 text-[13px] font-medium text-white hover:bg-ong-bleu-fonce"
          >
            Télécharger le rapport PDF
          </a>
        )}
      </div>

      <div className="mt-5 border-t border-ong-bordure pt-4">
        <h4 className="text-[12px] font-medium uppercase tracking-wider text-ong-muted">Fichiers joints</h4>
        {autres.length === 0 ? (
          <p className="mt-2 text-[13px] text-ong-muted">Aucun fichier joint pour cette version.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ong-bordure">
            {autres.map((f) => (
              <li key={f.id} className="flex items-center justify-between py-2 text-[13px]">
                <span className="text-ong-texte">
                  <span className="mr-2 rounded bg-ong-fond px-2 py-0.5 text-[11px] text-ong-muted">{TYPE_LIBELLE[f.type] ?? f.type}</span>
                  {f.nom}
                </span>
                <a href={`/api/archives/${f.id}`} className="text-ong-bleu hover:underline">Télécharger</a>
              </li>
            ))}
          </ul>
        )}
        <AjoutFichier clotureId={cloture.id} />
      </div>
    </article>
  );
}

function AjoutFichier({ clotureId }) {
  const [etat, formAction, enCours] = useActionState(ajouterFichierCloture, etatInitial);
  const formRef = useRef(null);

  useEffect(() => {
    if (etat?.success) formRef.current?.reset();
    if (etat?.error) Swal.fire({ title: "Ajout impossible", text: etat.error, icon: "error", confirmButtonColor: "#4278E1" });
  }, [etat]);

  return (
    <form ref={formRef} action={formAction} encType="multipart/form-data" className="mt-4 flex flex-wrap items-center gap-3">
      <input type="hidden" name="clotureId" value={clotureId} />
      <input
        name="fichier"
        type="file"
        required
        disabled={enCours}
        accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.pptx,.csv,.txt,.zip"
        className="block text-[13px] text-ong-texte file:mr-3 file:rounded-md file:border-0 file:bg-ong-fond file:px-3 file:py-2 file:text-[13px] file:text-ong-bleu"
      />
      <BoutonEnvoi
        type="submit"
        disabled={enCours}
        className="h-9 rounded-md border border-ong-bleu px-4 text-[13px] font-medium text-ong-bleu hover:bg-ong-fond disabled:opacity-60"
      >
        {enCours ? "Envoi..." : "Ajouter aux archives"}
      </BoutonEnvoi>
      {etat?.success && <span role="status" className="text-[12px] text-emerald-700">{etat.success}</span>}
    </form>
  );
}
