import { useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, FolderCheck, Package } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  async function handleLogin() {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Connexion impossible pour le moment.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('La fenêtre de connexion a été fermée avant la validation.');
      } else {
        setErrorMsg('Échec de la connexion Google. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-8 md:p-12 flex flex-col justify-between">
          <div>
            <div className="text-lg font-bold tracking-tight text-slate-900 mb-10">
              Comptoir
            </div>

            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-4 [text-wrap:balance]">
              Votre gestion d’entreprise, claire et centralisée.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8">
              Suivez vos stocks en temps réel, créez vos factures prêtes à imprimer et gardez vos dossiers administratifs à jour depuis un espace unique.
            </p>

            <div className="space-y-4 mb-10 border-t border-slate-100 pt-6">
              <div className="flex items-start gap-3">
                <Package className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Suivi des stocks</p>
                  <p className="text-sm text-slate-500">
                    Quantités disponibles, alertes de réapprovisionnement et entrées/sorties en un clic.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Facturation simple</p>
                  <p className="text-sm text-slate-500">
                    Devis et factures avec calcul automatique HT / TVA / TTC et export imprimable.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FolderCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Suivi de la paperasse</p>
                  <p className="text-sm text-slate-500">
                    Échéances URSSAF, TVA, contrats et attestations classés par priorité.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{loading ? 'Connexion en cours...' : 'Se connecter avec Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Données sauvegardées en ligne et isolées sur votre compte.</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-slate-100 relative min-h-[280px] lg:min-h-full">
          {!imgError ? (
            <img
              src="/src/assets/images/studio_workspace_cover_1797042340822.jpg"
              alt="Bureau d'atelier organisé avec registres comptables et ordinateur portable"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-200 to-slate-100 flex items-center justify-center p-8">
              <div className="text-center text-slate-600">
                <FileText className="w-10 h-10 mx-auto mb-2 text-slate-400" />
                <p className="text-sm font-medium">Comptoir — Espace de gestion</p>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/55 via-slate-900/10 to-transparent pointer-events-none" />
          <div className="absolute bottom-6 left-6 right-6 text-white">
            <p className="text-sm font-medium text-white/90">
              Pensé pour les dirigeants, artisans et indépendants qui veulent aller à l’essentiel.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
