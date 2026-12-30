import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, FileDown } from 'lucide-react';
import {
  EXTRACTED_CLIENT_AT,
  EXTRACTED_EMITTER,
  EXTRACTED_PAPERWORK,
  EXTRACTED_PROFORMA,
} from '../lib/extractedCompanyData';
import {
  computeInvoiceTotals,
  createInvoiceWithLines,
  createPaperworkDocument,
  saveCompanyProfile,
} from '../lib/firestoreService';
import { formatCurrency, TVA_RATES } from '../lib/format';
import {
  FIELD_LIMITS,
  type CompanyProfile,
  type CurrencyCode,
  type Invoice,
  type PaperworkDocument,
} from '../types/business';

interface SettingsViewProps {
  uid: string;
  userEmail: string;
  company: CompanyProfile | null;
  currency: CurrencyCode;
  existingInvoices: Invoice[];
  existingPaperwork: PaperworkDocument[];
  onChangeCurrency: (next: CurrencyCode) => void;
  onRefresh: () => Promise<void>;
}

export function SettingsView({
  uid,
  userEmail,
  company,
  currency,
  existingInvoices,
  existingPaperwork,
  onChangeCurrency,
  onRefresh,
}: SettingsViewProps) {
  const [companyName, setCompanyName] = useState(company?.companyName || '');
  const [siret, setSiret] = useState(company?.siret || '');
  const [tvaNumber, setTvaNumber] = useState(company?.tvaNumber || '');
  const [address, setAddress] = useState(company?.address || '');
  const [email, setEmail] = useState(company?.email || userEmail || '');
  const [phone, setPhone] = useState(company?.phone || '');
  const [invoicePrefix, setInvoicePrefix] = useState(company?.invoicePrefix || 'FAC');
  const [defaultTvaRate, setDefaultTvaRate] = useState(company?.defaultTvaRate ?? 19);
  const [footerNotes, setFooterNotes] = useState(
    company?.footerNotes || 'Paiement à 30 jours. Pas d’escompte pour règlement anticipé.'
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [importingDocs, setImportingDocs] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const proformaTotals = useMemo(
    () => computeInvoiceTotals(EXTRACTED_PROFORMA.lines),
    []
  );

  const proformaAlreadyImported = useMemo(
    () =>
      existingInvoices.some(
        (inv) =>
          inv.invoiceNumber.trim().toUpperCase() ===
          EXTRACTED_PROFORMA.invoiceNumber.toUpperCase()
      ),
    [existingInvoices]
  );

  const missingPaperwork = useMemo(() => {
    const existingRefs = new Set(
      existingPaperwork.map((doc) => doc.reference.trim().toUpperCase())
    );
    return EXTRACTED_PAPERWORK.filter(
      (doc) => !existingRefs.has(doc.reference.trim().toUpperCase())
    );
  }, [existingPaperwork]);

  useEffect(() => {
    if (company) {
      setCompanyName(company.companyName);
      setSiret(company.siret);
      setTvaNumber(company.tvaNumber);
      setAddress(company.address);
      setEmail(company.email);
      setPhone(company.phone);
      setInvoicePrefix(company.invoicePrefix);
      setDefaultTvaRate(company.defaultTvaRate);
      setFooterNotes(company.footerNotes);
    }
  }, [company]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(null);
    try {
      await saveCompanyProfile(uid, {
        companyName,
        siret,
        tvaNumber,
        address,
        email,
        phone,
        invoicePrefix,
        defaultTvaRate,
        footerNotes,
      });
      await onRefresh();
      setSavedBanner('Les informations de votre entreprise ont été enregistrées.');
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyExtractedProfile() {
    setSaving(true);
    setSavedBanner(null);
    setImportError(null);
    try {
      const nextEmail = EXTRACTED_EMITTER.email || userEmail || '';
      setCompanyName(EXTRACTED_EMITTER.companyName);
      setSiret(EXTRACTED_EMITTER.siret);
      setTvaNumber(EXTRACTED_EMITTER.tvaNumber);
      setAddress(EXTRACTED_EMITTER.address);
      setEmail(nextEmail);
      setPhone(EXTRACTED_EMITTER.phone);
      setInvoicePrefix(EXTRACTED_EMITTER.invoicePrefix);
      setDefaultTvaRate(EXTRACTED_EMITTER.defaultTvaRate);
      setFooterNotes(EXTRACTED_EMITTER.footerNotes);

      if (currency !== 'DZD') {
        onChangeCurrency('DZD');
      }

      await saveCompanyProfile(uid, {
        companyName: EXTRACTED_EMITTER.companyName,
        siret: EXTRACTED_EMITTER.siret,
        tvaNumber: EXTRACTED_EMITTER.tvaNumber,
        address: EXTRACTED_EMITTER.address,
        email: nextEmail,
        phone: EXTRACTED_EMITTER.phone,
        invoicePrefix: EXTRACTED_EMITTER.invoicePrefix,
        defaultTvaRate: EXTRACTED_EMITTER.defaultTvaRate,
        footerNotes: EXTRACTED_EMITTER.footerNotes,
      });
      await onRefresh();
      setSavedBanner(
        'Le profil ETPBH BENZERAFA NAOUFAL a été appliqué et enregistré (devise en DA).'
      );
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Impossible d'enregistrer le profil extrait."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleImportProformaAndContracts() {
    setImportingDocs(true);
    setImportFeedback(null);
    setImportError(null);
    try {
      let importedInvoice = false;
      if (!proformaAlreadyImported) {
        await createInvoiceWithLines(
          uid,
          {
            invoiceNumber: EXTRACTED_PROFORMA.invoiceNumber,
            clientName: EXTRACTED_CLIENT_AT.name,
            clientEmail: '',
            clientAddress: EXTRACTED_CLIENT_AT.formattedAddress,
            issueDate: EXTRACTED_PROFORMA.issueDate,
            dueDate: EXTRACTED_PROFORMA.dueDate,
            status: 'draft',
            notes: EXTRACTED_PROFORMA.notes,
            lines: EXTRACTED_PROFORMA.lines,
            deductStock: false,
          },
          []
        );
        importedInvoice = true;
      }

      let importedDocsCount = 0;
      for (const docItem of missingPaperwork) {
        await createPaperworkDocument(uid, docItem);
        importedDocsCount += 1;
      }

      await onRefresh();

      if (!importedInvoice && importedDocsCount === 0) {
        setImportFeedback(
          'La Proforma PRO-2026-01 et les 3 dossiers administratifs sont déjà présents dans votre espace.'
        );
      } else {
        const parts: string[] = [];
        if (importedInvoice) {
          parts.push(
            `Proforma ${EXTRACTED_PROFORMA.invoiceNumber} (${EXTRACTED_PROFORMA.lines.length} postes) ajoutée en brouillon`
          );
        }
        if (importedDocsCount > 0) {
          parts.push(`${importedDocsCount} dossier(s) ajouté(s) dans Paperasse`);
        }
        setImportFeedback(`${parts.join(' · ')}.`);
      }
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Erreur lors de l'import des données extraites."
      );
    } finally {
      setImportingDocs(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Extracted Company & Proforma Quick Import */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Données extraites — Proforma N° 01/2026
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Coordonnées officielles, références fiscales et pièces de marché extraites de votre fichier proforma.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
            {EXTRACTED_PROFORMA.lines.length} postes · {formatCurrency(proformaTotals.totalTtc, 'DZD')} TTC
          </span>
        </div>

        <div className="p-6 space-y-5">
          {importFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{importFeedback}</span>
            </div>
          )}

          {importError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {importError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900">Émetteur détecté</p>
              <p className="font-medium text-slate-800">{EXTRACTED_EMITTER.companyName}</p>
              <p className="text-slate-600">{EXTRACTED_EMITTER.shortAddress}</p>
              <div className="pt-1 space-y-0.5 font-mono text-slate-600 tabular-nums">
                <p>RC : {EXTRACTED_EMITTER.siret}</p>
                <p>N° ART : {EXTRACTED_EMITTER.tvaNumber}</p>
                <p>NIF : {EXTRACTED_EMITTER.nif}</p>
                <p>NIS : {EXTRACTED_EMITTER.nis}</p>
                <p>NIN : {EXTRACTED_EMITTER.nin}</p>
                <p>RIB : {EXTRACTED_EMITTER.bankAccount}</p>
                <p>Tél : {EXTRACTED_EMITTER.phone}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900">Client & Marché</p>
              <p className="font-medium text-slate-800">{EXTRACTED_CLIENT_AT.name}</p>
              <p className="text-slate-600">{EXTRACTED_CLIENT_AT.dotAddress}</p>
              <div className="pt-1 space-y-0.5 font-mono text-slate-600 tabular-nums">
                <p>RC : {EXTRACTED_CLIENT_AT.rc}</p>
                <p>NIF : {EXTRACTED_CLIENT_AT.nif}</p>
                <p>NIS : {EXTRACTED_CLIENT_AT.nis}</p>
              </div>
              <div className="pt-2 border-t border-slate-100 space-y-0.5 text-slate-600">
                <p>
                  Proforma <span className="font-mono font-semibold text-slate-800">{EXTRACTED_PROFORMA.invoiceNumber}</span> :{' '}
                  <span className="font-mono tabular-nums">{formatCurrency(proformaTotals.subtotalHt, 'DZD')} HT</span>
                </p>
                <p>
                  Dossiers inclus : Contrat <span className="font-mono">138/SDFS/DAL/SA/2023</span>, ODS{' '}
                  <span className="font-mono">2025</span>, BC <span className="font-mono">2500961</span>
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={saving || importingDocs}
              onClick={handleApplyExtractedProfile}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Appliquer au profil entreprise</span>
            </button>

            <button
              type="button"
              disabled={saving || importingDocs}
              onClick={handleImportProformaAndContracts}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>
                {importingDocs
                  ? 'Import en cours...'
                  : proformaAlreadyImported && missingPaperwork.length === 0
                    ? 'Proforma et contrats déjà importés'
                    : 'Importer la Proforma 01/2026 et les contrats'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Company Form */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Informations de l’entreprise
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Ces coordonnées apparaissent automatiquement en en-tête et pied de page de vos factures imprimables.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {savedBanner && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Raison sociale / Nom commercial *
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.companyNameMax}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ex: ETPBH BENZERAFA NAOUFAL"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                N° RC / NIF / SIRET
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.siretMax}
                value={siret}
                onChange={(e) => setSiret(e.target.value)}
                placeholder="Ex: 1660476A14 - 43/00"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                N° Article d’imposition / TVA
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.tvaNumberMax}
                value={tvaNumber}
                onChange={(e) => setTvaNumber(e.target.value)}
                placeholder="Optionnel"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Adresse du siège & identifiants fiscaux
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.addressMax}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Adresse complète de l’entreprise"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email de facturation
              </label>
              <input
                type="email"
                maxLength={FIELD_LIMITS.emailMax}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Téléphone / Fax
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0670438611 / Fax: 031474485"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Préfixe factures
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.invoicePrefixMax}
                value={invoicePrefix}
                onChange={(e) =>
                  setInvoicePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))
                }
                placeholder="FAC"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                TVA par défaut
              </label>
              <select
                value={defaultTvaRate}
                onChange={(e) => setDefaultTvaRate(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                {TVA_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r} %
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Devise
              </label>
              <select
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="DZD">Dinar Algérien (DA)</option>
                <option value="EUR">Euro (€)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Mentions légales & coordonnées bancaires (RIB) en pied de facture
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.footerNotesMax}
              value={footerNotes}
              onChange={(e) => setFooterNotes(e.target.value)}
              placeholder="Activité, RIB bancaire, conditions de paiement..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les paramètres'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
