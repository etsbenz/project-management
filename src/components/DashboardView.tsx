import { ArrowRight, Check, Database, FileText, FolderCheck, Package } from 'lucide-react';
import {
  formatCurrency,
  formatDateFr,
  formatNumber,
  getStockHealth,
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_STYLES,
  PAPERWORK_CATEGORY_LABELS,
} from '../lib/format';
import type {
  AppSection,
  InventoryItem,
  Invoice,
  PaperworkDocument,
} from '../types/business';

interface DashboardViewProps {
  inventory: InventoryItem[];
  invoices: Invoice[];
  paperwork: PaperworkDocument[];
  loading: boolean;
  seeding: boolean;
  onSeedSampleData: () => void;
  onNavigate: (section: AppSection) => void;
  onOpenInvoice: (invoice: Invoice) => void;
  onQuickCompletePaperwork: (docId: string) => void;
}

export function DashboardView({
  inventory,
  invoices,
  paperwork,
  loading,
  seeding,
  onSeedSampleData,
  onNavigate,
  onOpenInvoice,
  onQuickCompletePaperwork,
}: DashboardViewProps) {
  const isWorkspaceEmpty =
    !loading && inventory.length === 0 && invoices.length === 0 && paperwork.length === 0;

  const paidTotalTtc = invoices
    .filter((inv) => inv.status === 'paid')
    .reduce((sum, inv) => sum + inv.totalTtc, 0);

  const pendingInvoices = invoices.filter(
    (inv) => inv.status === 'sent' || inv.status === 'overdue'
  );
  const pendingTotalTtc = pendingInvoices.reduce((sum, inv) => sum + inv.totalTtc, 0);

  const alertItems = inventory.filter((item) => item.quantity <= item.minThreshold);
  const openPaperwork = paperwork.filter(
    (doc) => doc.status === 'todo' || doc.status === 'in_progress'
  );

  const recentInvoices = invoices.slice(0, 5);
  const sortedPaperwork = [...openPaperwork]
    .sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .slice(0, 4);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl h-72 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl h-72 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isWorkspaceEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Votre espace est prêt
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ajoutez votre premier article, créez une facture ou chargez un jeu de données d’exemple pour tester immédiatement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSeedSampleData}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Chargement...' : 'Charger des données d’exemple'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Encaissé (TTC)</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums font-mono mt-2">
            {formatCurrency(paidTotalTtc)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {invoices.filter((i) => i.status === 'paid').length} facture(s) réglée(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('invoices')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">En attente de paiement</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums font-mono mt-2">
            {formatCurrency(pendingTotalTtc)}
          </p>
          <p className="text-xs text-amber-700 font-medium mt-1.5 tabular-nums">
            {pendingInvoices.length} facture(s) à encaisser
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('inventory')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Alertes de stock</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums font-mono mt-2">
            {alertItems.length}
          </p>
          <p
            className={`text-xs font-medium mt-1.5 tabular-nums ${
              alertItems.length > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {alertItems.length > 0
              ? `Sur ${inventory.length} référence(s)`
              : `Tous les stocks sont bons (${inventory.length})`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('paperwork')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500">Paperasse à traiter</p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums font-mono mt-2">
            {openPaperwork.length}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {paperwork.filter((p) => p.status === 'done').length} dossier(s) à jour
          </p>
        </button>
      </div>

      {/* Main 2-column summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Invoices */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">
              Dernières factures
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              <span>Tout voir</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-700">
                Aucune facture enregistrée
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Créez votre première facture client en quelques secondes.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('invoices')}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
              >
                Aller aux factures
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onOpenInvoice(inv)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {inv.clientName}
                      </span>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>Émise le {formatDateFr(inv.issueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${INVOICE_STATUS_STYLES[inv.status]}`}>
                        {INVOICE_STATUS_LABELS[inv.status]}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-semibold font-mono text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                    {formatCurrency(inv.totalTtc)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Attention Points: Low Stock + Paperwork */}
        <div className="lg:col-span-5 space-y-6">
          {/* Low stock alerts */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                Stocks à surveiller
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('inventory')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
              >
                <span>Gérer le stock</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {alertItems.length === 0 ? (
              <div className="p-6 text-center">
                <Package className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600">
                  {inventory.length === 0
                    ? 'Aucun article en stock pour le moment.'
                    : 'Tous vos articles sont au-dessus du seuil d’alerte.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {alertItems.slice(0, 4).map((item) => {
                  const health = getStockHealth(item.quantity, item.minThreshold);
                  return (
                    <div
                      key={item.id}
                      className="px-5 py-3 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{item.sku}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={`font-medium ${health.colorClass}`}>
                            {health.label}
                          </span>
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                          {formatNumber(item.quantity)}
                        </span>
                        <span className="text-xs text-slate-500 ml-1">{item.unit}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Paperwork */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                Démarches & échéances
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('paperwork')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
              >
                <span>Tout voir</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {sortedPaperwork.length === 0 ? (
              <div className="p-6 text-center">
                <FolderCheck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600">
                  Aucune démarche en attente.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sortedPaperwork.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {doc.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span>{PAPERWORK_CATEGORY_LABELS[doc.category]}</span>
                        {doc.dueDate && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Échéance {formatDateFr(doc.dueDate)}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onQuickCompletePaperwork(doc.id)}
                      title="Marquer comme à jour"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Fait</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
